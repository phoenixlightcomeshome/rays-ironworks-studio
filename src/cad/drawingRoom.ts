/**
 * src/cad/drawingRoom.ts
 * Generates ASME Y14.3 third-angle concept blueprint SVG for the Weiand 6-71 study.
 */
import { SpecLedger } from './specLedger';

export interface ManifoldConceptDrawing {
  title: string;
  subtitle: string;
  boreIn: number;
  spacingIn: number;
  deckHeightIn: number;
  boreSpanIn: number;
  blowerLenIn: number;
  blowerHeightIn: number;
  setbackIn: number;
}

export function createManifoldConceptDrawing(
  ledger: SpecLedger,
): ManifoldConceptDrawing {
  return {
    title: 'SBC 350 / WEIAND 6-71 MANIFOLD — CONCEPT STUDY',
    subtitle: 'ASME Y14.3 THIRD-ANGLE ORTHOGRAPHIC + SECTION A-A (AMBER = CONCEPT / NEEDING MEASUREMENT)',
    boreIn: ledger.requireValue('SRC_SBC_BORE', { mode: 'CONCEPT_PREVIEW' }),
    spacingIn: ledger.requireValue('SRC_BORE_SPACING', { mode: 'CONCEPT_PREVIEW' }),
    deckHeightIn: ledger.requireValue('SRC_DECK_HEIGHT', { mode: 'CONCEPT_PREVIEW' }),
    boreSpanIn: ledger.requireValue('DRV_BORE_SPAN', { mode: 'CONCEPT_PREVIEW' }),
    blowerLenIn: ledger.requireValue('SRC_BLOWER_LEN', { mode: 'CONCEPT_PREVIEW' }),
    blowerHeightIn: ledger.requireValue('SRC_BLOWER_HEIGHT', { mode: 'CONCEPT_PREVIEW' }),
    setbackIn: ledger.requireValue('DRV_BLOWER_SETBACK', { mode: 'CONCEPT_PREVIEW' }),
  };
}

export function renderDrawingSheetToSvg(drawing: ManifoldConceptDrawing): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 920 560" width="920" height="560">
  <rect width="920" height="560" fill="#0d1b33" />
  <rect x="18" y="18" width="884" height="524" fill="none" stroke="#93c5fd" stroke-width="2" />
  <rect x="26" y="26" width="868" height="508" fill="none" stroke="#3b82f6" stroke-width="0.75" opacity="0.65" />

  <!-- Top Elevation: Side Profile -->
  <text x="48" y="56" fill="#e2e8f0" font-family="monospace" font-size="13" font-weight="bold">TOP / SIDE PROFILE — BORE SPAN &amp; SETBACKS</text>
  <line x1="80" y1="86" x2="430" y2="86" stroke="#38bdf8" stroke-width="1.4" />
  <line x1="80" y1="78" x2="80" y2="112" stroke="#38bdf8" stroke-width="1" />
  <line x1="430" y1="78" x2="430" y2="112" stroke="#38bdf8" stroke-width="1" />
  <text x="255" y="79" fill="#7dd3fc" font-family="monospace" font-size="11" text-anchor="middle">BORE SPAN ${drawing.boreSpanIn.toFixed(3)} IN (DERIVED)</text>

  <!-- Base Manifold Concept -->
  <rect x="80" y="150" width="350" height="56" fill="#172b4d" stroke="#f59e0b" stroke-width="2" stroke-dasharray="6,4" />
  <!-- Weiand 6-71 Housing -->
  <rect x="102" y="96" width="306" height="54" fill="#1e3a5f" stroke="#e2e8f0" stroke-width="2" />
  <text x="255" y="128" fill="#f8fafc" font-family="monospace" font-size="12" text-anchor="middle">WEIAND 6-71 (${drawing.blowerLenIn.toFixed(3)}" × ${drawing.blowerHeightIn.toFixed(3)}")</text>
  <text x="255" y="182" fill="#fcd34d" font-family="monospace" font-size="11" text-anchor="middle">PLENUM CONCEPT — NEEDING HEAD INSPECTION</text>
  <text x="91" y="142" fill="#7dd3fc" font-family="monospace" font-size="10" text-anchor="middle">${drawing.setbackIn.toFixed(3)}"</text>
  <text x="419" y="142" fill="#7dd3fc" font-family="monospace" font-size="10" text-anchor="middle">${drawing.setbackIn.toFixed(3)}"</text>

  <!-- Section A-A: 90 deg V Block Reference -->
  <text x="530" y="56" fill="#e2e8f0" font-family="monospace" font-size="13" font-weight="bold">SECTION A-A — 90° V INTERFACE</text>
  <line x1="700" y1="80" x2="700" y2="330" stroke="#60a5fa" stroke-width="1" stroke-dasharray="5,4" />
  <path d="M560 280 L640 200 L760 200 L840 280 L790 320 L610 320 Z" fill="#172b4d" stroke="#f59e0b" stroke-width="1.8" stroke-dasharray="5,3" />
  <rect x="645" y="112" width="110" height="88" fill="#1e3a5f" stroke="#e2e8f0" stroke-width="2" />
  <line x1="600" y1="240" x2="700" y2="320" stroke="#38bdf8" stroke-width="1.4" />
  <line x1="800" y1="240" x2="700" y2="320" stroke="#38bdf8" stroke-width="1.4" />
  <text x="700" y="346" fill="#7dd3fc" font-family="monospace" font-size="11" text-anchor="middle">DECK ${drawing.deckHeightIn.toFixed(3)} IN @ 90° V · BORE ${drawing.boreIn.toFixed(3)}" / SPACING ${drawing.spacingIn.toFixed(3)}"</text>

  <!-- Omitted Bolt Callout Box -->
  <rect x="48" y="252" width="420" height="106" fill="#101f38" stroke="#f59e0b" stroke-width="1.5" stroke-dasharray="6,4" />
  <text x="64" y="278" fill="#fbbf24" font-family="monospace" font-size="12" font-weight="bold">INTENTIONALLY OMITTED PENDING HEAD MEASUREMENT:</text>
  <text x="64" y="300" fill="#fde68a" font-family="monospace" font-size="11">• Runner port bores &amp; angle transitions</text>
  <text x="64" y="320" fill="#fde68a" font-family="monospace" font-size="11">• 12 × 3/8-16 Performer 60909 bolt coordinates</text>
  <text x="64" y="340" fill="#fde68a" font-family="monospace" font-size="11">• Width &amp; plenum height = CONCEPT ONLY</text>

  <!-- Title Block -->
  <rect x="26" y="438" width="868" height="96" fill="#091326" stroke="#93c5fd" stroke-width="1.5" />
  <line x1="600" y1="438" x2="600" y2="534" stroke="#93c5fd" stroke-width="1" />
  <text x="44" y="466" fill="#f8fafc" font-family="monospace" font-size="14" font-weight="bold">${drawing.title}</text>
  <text x="44" y="490" fill="#fbbf24" font-family="monospace" font-size="10.5">${drawing.subtitle}</text>
  <text x="44" y="514" fill="#93c5fd" font-family="monospace" font-size="10.5">RAY'S IRONWORKS &amp; AEROFORGE 3D STUDIO · RAYMOND MROCZKOWSKI</text>
  <text x="620" y="466" fill="#e2e8f0" font-family="monospace" font-size="11">PROVENANCE: CONCEPT STUDY</text>
  <text x="620" y="490" fill="#fbbf24" font-family="monospace" font-size="11">STATUS: NEEDING RAY'S MEASUREMENT</text>
  <text x="620" y="514" fill="#93c5fd" font-family="monospace" font-size="11">NOT FOR SHOP CUTTING / SALE</text>
</svg>`;
}
