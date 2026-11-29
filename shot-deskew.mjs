// Headless check: Photo Deskew landing in the Ironworks Design Studio.
// Usage: node shot-deskew.mjs
// Expects: vite preview on 4173 + chrome-headless-shell on remote-debugging-port 9223.
// Flow: open app -> Design Studio -> upload deck-run photo -> 2D Blueprint tab
// -> verify deskew panel + pins -> Straighten -> drag a pin -> Straighten again
// -> Set scale -> tap two points -> preset 36 in walk door -> Apply scale.
// Screenshots land in preview-shots/ with a deskew- prefix.
const PORT = 9223;
const BASE = 'http://localhost:4173/rays-ironworks-studio/';
const OUT = '/home/hatch/workspace/rays-ironworks-studio/preview-shots';
const PHOTO =
  '/home/hatch/workspace/ironworks-photos/beverly-hills-wip-20261129/0d2dff1e-89c6-4382-8a4f-5d5ea650a4c9-1_all_6099_10_n15a.jpg';
const { mkdirSync, writeFileSync } = await import('node:fs');
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = {};
const check = (name, ok, extra = '') =>
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`) ||
  (results[name] = !!ok);

async function newTarget(url) {
  const res = await fetch(
    `http://localhost:${PORT}/json/new?${encodeURIComponent(url)}`,
    { method: 'PUT' },
  );
  if (!res.ok) throw new Error('new target failed: ' + res.status);
  return res.json();
}
function connect(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    ws.addEventListener('open', () => resolve(ws));
    ws.addEventListener('error', reject);
  });
}
let id = 0;
const pending = new Map();
function send(ws, method, params = {}) {
  return new Promise((resolve, reject) => {
    const mid = ++id;
    pending.set(mid, { resolve, reject });
    ws.send(JSON.stringify({ id: mid, method, params }));
  });
}
async function shot(ws, name) {
  const { result } = await send(ws, 'Page.captureScreenshot', {
    format: 'png',
  });
  writeFileSync(`${OUT}/${name}.png`, Buffer.from(result.data, 'base64'));
  console.log('saved', name);
}
async function evalJs(ws, expression) {
  const { result } = await send(ws, 'Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (result.exceptionDetails)
    throw new Error(
      'eval failed: ' + JSON.stringify(result.exceptionDetails).slice(0, 600),
    );
  return result.result.value;
}
async function mouse(ws, type, x, y, button = 'left', clickCount = 0) {
  await send(ws, 'Input.dispatchMouseEvent', {
    type,
    x,
    y,
    button,
    clickCount,
  });
}
async function clickAt(ws, x, y) {
  await mouse(ws, 'mousePressed', x, y, 'left', 1);
  await sleep(60);
  await mouse(ws, 'mouseReleased', x, y, 'left', 1);
}
async function drag(ws, x1, y1, x2, y2, steps = 12) {
  await mouse(ws, 'mousePressed', x1, y1, 'left', 1);
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    await mouse(ws, 'mouseMoved', x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 'left', 0);
    await sleep(40);
  }
  await mouse(ws, 'mouseReleased', x2, y2, 'left', 1);
}

const target = await newTarget(BASE);
const ws = await connect(target.webSocketDebuggerUrl);
ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(JSON.stringify(msg.error)));
    else resolve(msg);
  }
});
await send(ws, 'Page.enable');
await send(ws, 'Runtime.enable');
await send(ws, 'DOM.enable');
await send(ws, 'Emulation.setDeviceMetricsOverride', {
  width: 1280,
  height: 1600,
  deviceScaleFactor: 1,
  mobile: false,
});
await sleep(5000);

const clickByText = (sel, re) => `(() => {
  const els = [...document.querySelectorAll('${sel}')];
  const hit = els.find(b => ${re}.test(b.textContent) && b.offsetParent);
  if (!hit) return 'NOT FOUND: ${re}';
  hit.scrollIntoView({ block: 'nearest' });
  hit.click();
  return 'clicked: ' + hit.textContent.trim().slice(0, 60);
})()`;

// 1. Open the Design Studio
console.log('studio:', await evalJs(ws, clickByText('button, a', '/design studio/i')));
await sleep(3000);

// 2. Upload the deck-run photo via the 3D relief file input
const doc = await send(ws, 'DOM.getDocument', { depth: -1 });
const { result: q } = await send(ws, 'DOM.querySelector', {
  nodeId: doc.result.root.nodeId,
  selector: 'input[aria-label="Upload a photo to build a 3D relief model"]',
});
if (!q.nodeId) throw new Error('photo file input not found');
await send(ws, 'DOM.setFileInputFiles', { files: [PHOTO], nodeId: q.nodeId });
await sleep(4500);
const uploadTxt = await evalJs(
  ws,
  `document.body.innerText.includes('Loaded "') ? document.body.innerText.match(/Loaded "[^"]*"/)?.[0] : 'NO LOAD MESSAGE'`,
);
check('photo upload', uploadTxt !== 'NO LOAD MESSAGE', uploadTxt);

// 3. Switch to the 2D Blueprint tab
console.log('2d tab:', await evalJs(ws, clickByText('button[role="tab"]', '/2D Blueprint/')));
await sleep(2500);
const deskewPresent = await evalJs(
  ws,
  `(() => {
    const txt = document.body.innerText;
    const pins = [...document.querySelectorAll('button[aria-label^="Corner pin"]')];
    return {
      section: /Straighten photo/.test(txt),
      pins: pins.length,
      straightenBtn: [...document.querySelectorAll('button')].some(b => /Straighten photo/.test(b.textContent) && b.offsetParent),
      notStraightened: /Not straightened/.test(txt),
      img: !!document.querySelector('img[alt^="Original photo"]'),
    };
  })()`,
);
console.log('deskew panel:', JSON.stringify(deskewPresent));
check('deskew panel renders', deskewPresent.section && deskewPresent.pins === 4 && deskewPresent.straightenBtn && deskewPresent.img, JSON.stringify(deskewPresent));
await shot(ws, 'deskew-01-pins');

// 4. Straighten with the default corner pins (full-photo quad)
console.log('straighten:', await evalJs(ws, clickByText('button', '/Straighten photo/')));
await sleep(5000);
const afterStraighten = await evalJs(
  ws,
  `(() => {
    const txt = document.body.innerText;
    const m = txt.match(/Straightened: (\\d+) × (\\d+) px/);
    return {
      readout: m ? m[0] : null,
      backBtn: [...document.querySelectorAll('button')].some(b => /Back to original photo/.test(b.textContent) && b.offsetParent),
      againBtn: [...document.querySelectorAll('button')].some(b => /Straighten again/.test(b.textContent) && b.offsetParent),
    };
  })()`,
);
console.log('after straighten:', JSON.stringify(afterStraighten));
check('straighten runs + readout', !!afterStraighten.readout, afterStraighten.readout || 'no Straightened readout');
check('undo + re-straighten buttons', afterStraighten.backBtn && afterStraighten.againBtn);
await shot(ws, 'deskew-02-straightened');

// 5. Drag pin 1 (top-left) inward, then straighten again
const pin1 = await evalJs(
  ws,
  `(() => {
    const b = document.querySelector('button[aria-label^="Corner pin 1"]');
    if (!b) return null;
    const r = b.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`,
);
if (pin1) {
  await drag(ws, pin1.x, pin1.y, pin1.x + 90, pin1.y + 55);
  await sleep(800);
  console.log('straighten again:', await evalJs(ws, clickByText('button', '/Straighten again/')));
  await sleep(5000);
  const afterDrag = await evalJs(
    ws,
    `(() => {
      const m = document.body.innerText.match(/Straightened: (\\d+) × (\\d+) px/);
      return m ? m[0] : null;
    })()`,
  );
  check('pin drag + re-straighten', !!afterDrag, afterDrag || 'no readout after drag');
  await shot(ws, 'deskew-03-restraightened');
} else {
  check('pin drag + re-straighten', false, 'pin 1 not found');
}

// 6. Calibrate on the rectified photo: Set scale -> tap two points -> preset -> Apply
// (Real CDP mouse events: the blueprint canvas sits below the fold, so scroll
// it into view first — instant scroll, then re-measure before tapping.)
console.log('set scale:', await evalJs(ws, clickByText('button', '/Set scale|Re-calibrate scale/')));
await sleep(1200);
const hintAfterSetScale = await evalJs(
  ws,
  `(() => {
    const ps = [...document.querySelectorAll('p')].map(p => p.textContent);
    return ps.find(t => /Scale calibration|Calibration step 2|Tap two points/.test(t)) || 'NO HINT FOUND';
  })()`,
);
console.log('hint after Set scale:', hintAfterSetScale);
await evalJs(
  ws,
  `(() => {
    const c = document.querySelector('canvas[aria-label^="Uploaded photo 2D elevation"]');
    if (c) c.scrollIntoView({ block: 'center', behavior: 'instant' });
    return !!c;
  })()`,
);
await sleep(900);
const canvasTap = await evalJs(
  ws,
  `(() => {
    const c = document.querySelector('canvas[aria-label^="Uploaded photo 2D elevation"]');
    if (!c) return { error: 'blueprint canvas not found' };
    const r = c.getBoundingClientRect();
    const toClient = (cx, cy) => ({ x: r.left + (cx / c.width) * r.width, y: r.top + (cy / c.height) * r.height });
    return {
      a: toClient(300, 370),
      b: toClient(550, 370),
      top: r.top,
      height: r.height,
      inView: r.top >= 0 && r.bottom <= window.innerHeight,
    };
  })()`,
);
console.log('canvas tap points:', JSON.stringify(canvasTap));
const canvasPt = canvasTap && !canvasTap.error ? canvasTap : null;
if (canvasPt && canvasPt.inView) {
  await clickAt(ws, canvasPt.a.x, canvasPt.a.y);
  await sleep(500);
  const hint1 = await evalJs(
    ws,
    `(() => {
      const ps = [...document.querySelectorAll('p')].map(p => p.textContent);
      return ps.find(t => /Scale calibration|Calibration step 2|Tap two points/.test(t)) || 'NO HINT';
    })()`,
  );
  console.log('hint after tap 1:', hint1);
  await clickAt(ws, canvasPt.b.x, canvasPt.b.y);
  await sleep(1200);
  const promptShown = await evalJs(
    ws,
    `/Known length between the 2 points/.test(document.body.innerText)`,
  );
  check('calibration prompt after 2 taps', promptShown);
  if (promptShown) {
    console.log('preset:', await evalJs(ws, clickByText('button', '/36 in walk door/')));
    await sleep(500);
    console.log('apply:', await evalJs(ws, clickByText('button', '/Apply scale/')));
    await sleep(1500);
    const cal = await evalJs(
      ws,
      `(() => {
        const txt = document.body.innerText;
        const ppi = txt.match(/([0-9]+\\.[0-9]+) px\\/in/);
        return {
          calibrated: /Calibrated: 36 in walk door/.test(txt),
          ppi: ppi ? ppi[0] : null,
          widthIn: (txt.match(/photo [0-9]+\\.[0-9]+ in wide/) || [null])[0],
        };
      })()`,
    );
    console.log('calibration:', JSON.stringify(cal));
    check('calibration applies (preset + px/in readout)', cal.calibrated && !!cal.ppi, JSON.stringify(cal));
  }
}
await shot(ws, 'deskew-04-calibrated');

// 7. Back to original photo restores the unstraightened state
console.log('undo:', await evalJs(ws, clickByText('button', '/Back to original photo/')));
await sleep(1500);
const undone = await evalJs(
  ws,
  `/Not straightened/.test(document.body.innerText) && /Uncalibrated/.test(document.body.innerText)`,
);
check('undo straighten restores original + uncalibrated', undone);
await shot(ws, 'deskew-05-undone');

console.log('RESULTS:', JSON.stringify(results, null, 2));
process.exit(0);
