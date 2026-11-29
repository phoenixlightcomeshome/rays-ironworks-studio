/**
 * src/cad/parametricExtrudeEngine.ts
 * Concept assembly builder for Weiand 6-71 SBC 350 manifold study.
 */
import { ProvenanceStatus, SpecLedger } from './specLedger';

export interface AssemblyPartBounds {
  size: { x: number; y: number; z: number };
}

export interface Weiand671AssemblyPart {
  id: string;
  name: string;
  boundsIn: AssemblyPartBounds;
  provenance: ProvenanceStatus;
}

export interface Weiand671AssemblyResult {
  mode: 'CONCEPT_PREVIEW' | 'SHOP_VERIFIED';
  parts: Weiand671AssemblyPart[];
  notes: string[];
}

export function buildWeiand671ManifoldAssembly(
  ledger: SpecLedger,
  opts: { mode: 'CONCEPT_PREVIEW' | 'SHOP_VERIFIED' },
): Weiand671AssemblyResult {
  const boreSpan = ledger.requireValue('DRV_BORE_SPAN', opts);
  const blockWidthPlaceholder = ledger.requireValue(
    'CONCEPT_BLOCK_WIDTH_PLACEHOLDER',
    opts,
  );
  const blowerHeight = ledger.requireValue('SRC_BLOWER_HEIGHT', opts);
  const manifoldHeightConcept = 4.25;

  return {
    mode: opts.mode,
    parts: [
      {
        id: 'manifold-plenum-concept',
        name: 'SBC 350 Blower Manifold Plenum (Concept Envelope)',
        boundsIn: {
          size: {
            x: blockWidthPlaceholder,
            y: manifoldHeightConcept,
            z: boreSpan,
          },
        },
        provenance: "NEEDING RAY'S MEASUREMENT",
      },
      {
        id: 'weiand-671-housing',
        name: 'Weiand 6-71 Supercharger Reference Envelope',
        boundsIn: {
          size: {
            x: 11.25,
            y: blowerHeight,
            z: ledger.requireValue('SRC_BLOWER_LEN', opts),
          },
        },
        provenance: 'SOURCED',
      },
    ],
    notes: [
      'Runner bores and 12 × 3/8-16 intake flange bolt pattern omitted until physical Performer 60909 inspection.',
    ],
  };
}
