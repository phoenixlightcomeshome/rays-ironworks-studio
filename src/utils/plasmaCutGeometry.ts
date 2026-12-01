export type PlasmaLetterStyle =
  | 'stencil'
  | 'block'
  | 'bold'
  | 'serif'
  | 'narrow'
  | 'script'
  | 'block-stencil' // backward compatibility alias
  | 'condensed';     // backward compatibility alias

export interface PlasmaDrawStroke {
  id: string;
  points: Array<[number, number]>; // normalized [0..1] x, y on plate
  isClosed?: boolean;
  isErase?: boolean;
  widthNorm: number;
  fill?: boolean;
}

export interface PlasmaCutAnalysis {
  gridW: number;
  gridH: number;
  cutMask: Uint8Array;
  islandMask: Uint8Array;
  thinWebMask: Uint8Array;
  loopsNorm: Array<Array<[number, number]>>;
  cutSegmentsNorm: Array<[number, number, number, number]>;
  islandCount: number;
  thinWebCount: number;
  minWebEstimateIn: number | null;
  openVoidPercent: number;
  plateWidthIn: number;
  plateHeightIn: number;
  plateThicknessIn: number;
  mode: 'type' | 'upload' | 'draw';
  label: string;
  previewDataUrl: string;
  enclosedLetters?: string[];
}

export const ENCLOSED_LETTERS_SET = new Set([
  'A', 'B', 'D', 'O', 'P', 'Q', 'R', '0', '4', '6', '8', '9',
  'a', 'b', 'd', 'e', 'g', 'o', 'p', 'q',
]);

export function detectEnclosedLetters(text: string): string[] {
  const clean = text || '';
  const found: string[] = [];
  for (const ch of clean) {
    if (ENCLOSED_LETTERS_SET.has(ch)) {
      const upper = ch.toUpperCase();
      if (!found.includes(upper)) {
        found.push(upper);
      }
    }
  }
  return found;
}

/**
 * Placeholder check threshold used ONLY to flag narrow steel webs visually until
 * Ray records his real plasma kerf & minimum safe bridge width on the table.
 */
export const PLASMA_PLACEHOLDER_MIN_WEB_IN = 0.125;

function computeGridDims(
  plateWidthIn: number,
  plateHeightIn: number,
): { gridW: number; gridH: number } {
  const safeW = Math.max(6, Math.min(120, plateWidthIn));
  const safeH = Math.max(4, Math.min(96, plateHeightIn));
  const scale = Math.min(168 / safeW, 112 / safeH);
  const gridW = Math.max(64, Math.min(180, Math.round(safeW * scale)));
  const gridH = Math.max(44, Math.min(130, Math.round(safeH * scale)));
  return { gridW, gridH };
}

/**
 * Carve vertical stencil tie-bars through isolated enclosed islands so letters
 * like O, A, B, D, P, Q, R, 0, 4, 6, 8, 9 stay connected to the steel plate.
 */
function bridgeFloatingIslands(
  cutMask: Uint8Array,
  gridW: number,
  gridH: number,
): void {
  const maxPasses = 32;
  const bridgeHalfW = Math.max(1, Math.round(gridW / 84));

  for (let pass = 0; pass < maxPasses; pass++) {
    const outerSteel = computeOuterSteelReachable(cutMask, gridW, gridH);
    // Find first island centroid
    let sumX = 0;
    let sumY = 0;
    let count = 0;
    const visited = new Uint8Array(gridW * gridH);
    const queue = new Int32Array(gridW * gridH);
    let foundIsland = false;

    for (let i = 0; i < gridW * gridH; i++) {
      if (cutMask[i] === 0 && !outerSteel[i] && !visited[i]) {
        // BFS just this island
        let head = 0;
        let tail = 0;
        queue[tail++] = i;
        visited[i] = 1;
        while (head < tail) {
          const cur = queue[head++];
          const cx = cur % gridW;
          const cy = Math.floor(cur / gridW);
          sumX += cx;
          sumY += cy;
          count++;
          const neighbors = [
            cx > 0 ? cur - 1 : -1,
            cx + 1 < gridW ? cur + 1 : -1,
            cy > 0 ? cur - gridW : -1,
            cy + 1 < gridH ? cur + gridW : -1,
          ];
          for (const nb of neighbors) {
            if (nb >= 0 && !visited[nb] && cutMask[nb] === 0 && !outerSteel[nb]) {
              visited[nb] = 1;
              queue[tail++] = nb;
            }
          }
        }
        if (count >= 2) {
          foundIsland = true;
          break;
        } else {
          sumX = 0;
          sumY = 0;
          count = 0;
        }
      }
    }

    if (!foundIsland || count === 0) break;

    const midX = Math.max(1, Math.min(gridW - 2, Math.round(sumX / count)));
    const midY = Math.max(1, Math.min(gridH - 2, Math.round(sumY / count)));

    // Carve vertical steel bridge upward & downward until outer steel is reached
    for (let y = midY; y >= 1; y--) {
      for (let dx = -bridgeHalfW; dx <= bridgeHalfW; dx++) {
        const bx = Math.max(1, Math.min(gridW - 2, midX + dx));
        cutMask[y * gridW + bx] = 0;
      }
      if (outerSteel[y * gridW + midX]) break;
    }
    for (let y = midY; y < gridH - 1; y++) {
      for (let dx = -bridgeHalfW; dx <= bridgeHalfW; dx++) {
        const bx = Math.max(1, Math.min(gridW - 2, midX + dx));
        cutMask[y * gridW + bx] = 0;
      }
      if (outerSteel[y * gridW + midX]) break;
    }
  }
}

function computeOuterSteelReachable(
  cutMask: Uint8Array,
  gridW: number,
  gridH: number,
): Uint8Array {
  const outer = new Uint8Array(gridW * gridH);
  const queue = new Int32Array(gridW * gridH);
  let head = 0;
  let tail = 0;

  // Seed outer perimeter solid steel cells
  for (let x = 0; x < gridW; x++) {
    if (cutMask[x] === 0 && !outer[x]) {
      outer[x] = 1;
      queue[tail++] = x;
    }
    const bot = (gridH - 1) * gridW + x;
    if (cutMask[bot] === 0 && !outer[bot]) {
      outer[bot] = 1;
      queue[tail++] = bot;
    }
  }
  for (let y = 0; y < gridH; y++) {
    const left = y * gridW;
    if (cutMask[left] === 0 && !outer[left]) {
      outer[left] = 1;
      queue[tail++] = left;
    }
    const right = y * gridW + (gridW - 1);
    if (cutMask[right] === 0 && !outer[right]) {
      outer[right] = 1;
      queue[tail++] = right;
    }
  }

  while (head < tail) {
    const cur = queue[head++];
    const x = cur % gridW;
    const y = Math.floor(cur / gridW);
    if (x > 0) {
      const nb = cur - 1;
      if (cutMask[nb] === 0 && !outer[nb]) {
        outer[nb] = 1;
        queue[tail++] = nb;
      }
    }
    if (x + 1 < gridW) {
      const nb = cur + 1;
      if (cutMask[nb] === 0 && !outer[nb]) {
        outer[nb] = 1;
        queue[tail++] = nb;
      }
    }
    if (y > 0) {
      const nb = cur - gridW;
      if (cutMask[nb] === 0 && !outer[nb]) {
        outer[nb] = 1;
        queue[tail++] = nb;
      }
    }
    if (y + 1 < gridH) {
      const nb = cur + gridW;
      if (cutMask[nb] === 0 && !outer[nb]) {
        outer[nb] = 1;
        queue[tail++] = nb;
      }
    }
  }
  return outer;
}

function pointLineDist(
  p: [number, number],
  a: [number, number],
  b: [number, number],
): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-8) return Math.hypot(p[0] - a[0], p[1] - a[1]);
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / lenSq));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

function simplifyClosedLoop(
  pts: Array<[number, number]>,
  eps: number,
): Array<[number, number]> {
  if (pts.length <= 6) return pts;
  // Open loop via Douglas-Peucker from index 0 to n-1
  const keep = new Uint8Array(pts.length);
  keep[0] = 1;
  keep[pts.length - 1] = 1;
  const stack: Array<[number, number]> = [[0, pts.length - 1]];
  while (stack.length > 0) {
    const [s, e] = stack.pop()!;
    let maxD = 0;
    let idx = -1;
    for (let i = s + 1; i < e; i++) {
      const d = pointLineDist(pts[i], pts[s], pts[e]);
      if (d > maxD) {
        maxD = d;
        idx = i;
      }
    }
    if (maxD > eps && idx > s) {
      keep[idx] = 1;
      stack.push([s, idx], [idx, e]);
    }
  }
  const res: Array<[number, number]> = [];
  for (let i = 0; i < pts.length; i++) {
    if (keep[i]) res.push(pts[i]);
  }
  return res;
}

/**
 * Extracts closed boundary polygons around connected `1` (cut void) pixels using
 * boundary edge graph + cycle chaining. Only keeps outer void boundaries so that
 * any detached steel islands don't create invalid self-intersecting nested holes.
 */
function extractCutLoopsFromMask(
  cutMask: Uint8Array,
  gridW: number,
  gridH: number,
): Array<Array<[number, number]>> {
  // Fill any interior islands strictly for hole polygon boundary tracing so
  // THREE.Shape.holes gets valid simple closed loops without Earcut nested-hole errors.
  const solidOuter = computeOuterSteelReachable(cutMask, gridW, gridH);
  const voidFilled = new Uint8Array(gridW * gridH);
  for (let i = 0; i < gridW * gridH; i++) {
    voidFilled[i] = cutMask[i] === 1 || !solidOuter[i] ? 1 : 0;
  }

  // Directed boundary segments on pixel corner grid:
  // Pixel (x, y) occupies [x..x+1, y..y+1]. Walk CCW around voidFilled === 1.
  const edgeMap = new Map<number, number[]>();
  const keyOf = (vx: number, vy: number) => vy * (gridW + 1) + vx;
  const addEdge = (x0: number, y0: number, x1: number, y1: number) => {
    const k0 = keyOf(x0, y0);
    const k1 = keyOf(x1, y1);
    const arr = edgeMap.get(k0);
    if (arr) arr.push(k1);
    else edgeMap.set(k0, [k1]);
  };

  for (let y = 1; y < gridH - 1; y++) {
    for (let x = 1; x < gridW - 1; x++) {
      if (voidFilled[y * gridW + x] !== 1) continue;
      if (voidFilled[(y - 1) * gridW + x] === 0) addEdge(x + 1, y, x, y);
      if (voidFilled[(y + 1) * gridW + x] === 0) addEdge(x, y + 1, x + 1, y + 1);
      if (voidFilled[y * gridW + (x - 1)] === 0) addEdge(x, y, x, y + 1);
      if (voidFilled[y * gridW + (x + 1)] === 0) addEdge(x + 1, y + 1, x + 1, y);
    }
  }

  const loops: Array<Array<[number, number]>> = [];
  for (const [startKey, outs] of edgeMap.entries()) {
    while (outs.length > 0) {
      const raw: Array<[number, number]> = [];
      let cur = startKey;
      let next = outs.pop()!;
      const decode = (k: number): [number, number] => [
        k % (gridW + 1),
        Math.floor(k / (gridW + 1)),
      ];
      raw.push(decode(cur));

      let guard = 0;
      while (next !== startKey && guard < 12000) {
        guard++;
        raw.push(decode(next));
        cur = next;
        const cand = edgeMap.get(cur);
        if (!cand || cand.length === 0) break;
        next = cand.pop()!;
      }

      if (next === startKey && raw.length >= 6) {
        // One Laplacian smoothing pass on grid corners so stepped curves feel crisp
        const smoothed: Array<[number, number]> = raw.map((pt, idx) => {
          const prev = raw[(idx - 1 + raw.length) % raw.length];
          const nxt = raw[(idx + 1) % raw.length];
          return [
            prev[0] * 0.25 + pt[0] * 0.5 + nxt[0] * 0.25,
            prev[1] * 0.25 + pt[1] * 0.5 + nxt[1] * 0.25,
          ];
        });
        const simplified = simplifyClosedLoop(smoothed, 0.52);
        if (simplified.length >= 3) {
          // Signed area check in grid coords
          let area = 0;
          for (let i = 0; i < simplified.length; i++) {
            const [ax, ay] = simplified[i];
            const [bx, by] = simplified[(i + 1) % simplified.length];
            area += ax * by - bx * ay;
          }
          if (Math.abs(area) >= 4.0) {
            loops.push(
              simplified.map(([gx, gy]) => [gx / gridW, gy / gridH]),
            );
          }
        }
      }
    }
  }

  return loops;
}

function finalizePlasmaGrid(
  cutMask: Uint8Array,
  gridW: number,
  gridH: number,
  plateWidthIn: number,
  plateHeightIn: number,
  plateThicknessIn: number,
  mode: 'type' | 'upload' | 'draw',
  label: string,
  applyStencilBridge: boolean,
): PlasmaCutAnalysis {
  // Enforce solid steel outer margin so the plate edge stays intact
  const marginX = Math.max(2, Math.round(gridW * 0.028));
  const marginY = Math.max(2, Math.round(gridH * 0.04));
  for (let y = 0; y < gridH; y++) {
    for (let x = 0; x < gridW; x++) {
      if (x < marginX || x >= gridW - marginX || y < marginY || y >= gridH - marginY) {
        cutMask[y * gridW + x] = 0;
      }
    }
  }

  if (applyStencilBridge) {
    bridgeFloatingIslands(cutMask, gridW, gridH);
  }

  // 1. Detect Floating Islands (solid steel cells disconnected from outer plate perimeter)
  const outerSteel = computeOuterSteelReachable(cutMask, gridW, gridH);
  const islandMask = new Uint8Array(gridW * gridH);
  const islandVisited = new Uint8Array(gridW * gridH);
  const queue = new Int32Array(gridW * gridH);
  let islandCount = 0;

  for (let i = 0; i < gridW * gridH; i++) {
    if (cutMask[i] === 0 && !outerSteel[i]) {
      islandMask[i] = 1;
      if (!islandVisited[i]) {
        let head = 0;
        let tail = 0;
        queue[tail++] = i;
        islandVisited[i] = 1;
        let compSize = 0;
        while (head < tail) {
          const cur = queue[head++];
          compSize++;
          const cx = cur % gridW;
          const cy = Math.floor(cur / gridW);
          const nbs = [
            cx > 0 ? cur - 1 : -1,
            cx + 1 < gridW ? cur + 1 : -1,
            cy > 0 ? cur - gridW : -1,
            cy + 1 < gridH ? cur + gridW : -1,
          ];
          for (const nb of nbs) {
            if (nb >= 0 && !islandVisited[nb] && cutMask[nb] === 0 && !outerSteel[nb]) {
              islandVisited[nb] = 1;
              queue[tail++] = nb;
            }
          }
        }
        if (compSize >= 3) {
          islandCount++;
        }
      }
    }
  }

  // 2. Scan horizontal & vertical thin steel webs bounded by cuts on both ends
  const thinWebMask = new Uint8Array(gridW * gridH);
  const cellWIn = plateWidthIn / gridW;
  const cellHIn = plateHeightIn / gridH;
  let minWebEstimateIn: number | null = null;
  let thinWebRuns = 0;

  // Horizontal scan
  for (let y = marginY; y < gridH - marginY; y++) {
    let x = marginX;
    while (x < gridW - marginX) {
      if (cutMask[y * gridW + x] === 1) {
        let sx = x + 1;
        while (sx < gridW - marginX && cutMask[y * gridW + sx] === 0) sx++;
        const runCells = sx - (x + 1);
        if (runCells > 0 && sx < gridW - marginX && cutMask[y * gridW + sx] === 1) {
          const runIn = runCells * cellWIn;
          if (minWebEstimateIn === null || runIn < minWebEstimateIn) {
            minWebEstimateIn = runIn;
          }
          if (runIn < PLASMA_PLACEHOLDER_MIN_WEB_IN) {
            thinWebRuns++;
            for (let k = x + 1; k < sx; k++) thinWebMask[y * gridW + k] = 1;
          }
        }
        x = sx;
      } else {
        x++;
      }
    }
  }

  // Vertical scan
  for (let x = marginX; x < gridW - marginX; x++) {
    let y = marginY;
    while (y < gridH - marginY) {
      if (cutMask[y * gridW + x] === 1) {
        let sy = y + 1;
        while (sy < gridH - marginY && cutMask[sy * gridW + x] === 0) sy++;
        const runCells = sy - (y + 1);
        if (runCells > 0 && sy < gridH - marginY && cutMask[sy * gridW + x] === 1) {
          const runIn = runCells * cellHIn;
          if (minWebEstimateIn === null || runIn < minWebEstimateIn) {
            minWebEstimateIn = runIn;
          }
          if (runIn < PLASMA_PLACEHOLDER_MIN_WEB_IN) {
            thinWebRuns++;
            for (let k = y + 1; k < sy; k++) thinWebMask[k * gridW + x] = 1;
          }
        }
        y = sy;
      } else {
        y++;
      }
    }
  }

  let cutTotal = 0;
  for (let i = 0; i < cutMask.length; i++) {
    if (cutMask[i] === 1) cutTotal++;
  }
  const openVoidPercent = Math.round((cutTotal / cutMask.length) * 100);

  // 3. Extract simplified closed loops + line segments
  const loopsNorm = extractCutLoopsFromMask(cutMask, gridW, gridH);
  const cutSegmentsNorm: Array<[number, number, number, number]> = [];
  for (const loop of loopsNorm) {
    for (let i = 0; i < loop.length; i++) {
      const a = loop[i];
      const b = loop[(i + 1) % loop.length];
      cutSegmentsNorm.push([a[0], a[1], b[0], b[1]]);
    }
  }

  // 4. Render 2D diagnostic preview bitmap
  const prevCanvas = document.createElement('canvas');
  prevCanvas.width = gridW;
  prevCanvas.height = gridH;
  const pctx = prevCanvas.getContext('2d');
  let previewDataUrl = '';
  if (pctx) {
    const imgData = pctx.createImageData(gridW, gridH);
    const d = imgData.data;
    for (let i = 0; i < gridW * gridH; i++) {
      const o = i * 4;
      if (cutMask[i] === 1) {
        // See-through cut void
        d[o] = 14;
        d[o + 1] = 19;
        d[o + 2] = 28;
        d[o + 3] = 255;
      } else if (islandMask[i] === 1) {
        // Detached floating island highlighted rose/amber
        d[o] = 244;
        d[o + 1] = 63;
        d[o + 2] = 94;
        d[o + 3] = 255;
      } else if (thinWebMask[i] === 1) {
        // Narrow web warning amber
        d[o] = 245;
        d[o + 1] = 158;
        d[o + 2] = 11;
        d[o + 3] = 255;
      } else {
        // Intact brushed dark steel plate
        d[o] = 92;
        d[o + 1] = 98;
        d[o + 2] = 108;
        d[o + 3] = 255;
      }
    }
    pctx.putImageData(imgData, 0, 0);
    previewDataUrl = prevCanvas.toDataURL('image/png');
  }

  return {
    gridW,
    gridH,
    cutMask,
    islandMask,
    thinWebMask,
    loopsNorm,
    cutSegmentsNorm,
    islandCount,
    thinWebCount: thinWebRuns,
    minWebEstimateIn: minWebEstimateIn !== null ? +minWebEstimateIn.toFixed(3) : null,
    openVoidPercent,
    plateWidthIn,
    plateHeightIn,
    plateThicknessIn,
    mode,
    label,
    previewDataUrl,
  };
}

export function analyzePlasmaTypedText(params: {
  text: string;
  letterStyle: PlasmaLetterStyle;
  letterHeightIn: number;
  plateWidthIn: number;
  plateHeightIn: number;
  plateThicknessIn: number;
}): PlasmaCutAnalysis {
  const cleanText = (params.text || 'IRON').trim() || 'IRON';
  const { gridW, gridH } = computeGridDims(params.plateWidthIn, params.plateHeightIn);
  const canvas = document.createElement('canvas');
  canvas.width = gridW;
  canvas.height = gridH;
  const ctx = canvas.getContext('2d');
  const cutMask = new Uint8Array(gridW * gridH);

  const isStencil =
    params.letterStyle === 'stencil' || params.letterStyle === 'block-stencil';

  if (ctx) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, gridW, gridH);

    const targetFracH = Math.max(
      0.22,
      Math.min(0.84, params.letterHeightIn / Math.max(4, params.plateHeightIn)),
    );
    let fontPx = Math.round(gridH * targetFracH);

    let fontFamilyPattern: string;
    switch (params.letterStyle) {
      case 'stencil':
      case 'block-stencil':
        fontFamilyPattern =
          '900 %dpx "Impact", "Oswald", "Arial Black", sans-serif';
        break;
      case 'bold':
        fontFamilyPattern =
          '900 %dpx "Arial Black", "Montserrat", "Trebuchet MS", sans-serif';
        break;
      case 'serif':
        fontFamilyPattern =
          '700 %dpx "Playfair Display", "Cinzel", "Georgia", "Times New Roman", serif';
        break;
      case 'narrow':
      case 'condensed':
        fontFamilyPattern =
          '700 %dpx "Bebas Neue", "Oswald", "Arial Narrow", "Helvetica Condensed", sans-serif';
        break;
      case 'script':
        fontFamilyPattern =
          '700 %dpx "Pacifico", "Lobster", "Dancing Script", "Brush Script MT", cursive';
        break;
      case 'block':
      default:
        fontFamilyPattern =
          '900 %dpx "Impact", "Arial Black", "Helvetica Neue", sans-serif';
        break;
    }

    ctx.font = fontFamilyPattern.replace('%d', String(fontPx));
    const measuredW = ctx.measureText(cleanText).width;
    const maxAllowedW = gridW * 0.88;
    if (measuredW > maxAllowedW && measuredW > 0) {
      fontPx = Math.max(10, Math.floor(fontPx * (maxAllowedW / measuredW)));
      ctx.font = fontFamilyPattern.replace('%d', String(fontPx));
    }

    ctx.fillStyle = '#000000';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cleanText, gridW / 2, gridH / 2 + fontPx * 0.04);

    const px = ctx.getImageData(0, 0, gridW, gridH).data;
    for (let i = 0; i < gridW * gridH; i++) {
      const o = i * 4;
      const lum = 0.299 * px[o] + 0.587 * px[o + 1] + 0.114 * px[o + 2];
      cutMask[i] = lum < 140 ? 1 : 0;
    }
  }

  const analysis = finalizePlasmaGrid(
    cutMask,
    gridW,
    gridH,
    params.plateWidthIn,
    params.plateHeightIn,
    params.plateThicknessIn,
    'type',
    cleanText,
    isStencil,
  );

  analysis.enclosedLetters = detectEnclosedLetters(cleanText);
  return analysis;
}

export function analyzePlasmaDrawStrokes(params: {
  strokes: PlasmaDrawStroke[];
  plateWidthIn: number;
  plateHeightIn: number;
  plateThicknessIn: number;
  bridgeIslands?: boolean;
}): PlasmaCutAnalysis {
  const { gridW, gridH } = computeGridDims(params.plateWidthIn, params.plateHeightIn);
  const canvas = document.createElement('canvas');
  canvas.width = gridW;
  canvas.height = gridH;
  const ctx = canvas.getContext('2d');
  const cutMask = new Uint8Array(gridW * gridH);

  if (ctx) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, gridW, gridH);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const stroke of params.strokes) {
      if (!stroke.points || stroke.points.length === 0) continue;

      const isErase = Boolean(stroke.isErase);
      ctx.strokeStyle = isErase ? '#ffffff' : '#000000';
      ctx.fillStyle = isErase ? '#ffffff' : '#000000';

      const linePx = Math.max(
        2,
        Math.round((stroke.widthNorm || 0.035) * Math.min(gridW, gridH)),
      );
      ctx.lineWidth = linePx;

      if (stroke.points.length === 1) {
        const [nx, ny] = stroke.points[0];
        ctx.beginPath();
        ctx.arc(nx * gridW, ny * gridH, linePx / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        stroke.points.forEach(([nx, ny], idx) => {
          const gx = nx * gridW;
          const gy = ny * gridH;
          if (idx === 0) ctx.moveTo(gx, gy);
          else ctx.lineTo(gx, gy);
        });

        if (stroke.isClosed) {
          ctx.closePath();
          if (stroke.fill && !isErase) {
            ctx.fill();
          }
        }
        ctx.stroke();
      }
    }

    const px = ctx.getImageData(0, 0, gridW, gridH).data;
    for (let i = 0; i < gridW * gridH; i++) {
      const o = i * 4;
      const lum = 0.299 * px[o] + 0.587 * px[o + 1] + 0.114 * px[o + 2];
      cutMask[i] = lum < 140 ? 1 : 0;
    }
  }

  return finalizePlasmaGrid(
    cutMask,
    gridW,
    gridH,
    params.plateWidthIn,
    params.plateHeightIn,
    params.plateThicknessIn,
    'draw',
    'Freehand Drawn Cutout',
    Boolean(params.bridgeIslands),
  );
}

export function analyzePlasmaImageElement(params: {
  img: HTMLImageElement;
  label: string;
  threshold: number;
  invert: boolean;
  bridgeIslands: boolean;
  plateWidthIn: number;
  plateHeightIn: number;
  plateThicknessIn: number;
}): PlasmaCutAnalysis {
  const { gridW, gridH } = computeGridDims(params.plateWidthIn, params.plateHeightIn);
  const canvas = document.createElement('canvas');
  canvas.width = gridW;
  canvas.height = gridH;
  const ctx = canvas.getContext('2d');
  const cutMask = new Uint8Array(gridW * gridH);

  if (ctx) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, gridW, gridH);
    const iw = Math.max(1, params.img.naturalWidth || params.img.width);
    const ih = Math.max(1, params.img.naturalHeight || params.img.height);
    const marginFrac = 0.86;
    const scale = Math.min((gridW * marginFrac) / iw, (gridH * marginFrac) / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    ctx.drawImage(params.img, (gridW - dw) / 2, (gridH - dh) / 2, dw, dh);

    const px = ctx.getImageData(0, 0, gridW, gridH).data;
    for (let i = 0; i < gridW * gridH; i++) {
      const o = i * 4;
      // Same ITU-R BT.601 brightness luminance formula used in photoRelief / artPortal
      const lum = 0.299 * px[o] + 0.587 * px[o + 1] + 0.114 * px[o + 2];
      let isCut = lum < params.threshold;
      if (params.invert) isCut = !isCut;
      cutMask[i] = isCut ? 1 : 0;
    }
  }

  return finalizePlasmaGrid(
    cutMask,
    gridW,
    gridH,
    params.plateWidthIn,
    params.plateHeightIn,
    params.plateThicknessIn,
    'upload',
    params.label || 'Uploaded Silhouette',
    params.bridgeIslands,
  );
}
