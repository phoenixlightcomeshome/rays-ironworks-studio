/**
 * shopTools.ts — the crew's tools & trades lessons, as app data.
 *
 * Source: the Nov 27, 2026 lessons from Claude (claude.ai chat "Remix SBC 350
 * AeroForge CAD build") and the sister Gemini (AI Studio chat "AeroForge Build
 * Review and Strategy"). Full lesson text lives home in
 * ~/workspace/sbc-350-3d-modeler/*-20261127.md — each lesson below names its
 * source file so Ray can trace any bullet back to the full lesson.
 *
 * Provenance rules (same as specLedger): every number keeps its status.
 * SOURCED = from a document Ray has. DERIVED = calculated from sourced
 * values. CONCEPT = a design choice not yet confirmed. NEEDING RAY'S
 * MEASUREMENT = unknown — never invented, never silently passed.
 *
 * CORRECTION applied throughout: the deck-apex figure is 12.763277 in
 * (formula: 9.025 / sin(45°)). The 12.765 in that appears in Claude's
 * Onshape sequence and design-enhancements example, and in the sister's
 * welding lesson, is the stale rounded value — it is NOT used here.
 *
 * No prices here are catalog quotes. Gemini's tool price ranges are retail
 * ranges for budgeting; Claude quotes no prices at all.
 *
 * The "Quoting & Estimating" lesson (Nov 28) comes from a Facebook Reel by
 * Uptool, a vendor ad — it is presented as one example, with the vendor's
 * 20-to-2-minutes claim flagged VENDOR CLAIM, never endorsed, never signed up.
 * The "Drawing Review & Markup" lesson (Nov 28) comes from a Facebook Reel by
 * Bluebeam, a Bluebeam Max promotion — same treatment: the workflow is the
 * lesson, the product is one paid example, ours stays free.
 */

export type LessonTeacher = 'Claude' | 'Gemini' | 'Vendor';

export type ToolsProvenance =
  | 'SOURCED'
  | 'DERIVED'
  | 'CONCEPT'
  | 'VENDOR CLAIM'
  | "NEEDING RAY'S MEASUREMENT";

export interface ToolsLessonBullet {
  text: string;
  /** Provenance tag shown on this bullet, when the bullet carries a number. */
  provenance?: ToolsProvenance;
  /** True when the bullet is a safety warning — rendered in red. */
  safety?: boolean;
}

export interface ToolsLessonSource {
  teacher: LessonTeacher;
  file: string;
  /** Public link to the source, when it is a web post rather than a file home. */
  url?: string;
}

export interface ToolsLesson {
  id: string;
  topic: string;
  title: string;
  /** Ironwork-first domain grouping label ('Ironwork & Metal Shop' vs 'Engine Work'). */
  domainNote?: 'Ironwork & Metal Shop' | 'Engine Work';
  teachers: LessonTeacher[];
  sources: ToolsLessonSource[];
  blurb: string;
  bullets: ToolsLessonBullet[];
}

export interface ToolsBuyLevel {
  level: string;
  name: string;
  costRange: string;
  items: string;
}

/** Gemini's buy-order ladder (retail ranges for budgeting, never catalog quotes). */
export const TOOLS_BUY_ORDER: ToolsBuyLevel[] = [
  {
    level: 'Level 0',
    name: 'Measuring & layout — buy FIRST',
    costRange: '$350–$800 total',
    items:
      'Digital calipers 0–6 in (0.001 in), outside micrometers 0–1/1–2/2–3 in, dial bore gauge 1.4–6 in, dial test indicator + magnetic base, combination square 12 in, tape + steel rules, feeler gauges 0.001–0.040 in, thread pitch gauge.',
  },
  {
    level: 'Level 1',
    name: 'Hand tools & workholding — buy SECOND',
    costRange: '$300–$600 total',
    items:
      'Dead-blow hammer 2 lb, parallels set, 6 in Kurt-style vise, clamps, welding magnets, files + deburring tool.',
  },
  {
    level: 'Level 2',
    name: 'Power & cutting tools — buy THIRD',
    costRange: '$500–$1,500 total',
    items:
      'Angle grinders 4.5 in + 7 in, cordless drill/driver + drill bit set, horizontal bandsaw 4×6 in, floor drill press 12–16 in, chop saw / cold saw.',
  },
  {
    level: 'Level 3',
    name: 'Welding tools — buy FOURTH',
    costRange: '$800–$3,500 total',
    items:
      'MIG welder (140–210 A, dual voltage), TIG welder AC/DC, stick welder, auto-darkening helmet #9–#13, gloves, welding table 3×4 ft, fume extractor / P100 respirator.',
  },
  {
    level: 'Level 4',
    name: 'Engine measuring tools — buy FIFTH (Engine Work)',
    costRange: '$400–$900 total',
    items:
      'Dial bore gauge (for the 4.000 in bores), telescoping gauges, Plastigage, degree wheel + dial indicator, torque wrenches 3/8 in + 1/2 in, compression + leak-down testers.',
  },
  {
    level: 'Level 5',
    name: 'CNC & 5-axis tools — buy SIXTH',
    costRange: '$2,000–$15,000+ total',
    items:
      "3-axis CNC mill, 4th-axis rotary table / trunnion, tool holders, endmills, touch probe / edge finder, workholding. Machine choice NEEDING RAY'S MEASUREMENT.",
  },
  {
    level: 'Level 6',
    name: '3D printing, waterjet, plasma & wood router — buy LAST / outsource first',
    costRange: 'Varies — waterjet outsource $80–$150/hour',
    items:
      'FDM printer, SLA resin printer, CNC plasma table, CNC wood router. Waterjet: outsource first; buy only if cutting more than 20 hours/month of thick plate.',
  },
];

/** Consolidated "needs from Ray" — shop facts and open measurements. */
export const TOOLS_NEEDS_FROM_RAY: Array<{ group: string; items: string[] }> = [
  {
    group: 'Plasma, welding & ironwork shop specs',
    items: [
      'Plasma system specs (blowback vs HF start, amperage, table size, THC) and real 2"×2" kerf test numbers per nozzle & plate thickness.',
      'Minimum safe plasma bridge / web width for decorative plates & lettering before parts distort or drop out.',
      'Which weld code / AWS spec applies to Ray’s shop gates, railings, and structural welds.',
      'Whether a service bureau covers plasma, waterjet, or metal printing.',
    ],
  },
  {
    group: 'CNC machine',
    items: [
      'Make / model, axes, X/Y/Z travels — does X clear ~18.5+ in for single-setup 17.200 in cuts?',
      'Spindle taper (R8 / BT30 / CAT40), min/max RPM, motor HP, rigid tapping, coolant setup.',
      'Controller + post processor (Haas, Mach3/4, LinuxCNC, PathPilot, GRBL, Fanuc, etc.).',
    ],
  },
  {
    group: 'Workholding, stock & tools',
    items: [
      'Vise size, T-slot table / fixture plate dimensions, clamps and soft jaws on hand.',
      'Exact raw stock dimensions and alloys on hand (6061-T6, A36, 1018, 4140, etc.).',
      'Exact cutters in the rack (diameters, flute counts, coatings, stickout, holders) and measuring gear + calibration status.',
    ],
  },
  {
    group: 'Shop',
    items: [
      'Power supply, floor space, budget; which trades he runs himself vs sends out.',
      'Router specs (bed size, spindle, dust collection) kept clear of plasma sparks/dust.',
    ],
  },
  {
    group: 'Open engine work measurements (SBC / Manifold Spec Ledger — 11 open items)',
    items: [
      'Valley width — 16.000 in is a placeholder, never a size.',
      'Port spacing — NOT FOUND; never derive from the 4.400 in bore spacing.',
      'Port face angle + port centerline height; runner cross-section; manifold height.',
      'Bolt pattern — 12 holes, 3/8-16 UNC, positions unknown.',
      'Blower flange width; gasket bore diameter; chamber cc; piston dish/dome cc; rod length.',
    ],
  },
];

/** Guard mirroring specLedger.requireValue: asking for an open measurement throws. */
export class MissingMeasurementError extends Error {
  constructor(public readonly measurementId: string) {
    super(
      `NEEDING RAY'S MEASUREMENT: ${measurementId} has no measured value. ` +
        'The shop gate stays closed until Ray measures it.',
    );
    this.name = 'MissingMeasurementError';
  }
}

const OPEN_MEASUREMENTS = new Set([
  'UNV_PORT_SPACING',
  'UNV_VALLEY_WIDTH',
  'UNV_PORT_FACE_ANGLE',
  'UNV_PORT_CL_HEIGHT',
  'UNV_RUNNER_SECTION',
  'UNV_MANIFOLD_HEIGHT',
  'UNV_BOLT_PATTERN',
  'UNV_BLOWER_FLANGE_WIDTH',
  'PLASMA_KERF_IN',
  'PLASMA_MIN_WEB_IN',
]);

export function assertOpenMeasurement(id: string): never {
  if (OPEN_MEASUREMENTS.has(id)) {
    throw new MissingMeasurementError(id);
  }
  throw new MissingMeasurementError(id);
}

/**
 * Ironwork-first lesson order: welding, plasma, quoting, shop tools, drawing review,
 * manufacturing, trades & drawing/rendering first; CNC/5-axis/engine work alongside
 * and clearly labeled when engine-specific. All 12 topics preserved.
 */
export const TOOLS_LESSONS: ToolsLesson[] = [
  {
    id: 'welding-trades',
    topic: 'Welding & Joining',
    title: 'Welding & the joining trades',
    domainNote: 'Ironwork & Metal Shop',
    teachers: ['Claude', 'Gemini'],
    sources: [
      { teacher: 'Claude', file: 'claude-welding-trades-20261127.md' },
      { teacher: 'Gemini', file: 'sister-gemini-welding-trades-20261127.md' },
    ],
    blurb:
      'Learn welding and print reading together. Shop law #1: weld first, machine last. Engine work note: the deck-apex figure is the formula value 12.763277 in — the 12.765 in in the original lessons is stale.',
    bullets: [
      {
        text: 'Learn welding and print reading together, with layout and measuring habits at the same time. Gemini: layout & print reading FIRST, then welding and machinist side by side.',
      },
      {
        text: 'Shop law #1: weld first, machine last — welding after machining warps the finished surfaces.',
      },
      {
        text: 'MIG: ER70S-6 wire + 75/25 argon/CO2, steady bacon-sizzle arc. TIG aluminum: 4043/5356 filler, AC to clean the ~3,700°F oxide crust while the ~1,220°F base melts; DCEN for steel. Stick / flux-core: outdoor work and cast-iron repair (Ni99/Ni55, preheat, 1 in beads, peen, bury in sand).',
      },
      {
        text: 'Five joints (butt bevel 30–37.5° per edge on plate thicker than 3/16 in) and four positions — roll work into 1F/1G flat whenever possible; 3F/3G uphill for structural, downhill only on sheet ≤ 1/8 in; 4F/4G overhead with a tight arc, lower amps, full leather.',
      },
      {
        text: 'AWS A2.4 symbols: below the line = arrow side; left of the symbol = fillet leg size; right = length + pitch (2-4 = 2 in weld every 4 in on center); circle = all around; flag = field weld; tail = process or spec. Which weld code applies to his shop is NEEDING RAY’S MEASUREMENT.',
        provenance: "NEEDING RAY'S MEASUREMENT",
      },
      {
        text: 'Distortion control: tight fit-up, tacking, back-stepping, skip/stitch welds, strongbacks, copper or brass chill bars, pre-shim 0.020–0.040 in. A welded flange plate: leave +0.060 in face stock, weld, cool or stress-relieve, THEN face and drill/thread-mill.',
      },
      {
        text: 'Inspection: visual on every weld; cut-and-bend coupons before structural work; dye penetrant (PT) on aluminum; magnetic particle (MT) on steel; fillet gauge for weld size.',
      },
      {
        text: 'Practice order: flat bead → fillets → fixture-bar tack-and-square → gate joint → TIG thin steel, then aluminum.',
      },
      {
        text: 'Engine work — Engine machinist: deck banks equal at 9.025 in parallel to the crank centerline (6.382 in up and out, apex 12.763277 in); torque-plate plateau hone the 4.000 in bores; 0.015 in deck clearance + 0.039 in gasket = 0.054 in quench.',
        provenance: 'DERIVED',
      },
      {
        text: 'Pattern maker & foundry: 1–3° draft, shrink ~1% iron / ~1.3% aluminum, ISO 8062 stock +0.060–0.125 in on mating flanges.',
      },
      {
        text: 'Sheet metal: V-die opening ~8× thickness, flange ≥ 4× thickness, 5052 bends at 1T, 6061-T6 needs 2T–3T+, keep holes ≥ ~2.5× thickness plus the bend radius from the bend line.',
      },
      {
        text: 'Heat treater: TIG welding 6061-T6 drops heat-affected-zone strength ~50% — stress-relieve before finish machining.',
      },
      {
        text: 'Finisher: powder coat ~0.003–0.006 in per face; Type III hard anodize shrinks a bore ~0.001–0.002 in; vent and drain holes before 840°F hot-dip galvanizing (steam explosion).',
        safety: true,
      },
      {
        text: 'Inspector: match tool precision to the tolerance, first-article inspection, and provenance recorded in the Source Ledger.',
      },
      {
        text: 'Trades per part: gates = layout + welding + sheet metal + finisher; fixture bar = layout + machinist + welding; flange plate = layout + plasma/waterjet blank + machinist + inspector; engine manifold = pattern + foundry + engine machinist + machinist + heat treat if specified + inspector.',
      },
      {
        text: 'Seven-step shop workflow: measure real parts and close the ledger → CAD + Drawing Room + Self-Check → physical verification (print/router mockup — the $15 test) → blank creation → weld + heat treat → machine → finish + final inspector sign-off → unlock Release for Shop.',
      },
    ],
  },
  {
    id: 'plasma-router',
    topic: 'Plasma & Router',
    title: 'Plasma cutting & the CNC router',
    domainNote: 'Ironwork & Metal Shop',
    teachers: ['Claude', 'Gemini'],
    sources: [
      { teacher: 'Claude', file: 'claude-plasma-20261127.md' },
      { teacher: 'Gemini', file: 'sister-gemini-plasma-20261127.md' },
    ],
    blurb:
      'Plasma cuts only conductive metals; the wood side of the shop is the CNC router. Same DXF feeds both machines — but never run plasma near sawdust.',
    bullets: [
      {
        text: 'Plasma cutting uses a 20,000°C+ arc to cut electrically conductive metals only: mild steel, stainless, aluminum, copper, brass. Wood, plastic, and composites are NOT cut by plasma — the wood side is the CNC router.',
      },
      {
        text: 'Blowback (non-HF) pilot-arc supply only on a CNC table — HF-start fries controllers and drives.',
      },
      {
        text: 'Consumables: replace the electrode when the hafnium pit reaches ~0.040–0.060 in; nozzle amperage must match the cut amperage; replace electrode and nozzle as a matched pair; air must be bone-dry and oil-free.',
      },
      {
        text: 'Pierce height is ~2× cut height; cut height is ~0.050–0.060 in. Turn THC anti-dive on for corners, so the torch doesn’t dive when the cut slows.',
      },
      {
        text: 'Nesting order: inside holes FIRST, perimeter LAST; lead-ins 0.15–0.25 in into scrap so the pierce mark lands off the part.',
      },
      {
        text: 'Kerf is ~0.045–0.080 in (FineCut ~0.040–0.050 in). Cut a 2 in × 2 in kerf test square for each nozzle and thickness and record the real kerf before cutting parts.',
        provenance: "NEEDING RAY'S MEASUREMENT",
      },
      {
        text: 'Swirl bevel rule: outer profiles cut clockwise, inside holes counter-clockwise — the right side of travel cuts squarer (~1–3°) and the left side ~5–8°.',
      },
      {
        text: 'Dross reading: thick bubbly dross = too slow; hard thin welded dross = too fast; the sweet spot is faint lag lines at ~10–15° and a crisp top corner.',
      },
      {
        text: 'Tolerances are ±0.015–0.030 in on flat contours. Small-hole rule: holes smaller than ~1.5–2× plate thickness taper or egg out — drill or mill them instead.',
      },
      {
        text: 'The heat-affected zone hardens the cut skin — taps will snap if the cut edge isn’t ground or oversized first.',
      },
      {
        text: 'Safety: #5–#8 shaded lenses; galvanized steel gives off zinc fumes (metal fume fever) — ventilate and use a respirator; never let aluminum cut dust or slag sit submerged in a closed water table — wet aluminum dust produces explosive hydrogen gas; ~250–400V DC open-circuit — power OFF before changing consumables.',
        safety: true,
      },
      {
        text: 'NEVER run plasma near sawdust or an MDF spoilboard — flash fire and dust explosion risk.',
        safety: true,
      },
      {
        text: 'Decorative plates & engine blanks: plasma cuts flat plate art, gate infills, and sign faces directly when webs & islands are bridged, and roughs structural blanks with +0.060–0.125 in stock for machined holes. Never use plasma for finished precision bores.',
        provenance: 'CONCEPT',
      },
      {
        text: 'The router CAN machine a complete Baltic-birch or MDF practice mockup to verify spacing and fit before cutting steel; and a 1/4 in plywood/MDF bolt-check template for engine heads.',
      },
      {
        text: 'Engine work: the blower top plate (15.000 × 7.500 × 0.500 in) works as a plasma rough blank.',
        provenance: 'CONCEPT',
      },
      {
        text: 'Flange plate = plasma blank, then drill and tap on the mill. Wood parts and steel frames team up: plasma steel frames + router wood inlays with ~0.030–0.060 in assembly clearance.',
      },
    ],
  },
  {
    id: 'quoting-estimating',
    topic: 'Quoting & Estimating',
    title: 'Quoting & estimating — from RFQ to a price',
    domainNote: 'Ironwork & Metal Shop',
    teachers: ['Vendor'],
    sources: [
      {
        teacher: 'Vendor',
        file: 'Facebook Reel — Uptool, “Get the next quote moving”, Nov 19, 2026',
        url: 'https://www.facebook.com/Uptool1/videos/1123319443841228/',
      },
    ],
    blurb:
      'How RFQ-to-estimate software works, and what to check before trusting a draft estimate. The example here is Uptool — a vendor ad, presented as one example, never endorsed. Nothing has been signed up for; no trial has been started.',
    bullets: [
      {
        text: 'What it is: a 15-second Reel from Uptool (facebook.com/Uptool1), posted Nov 19, 2026 — an ad for quoting/estimating software for metal & machine shops. Caption: “Ready to tackle the next RFQ? Start with a draft estimate in Uptool, then check the details and set your markup. Try free for one week.”',
      },
      {
        text: 'What it shows: a woman in a machine shop holds up a machined metal bracket and speaks to camera; the video cuts to a computer screen showing an Uptool estimate for a “4G BRACKET” in “Aluminum 6061 T6 / 7051 (sheet / bar)” with quantities and prices.',
      },
      {
        text: 'How RFQ-to-estimate software works: the software reads the RFQ and the CAD files, drafts an estimate (material, quantities, machine time, shop rates), and the shop owner checks the price and sets the markup before the quote goes out. The human check is part of the workflow, not an afterthought.',
      },
      {
        text: 'The 20-to-2-minutes claim: the audio says quoting a part like this used to take 20 minutes and now takes 2. That is Uptool’s ad claim — NOT a verified fact, and not a promise for any other shop or part.',
        provenance: 'VENDOR CLAIM',
      },
      {
        text: 'What to verify before trusting a draft estimate: the material (grade, form, and size — 6061-T6 sheet vs bar or A36 plate vs tube are different prices); quantities and units; the shop’s own rates, not the software’s defaults; setup time and tooling; the markup; and the delivery date against the shop’s real schedule.',
      },
      {
        text: 'Uptool is one example, not a recommendation. A free week is the vendor’s offer — Ray’s call was to build our own version instead (see below); no trial has been started.',
      },
      {
        text: 'Ray’s word, Nov 28: let’s make our own version — RFQ + CAD in, draft estimate out, Ray checks the price and sets the markup, final quote only on his approval. Prices, rates, and markup are his to set on an editable rate card, never invented; anything unsourced is flagged and the estimate stays a draft.',
      },
      {
        text: 'Fit for our shop: a quoting tool only earns its place if the estimates it drafts match what the shop actually charges. Check the first few drafts line by line against a hand-built estimate before trusting it on a real RFQ.',
      },
    ],
  },
  {
    id: 'shop-tools',
    topic: 'Shop Tools',
    title: 'Shop tools — what to buy first, and why',
    domainNote: 'Ironwork & Metal Shop',
    teachers: ['Claude', 'Gemini'],
    sources: [
      { teacher: 'Claude', file: 'claude-tools-20261127.md' },
      { teacher: 'Gemini', file: 'sister-gemini-tools-20261127.md' },
    ],
    blurb:
      'Both teachers agree on the order: measuring first, then workholding, then hand and power tools, then one machine at a time. Never buy a $5,000 machine before owning a $200 micrometer that can check its work. Prices are Gemini’s retail ranges for budgeting — never catalog quotes; Claude quotes no prices.',
    bullets: [
      {
        text: 'Buy measuring tools first — nothing can be verified without them. Measurement comes before cutting.',
      },
      {
        text: 'Digital calipers 6 in / 150 mm, reading to 0.001 in — the most-used tool; checks tube walls, flange thickness, and fitment (and for engine work, the blower’s 15.000 × 7.500 in footprint). Gemini: Mitutoyo 500-196-30 ($125–$165) or iGaging OriginCal ($60–$90); avoid $30 no-name calipers — they lie ±0.003 in.',
        provenance: 'SOURCED',
      },
      {
        text: 'Outside micrometers 0–1 in and 1–2 in — shaft and bore checks with better accuracy than calipers. Gemini: buy 0–1 in first (Mitutoyo $110–$160 each, Fowler $65–$90 each).',
      },
      {
        text: 'Dial / test indicator with magnetic base — runout, flatness, setup alignment; essential for fixture bars and any CNC zero. Gemini: 0.0005 in resolution; vise jaw parallel < 0.0005 in across 6 in; spindle runout < 0.0003 in TIR.',
      },
      {
        text: 'Height gauge + surface plate — lays out and checks machined pads and plates flat.',
      },
      {
        text: 'Gauge blocks — a reference set to verify every other measuring tool.',
      },
      {
        text: 'Engine work — Bore gauge: measures the 4.000 in bores; needed before any engine work. Gemini: dial bore gauge 1.4–6 in, 0.0005 in resolution (Fowler $85–$140, Mitutoyo $180–$260).',
        provenance: 'SOURCED',
      },
      {
        text: 'Thread go/no-go gauges (3/8-16) — checks tapped plate holes and any taps.',
      },
      {
        text: 'Engine work — Feeler gauges 0.001–0.040 in: measure the 0.015 in piston-to-deck clearance and the 0.039 in gasket. 0.015 + 0.039 = 0.054 in quench.',
        provenance: 'SOURCED',
      },
      {
        text: 'Thread pitch gauge — confirm threads (e.g., 3/8-16 = 16 threads per inch vs 3/8-24) before drilling or tapping.',
      },
      {
        text: 'Combination square set, 12 in blade — 90° squareness on gates and railings, plus 45° miters with a protractor head. Gemini: Starrett ($90–$130) or PEC ($50–$75).',
      },
      {
        text: 'Safety gear before the first cut: safety glasses (ANSI Z87.1), hearing protection, gloves, fire extinguisher rated for metal and electrical fires, welding helmet, leathers, fire blanket.',
        safety: true,
      },
      {
        text: 'Buy second — welding (MIG/stick sized to the gates; TIG for visible sculpture or thin aluminum) and machining (drill press, tap set, center drill + tap-drill chart, cutting fluid, rigid tap holder).',
      },
      {
        text: 'Buy later — CNC mill or router only once the manual process is reliable; 5-axis is a large investment, start 3-axis + 3+2; FDM printer first for fit mockups; metal printing via service bureau.',
      },
      {
        text: 'Plasma and waterjet are large capital tools — consider a service bureau first. Gemini: waterjet outsource $80–$150/hour; buy only above ~20 hours/month of thick plate.',
      },
      {
        text: 'Running costs to budget: welding wire/gas/tungsten/tips; plasma electrodes/nozzles/swirl rings; waterjet garnet/nozzles; machining endmills/drills/taps/fluid; printing filament/resin/plates. Compare against current supplier catalogs.',
      },
      {
        text: 'What each tool checks: gates & railings — square, fillet gauge, tape, calipers on wall thickness; flange plate — thread gauges, drill chart, indicator, calipers on hole spacing; engine work — bore gauge for 4.000 in bores, surface plate + height gauge for 9.025 in deck, calipers for 15.000 × 7.500 in blower footprint.',
        provenance: 'SOURCED',
      },
      {
        text: 'Before buying, ask Ray: shop power, floor space, budget; which trades he runs himself vs sends out; what he already owns and its calibration status; whether a service bureau covers plasma, waterjet, or metal printing.',
        provenance: "NEEDING RAY'S MEASUREMENT",
      },
      {
        text: 'Gemini’s budget ranges (retail estimates, not quotes): starter shop $2,500–$5,000; serious hobby shop $6,000–$12,000; CNC-ready shop $15,000–$30,000; full 5-axis / production shop $50,000–$150,000+. Ray’s actual budget and shop space: NEEDING RAY’S MEASUREMENT.',
        provenance: "NEEDING RAY'S MEASUREMENT",
      },
    ],
  },
  {
    id: 'drawing-review-markup',
    topic: 'Drawing Review & Markup',
    title: 'Drawing review & markup — from PDF to BIM',
    domainNote: 'Ironwork & Metal Shop',
    teachers: ['Vendor'],
    sources: [
      {
        teacher: 'Vendor',
        file: 'Facebook Reel — Bluebeam, Bluebeam Max promotion, Nov 9, 2026',
        url: 'https://www.facebook.com/bluebeam/videos/1866042664415921/',
      },
    ],
    blurb:
      'How drawing-review tools work — markup, measurements, version compare, review workflows — and the PDF-to-BIM bridge idea. The example here is Bluebeam Max, a premium paid subscription; the lesson is the workflow, not the product, and ours stays free. Nothing endorsed, nothing signed up for.',
    bullets: [
      {
        text: 'What it is: a 24-second Reel from Bluebeam, posted Nov 9, 2026 — a promotion for Bluebeam Max, a premium subscription plan “powered by AI and our most advanced technologies”. Caption: “Accelerate drawing reviews, automate workflows and bridge the gap between PDF and BIM with Bluebeam Max.”',
      },
      {
        text: 'What it shows: a man speaks to camera in front of construction drawings and blueprints; on-screen text: “AND DEADLINES ARE,” “MAX MAKE SENSE,” “YOUR EXPERIENCE,” “SO TRY BLUEBEAM.” He says deadlines are getting tighter, which is why a tool like Bluebeam Max makes sense; it does not replace the viewer’s experience, it enhances it and lets them work much faster; he invites viewers to try Bluebeam Max for free. The final few spoken words were unclear and are not quoted.',
      },
      {
        text: 'How drawing-review tools work: markup (annotations, callouts, and stamps on the PDF), measurements (length, area, and counts taken from the drawing’s scale), version compare (overlay two revisions and highlight what changed), and review workflows (assign, track, and close comments across a team).',
      },
      {
        text: 'The PDF-to-BIM bridge idea: link the 2D drawing to the 3D model, so a markup on the sheet points at the same element in the model. That is the same direction as our Drawing Room, where the sheet and the 3D model stay linked.',
      },
      {
        text: 'What to verify before trusting a review tool: that measurements use the sheet’s stated scale — e.g. our manifold sheet is drawn at 1:4, and a wrong scale means wrong numbers; that version compare catches real changes, not just re-exports; and that markups stay attached to the right revision.',
        provenance: 'SOURCED',
      },
      {
        text: 'Bluebeam Max is a premium paid subscription — the workflow is the lesson, not the product, and ours stays free. No endorsement, no sign-up, no trial started.',
      },
      {
        text: 'Fit for our shop: our Drawing Room already does the honest version — model-linked dimensions, provenance badges, and a Release-for-Shop gate that stays blocked until Ray measures the open items. A review tool earns its place only if it keeps that honesty: never a green pass on an unverified number.',
      },
    ],
  },
  {
    id: 'manufacturing',
    topic: 'Manufacturing',
    title: 'Manufacturing processes — how metal moves',
    domainNote: 'Ironwork & Metal Shop',
    teachers: ['Claude', 'Gemini'],
    sources: [
      { teacher: 'Claude', file: 'claude-manufacturing-processes-20261127.md' },
      { teacher: 'Gemini', file: 'sister-gemini-manufacturing-20261127.md' },
    ],
    blurb:
      'Gemini’s 11 stages in the order metal moves, plus Claude’s 12 points. The golden law: halving a tolerance can double or triple the cost.',
    bullets: [
      {
        text: 'Shop flow: drawing review → process selection → material order → setup → machining or forming → heat treatment → finishing → inspection → shipping.',
      },
      {
        text: 'Materials: A36/1018 (gates & railings); 6061-T6 (billet plates & boat racks — welding kills the -T6 temper locally, strength drops ~half unless re-treated; cracks if bent too tight); 7075-T6 (cannot be fusion-welded reliably); 5052-H32/3003 (bends tight, welds nicely); gray cast iron (SBC block); 4140/4340 (crank, rods); A356-T6 (heads, cast manifolds).',
      },
      {
        text: 'Casting & forging: draft 1–3° sand / 5–7° forging; shrinkage ~1% iron / ~1.3% aluminum; ISO 8062 machining allowance.',
      },
      {
        text: 'Sheet metal & 2D cutting: K-Factor ~0.33–0.45; 6061-T6 bend radius ~2T–3T+ or use 5052; flange shorter than ~4× thickness bends crooked; springback 1–3°.',
      },
      {
        text: 'Welding: weld first, machine last; torch access ~3/4–1 in for the TIG cup.',
      },
      {
        text: 'Machining: thread milling over tapping for the 12 × 3/8-16 in Performer 60909 heads; endmills are round — no sharp internal corners; length/diameter ratio over 4–6 chatters.',
      },
      {
        text: 'Additive: FDM mockup before cutting metal; binder-jet sand printing for custom castings.',
      },
      {
        text: 'Heat treatment: stress relieve at ~1,100–1,200°F before final machining.',
      },
      {
        text: 'Finishing: hot-dip galvanizing at ~840°F needs drain and vent holes in every closed tube (steam explosion hazard); Type III hard anodize adds ~0.0005–0.001 in per side.',
        safety: true,
      },
      {
        text: 'Tolerances — golden law: halving a tolerance can double or triple the cost. Clearance for 3/8-16 flange holes is ~0.391–0.406 in over the 0.375 in bolt. ISO 2768-mK is still shop shorthand — import verified official ISO 2768 tables before hardcoding pass/fail numbers.',
        provenance: "NEEDING RAY'S MEASUREMENT",
      },
      {
        text: 'Inspection (NDT): Magnaflux, dye penetrant, ultrasonic wall thickness before overboring.',
      },
      {
        text: 'Standards: ISO 2768 (general tolerances), ASME Y14.5 (GD&T), ISO 8062 (casting).',
      },
      {
        text: 'DFM rules: minimum wall thickness, draft on cast features, tool access, hole and pocket depth limits, minimum bend radius and flange length. Flag anything unconfirmed as NEEDING RAY’S MEASUREMENT — never pass it.',
      },
      {
        text: 'Ray’s Provenance Gate (hard stop): block CAM export and “Released for Fabrication” drawings whenever any linked dimension still carries NEEDING RAY’S MEASUREMENT.',
      },
    ],
  },
  {
    id: 'drawing-rendering',
    topic: 'Drawing & Rendering',
    title: 'Drawing & rendering — third-angle, section views, PBR',
    domainNote: 'Ironwork & Metal Shop',
    teachers: ['Claude', 'Gemini'],
    sources: [
      { teacher: 'Claude', file: 'claude-drawing-rendering-20261127.md' },
      { teacher: 'Gemini', file: 'sister-gemini-drawing-rendering-20261127.md' },
    ],
    blurb:
      'The glass-box rule, third-angle projection, section/detail views, and the PBR numbers that make steel renders look real. Sheet orientation is still NEEDING RAY’S MEASUREMENT.',
    bullets: [
      {
        text: 'Three problems with an unlinked drawing (Claude): Top view below Front view is first-angle placement, so confirm the shop’s projection; dimensions living only in a note can’t be checked against a feature; notes should not crowd the Front view edge.',
      },
      {
        text: 'Glass-box rule (Gemini): Front view is the anchor, Top view ABOVE Front, Right-Side view to the right, shaded isometric in the upper right, never dimension on the isometric. Section A-A + Detail B. Model-linked dimensions only. Title block bottom-right: REV 0 — CONCEPT, material TBD, CONCEPT — DO NOT MACHINE, author Raymond Mroczkowski.',
      },
      {
        text: 'Engine work scale math: 17.200 in at 1:4 = 4.300 in on the sheet; 15.000 in at 1:4 = 3.750 in; at 1:2 the same two are 8.600 in and 7.500 in. Sheet Size A at 1:4 vs Size B at 1:2 — orientation NEEDING RAY’S MEASUREMENT.',
        provenance: 'DERIVED',
      },
      {
        text: 'Micro-bevels of 0.015–0.030 in are the #1 realism secret — a perfectly sharp edge never exists in real metal.',
      },
      {
        text: 'PBR roughness numbers (Gemini): brushed/polished metal 0.05–0.28, sand-cast A356 0.55–0.75, hot-rolled / cast iron 0.75–0.85.',
      },
      {
        text: 'HDRI light rig (Gemini): PMREM environment, key light 2.2–2.8 warm (#fff8ee), fill 0.5–0.7, rim 1.4 cool (#dceaff), ACES tone mapping at 1.05.',
      },
      {
        text: 'Cameras: field of view 36–42° (roughly 50–65 mm focal length); 3/4 hero angle. Claude: 50–85 mm focal length for product shots.',
      },
      {
        text: 'Rendering realism = roughness + imperfections + soft shadows. A clean CAD render looks fake because real steel has grain and heat tint.',
      },
      {
        text: 'Dimension tool unstick steps (Gemini): press Esc twice and click empty space, check the Update icon, refresh the tab, D hotkey.',
      },
      {
        text: 'Drawing Room checks (Claude): warn when a view is in the wrong projection, when a dimension has no feature attached, or when a value is unverified.',
      },
    ],
  },
  {
    id: 'cnc-mastery',
    topic: 'CNC Mastery',
    title: 'CNC mastery — the ladder, in learning order',
    domainNote: 'Engine Work',
    teachers: ['Claude', 'Gemini'],
    sources: [
      { teacher: 'Claude', file: 'claude-cnc-mastery-20261127.md' },
      { teacher: 'Gemini', file: 'sister-gemini-cnc-mastery-20261127.md' },
    ],
    blurb:
      'Gemini’s 6-level ladder and Claude’s 10-step path, tied to both fixture/plate machining and engine work parts. Machine and controller values stay NEEDING RAY’S MEASUREMENT until Ray sends them.',
    bullets: [
      {
        text: 'Shop safety first: e-stop, guarding, chip and coolant handling, lockout before any machine change.',
        safety: true,
      },
      {
        text: 'Read the print: datums, GD&T callouts, thread notation (3/8-16). Sourced values are hard limits; concept values are not. NEEDING RAY’S MEASUREMENT means the print is not ready to cut.',
      },
      {
        text: 'Manual machining first: face a block square, drill and tap a hole, measure with a micrometer. Learn what a cut feels like before the CNC hides it.',
      },
      {
        text: 'Coordinates & offsets: right-hand rule; Machine Home G53; Work Offset G54–G59; Tool Length Offset G43 H# — activate the matching H# before moving near the part; cutter wear comp G41/G42.',
      },
      {
        text: 'Setup & workholding: tram the vise jaw parallel to X < 0.0005 in across 6 in; pick up G54 with a 0.200 in edge finder at ~1,000 RPM, move 0.100 in inward, set G54; Z-zero with a 1-2-3 block, 0.001 in shim, or setter — never guess by eye.',
      },
      {
        text: 'Engine work — The 17.200 in fixture bar is longer than one 6 in vise — dual aligned vises, a fixture sub-plate with toe clamps, or 2-setup dowel-pin indexing if X-travel is under 18.5 in.',
        provenance: "NEEDING RAY'S MEASUREMENT",
      },
      {
        text: 'G-code fluency: G0 rapid, G1 feed, G2/G3 arcs, G54, tool offsets, M-codes. Never run CAM code you can’t read line by line.',
      },
      {
        text: 'CRITICAL — G98 vs G99: G98 retracts to the high Initial Z plane, clearing clamps; G99 only to the low R plane. Always use G98 when jumping over clamps.',
      },
      {
        text: 'Rigidity law (L/D)³: sticking an endmill out 2× farther makes it bend 8× more. Choke tools up as short as possible.',
      },
      {
        text: 'Feeds & speeds: RPM = SFM × 3.82 / D_tool; Feed (IPM) = RPM × flutes × chip load. Worked example: 1/2 in 3-flute carbide in 6061-T6 at 500 SFM, 0.002 IPT → RPM 3,820, Feed 22.9 IPM. Adaptive clearing at 10–15% radial, boost feed ~1.4× at 15% stepover.',
        provenance: 'DERIVED',
      },
      {
        text: 'CAM discipline: heights — clearance ≥ 0.500 in above the highest hardware; rough → semi-finish → finish → holes → chamfer; leave 0.015–0.020 in stock to leave; thread mill preferred in expensive aluminum; spot drill → peck drill 5/16 in (0.3125 in) for a 3/8-16 tapped hole, or ~0.391–0.406 in clearance; rigid tap Feed = RPM / 16; chamfer 0.015–0.020 in edge break.',
      },
      {
        text: 'Ball-nose scallop: 1/4 in ball nose at 0.010 in stepover → 0.00010 in scallop; 0.020 in → 0.00040 in; 0.030 in → 0.00090 in.',
        provenance: 'DERIVED',
      },
      {
        text: 'Prove-out: verify every H# and G54 sign twice; dry run at Z +2.000 in over air; real cut at rapid 5–25%, feed override 50–70%; measure critical features BEFORE unclamping.',
      },
      {
        text: 'Engine work practice order: fixture bar (17.200 in span, 15.000 in pocket, 1.100 in shoulders) → 12-hole flange plate → manifold waits until valley width, port face, and bolt pattern are measured.',
        provenance: 'SOURCED',
      },
      {
        text: 'Eight expensive mistakes: forgetting G43 H#; G99 over clamps; dry 6061 without air blast; over-clamping a thin plate; plunging flat endmills; unclamping before measuring; 3 in stickout; G-code on guessed numbers.',
      },
    ],
  },
  {
    id: 'trades-toolpaths',
    topic: 'Trades & Toolpaths',
    title: 'Trades & toolpaths — the work in order',
    domainNote: 'Engine Work',
    teachers: ['Claude', 'Gemini'],
    sources: [
      { teacher: 'Claude', file: 'claude-trades-toolpaths-20261127.md' },
      { teacher: 'Gemini', file: 'sister-gemini-trades-toolpaths-20261127.md' },
    ],
    blurb:
      'Trades in order, the CAM routine, and the toolpath work (including engine work starter parts — blocked until the port face is measured).',
    bullets: [
      {
        text: 'Trades in order: welder/fabricator and machinist first, then pattern maker/foundry, heat treater, finisher/painter, inspector. Gemini: layout, print reading, and shop math first.',
      },
      {
        text: 'The 8-step CAM routine: setup OP10/OP20 → G54 + G43 H# → tool selection → feeds and speeds with chip thinning (42.0 IPM at 4,000 RPM on a 3-flute 1/2 in endmill at 15% width of cut) → rough → semi-finish → finish → holes → chamfer → simulate → post and read the G-code.',
      },
      {
        text: 'Thread mill is safest for the 12 × 3/8-16 holes; rigid tap 3/8-16 at 400 RPM = 25.0 IPM.',
      },
      {
        text: 'CRITICAL X-travel check: perimeter milling 17.200 in needs ~18.2+ in X travel; ≥ 19 in = one clamp across dual vises; < 18.5 in = dowel-pin slide method.',
        provenance: "NEEDING RAY'S MEASUREMENT",
      },
      {
        text: 'Engine work — Fixture bar OP10/OP20 with 1.100 ± 0.002 in shoulders.',
        provenance: 'DERIVED',
      },
      {
        text: 'Engine work — Flange plate blocked until measured. Manifold blocked until measured: OP10 china-wall datum → OP20 blower pad → OP30/OP40 banks at the measured port angle — NEVER the 4.400 in bore spacing for port positions.',
        provenance: 'CONCEPT',
      },
      {
        text: 'Engine work starting parts: fixture bar first, flange plate second, manifold waits until valley width, port face, and bolt pattern are measured.',
      },
      {
        text: 'Needs from Ray for real toolpaths: machine make/model/axes/travel, controller + post, spindle speed range + power, tool library, fixture/clamp drawings with clearance, material specs, stock sizes.',
        provenance: "NEEDING RAY'S MEASUREMENT",
      },
    ],
  },
  {
    id: 'five-axis',
    topic: '5-Axis',
    title: '5-axis machines, tools & toolpaths',
    domainNote: 'Engine Work',
    teachers: ['Claude', 'Gemini'],
    sources: [
      { teacher: 'Claude', file: 'claude-5axis-20261127.md' },
      { teacher: 'Gemini', file: 'sister-gemini-5axis-20261127.md' },
    ],
    blurb:
      'Two rotary axes on top of X/Y/Z. Learn 3+2 first — 90% of real 5-axis work — and only then simultaneous 5-axis. Machine-specific values stay NEEDING RAY’S MEASUREMENT.',
    bullets: [
      {
        text: 'A 3-axis machine moves X, Y, Z only. A 5-axis machine adds two rotary axes, so the tool can tilt to angled faces and undercuts in one setup — e.g. the SBC manifold’s 45° valley walls and tilted port faces without re-clamping.',
      },
      {
        text: 'Rotary labels: A around X, B around Y, C around Z — check his controller’s convention, since some machines swap them.',
      },
      {
        text: 'Machine types: trunnion (table-tilt), tilt-head, table-table, head-table. Engine work: a 17.200 in manifold needs a trunnion with more than 17.200 in swing clearance between the ears. Diagonal with the 16.000 in placeholder width = 23.491 in (radius 11.746 in).',
        provenance: "NEEDING RAY'S MEASUREMENT",
      },
      {
        text: 'RTCP (Rotation Tool Center Point): without it, every rotary move shifts the tool tip. Older machines and Fusion Personal Use posts often lack full RTCP. Pivot distance and singularity / gimbal lock (B = 0°) matter on every tilted setup.',
      },
      {
        text: '3+2 positional first: tilt the part or tool to a fixed angle, lock it, then cut a normal 3-axis path. Simpler, more rigid, no RTCP required — the right first method for angled faces.',
      },
      {
        text: 'Simultaneous 5-axis: all five axes move during the cut. Needed for curved surfaces with changing tool angle, such as port transitions — only after 3+2 and simulation are reliable.',
      },
      {
        text: 'Tooling: ball nose, tapered ball nose, lollipop (undercuts), barrel / lens cutters — R = 0.500 in effective radius on a 1/4 in shank gives 3–5× wider stepovers than a ball nose at the same scallop height. Shrink-fit / hydraulic holders (< 0.0002 in runout) beat ER collets (0.0005–0.001 in).',
      },
      {
        text: 'Toolpaths in difficulty order: 3+2 drilling/facing → 3+2 pocketing → swarf → flowline with 5–15° lead/lag → multi-axis chamfer. A ball-nose tip dead-center has zero surface speed — always tilt 5–15° lead.',
      },
      {
        text: 'Collision avoidance + full machine simulation are non-negotiable: check holder, spindle, and fixture against the part at every rotary position. The post must output G43.4 (RTCP) correctly for the controller; verify the first 5-axis program with a dry run in air at 5% rapid.',
      },
      {
        text: 'Engine work — Manifold: 4–5 setups on 3-axis vs 2 on a 3+2 trunnion (OP10 bottom + OP20 everything else, tilting to the measured port face angle for both banks).',
      },
      {
        text: 'Top 5 mistakes: running simultaneous 5-axis before mastering 3+2; forgetting RTCP/G43.4; long skinny tools in ER collets; cutting with the ball-nose tip dead-center; skipping full machine simulation — a 5-axis holder collision at rapid speed is a $2,000+ repair.',
      },
      {
        text: 'Engine work: until the valley width, port angle, and rotary offsets are measured, the manifold’s 5-axis program stays a concept.',
        provenance: 'CONCEPT',
      },
    ],
  },
  {
    id: 'design-enhancements',
    topic: 'Design Enhancements',
    title: 'Design enhancements — Source Ledger, Self-Check, Engine Math',
    domainNote: 'Engine Work',
    teachers: ['Claude', 'Gemini'],
    sources: [
      { teacher: 'Claude', file: 'claude-design-enhancements-lesson2-20261127.md' },
      { teacher: 'Gemini', file: 'sister-gemini-design-enhancements-20261127.md' },
    ],
    blurb:
      'Three enhancements the crew taught fresh: the Source Ledger, the Self-Check panel, and Engine Build Math — plus the section-views lesson. Claude’s example used the stale 12.765 in; the value here is the formula value 12.763277 in.',
    bullets: [
      {
        text: 'Source Ledger: the status is stored WITH the value — a value with no source can’t be stored as SOURCED. It is the must-have foundation; a tainted badge is inherited by everything that uses the value. A “Record Ray’s Measurement” step promotes a value to SOURCED, rebuilds, and exports SOURCE_LEDGER.json.',
      },
      {
        text: 'Self-Check panel: a failed check blocks export; an unverified check shows a warning, never a green pass. Checks SC-01 through SC-06, including SC-05, the X-travel check at ~18.2+ in. Engine work: deck planes meet at 12.763277 in (formula value — Claude’s example used the stale 12.765 in).',
        provenance: 'DERIVED',
      },
      {
        text: 'Engine work — Engine Build Math: displacement ≈ 349.8 CID — 43.731 cc per cylinder, 349.85 CID, 5.73 L, bore/stroke ratio 1.149, piston speed 3,480 ft/min at 6,000 RPM, quench 0.054 in, deck clearance volume 3.09 cc, gasket volume 8.03 cc at a 4.000 in bore.',
        provenance: 'DERIVED',
      },
      {
        text: 'Engine work: compression ratio is unverified — chamber and piston volumes are NEEDING RAY’S MEASUREMENT. What-If Sandbox Mode is stamped [ASSUMED SCENARIO] so a what-if never reads as a fact.',
        provenance: "NEEDING RAY'S MEASUREMENT",
      },
      {
        text: 'Section views (Lesson 2): full, half, offset, revolved, removed. Hatch rules: ribs and webs are not hatched lengthwise; threads are shown by convention. Engine work: Section A-A is the valley center plane; Section B-B is a bolt hole — its spacing is NEEDING RAY’S MEASUREMENT.',
        provenance: "NEEDING RAY'S MEASUREMENT",
      },
      {
        text: 'Wire order (Gemini): Ledger → Math → Showroom / Drawing Room → Self-Check. The ledger feeds the math, the math feeds the views, the self-check guards the export.',
      },
    ],
  },
  {
    id: 'onshape-fusion',
    topic: 'Onshape & Fusion',
    title: 'Onshape & Fusion 360 — the modeling rooms',
    domainNote: 'Engine Work',
    teachers: ['Claude', 'Gemini'],
    sources: [
      { teacher: 'Claude', file: 'claude-onshape-manifold-sequence-20261127.md' },
      { teacher: 'Claude', file: 'claude-fusion360-teaching-20261127.md' },
      { teacher: 'Gemini', file: 'sister-gemini-onshape-fusion-20261127.md' },
    ],
    blurb:
      'The Onshape modeling sequence (SBC manifold example) and the Fusion 360 teaching path. NOTE: the Onshape account is Pro Discovery — no AI Advisor exists on it; the AI rules below are about prompting discipline, not an in-app AI tool.',
    bullets: [
      {
        text: 'Engine work — Onshape sequence: variables first (#SRC_*, #DRV_*, #CONCEPT_*, #NEED_RAY_*); CONCEPT envelope only; do NOT cut runner bores, drill the 12 bolt holes, or dimension port faces until Ray measures.',
      },
      {
        text: 'Engine work — Deck apex formula: 9.025 / sin(45°) = 12.763277 in. Deck centers 6.382 / 6.382 in. Bore span 17.200 in. Blower setback 1.100 in each end.',
        provenance: 'DERIVED',
      },
      {
        text: 'Engine work: the 0.015 in deck clearance is a piston clearance, NOT a vertical stack height — never add it to the deck offset. The 0.039 in gasket is the stack offset.',
        provenance: 'SOURCED',
      },
      {
        text: 'AI rules (Claude): layout options only; hard limits in every prompt; reject any added or changed dimension; never let AI pick port spacing. No dimension from a reference image — look only, never measure from a picture.',
      },
      {
        text: 'Fusion Rule #1: Create Component First — never leave sketch lines blue (under-constrained).',
      },
      {
        text: 'Fusion feeds & speeds: RPM = SFM × 3.82 / D_tool; Feed (IPM) = RPM × N_flutes × chip load. Worked example: 1/2 in 3-flute carbide in 6061-T6 at 500 SFM, 0.002 IPT → RPM 3,820, Feed 22.9 IPM.',
        provenance: 'DERIVED',
      },
      {
        text: 'Read the first 25 lines of the .nc file every time before running it. Engine work first project: the “SBC 350 Bore-Span & Blower Centering Fixture Bar”.',
      },
      {
        text: 'Fusion Personal Use is non-commercial only, disables G0 rapids and multi-tool changes in one NC program, and keeps storage private — unlike Onshape Free, which is public.',
      },
      {
        text: 'Fusion learning order (Claude): interface and timeline → constrained sketches → parametric modeling → patterns and mirrors → assemblies → drawings → CAM → post-processing and dry run. First project: a 3/8-16 bolt flange plate. Licensing is unverified by him.',
      },
    ],
  },
];
