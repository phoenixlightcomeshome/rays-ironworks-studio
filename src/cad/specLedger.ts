/**
 * src/cad/specLedger.ts
 * Parametric specification ledger with strict measurement provenance tracking.
 */

export type ProvenanceStatus =
  | 'SOURCED'
  | 'DERIVED'
  | 'CONCEPT'
  | "NEEDING RAY'S MEASUREMENT";

export interface LedgerEntry {
  key: string;
  label: string;
  value: number | null;
  unit: 'in' | 'deg' | 'lbs';
  provenance: ProvenanceStatus;
  sourceNote: string;
}

export class SpecLedger {
  private readonly entries = new Map<string, LedgerEntry>();

  public setEntry(entry: LedgerEntry): void {
    this.entries.set(entry.key, { ...entry });
  }

  public getEntry(key: string): LedgerEntry | undefined {
    return this.entries.get(key);
  }

  public listEntries(): LedgerEntry[] {
    return Array.from(this.entries.values());
  }

  public requireValue(
    key: string,
    opts?: { mode?: 'CONCEPT_PREVIEW' | 'SHOP_VERIFIED' },
  ): number {
    const entry = this.entries.get(key);
    if (!entry || entry.value === null) {
      throw new Error(
        `[SpecLedger] Value for "${key}" is missing (NEEDING RAY'S MEASUREMENT).`,
      );
    }
    if (
      opts?.mode === 'SHOP_VERIFIED' &&
      (entry.provenance === 'CONCEPT' ||
        entry.provenance === "NEEDING RAY'S MEASUREMENT")
    ) {
      throw new Error(
        `[SpecLedger] "${key}" is ${entry.provenance} and cannot be used for SHOP_VERIFIED build.`,
      );
    }
    return entry.value;
  }
}

export function createWeiand671ManifoldLedger(): SpecLedger {
  const ledger = new SpecLedger();

  ledger.setEntry({
    key: 'SRC_SBC_BORE',
    label: 'SBC 350 Cylinder Bore',
    value: 4.0,
    unit: 'in',
    provenance: 'SOURCED',
    sourceNote: 'Standard Chevy 350 bore interface (4.000 in).',
  });
  ledger.setEntry({
    key: 'SRC_BORE_SPACING',
    label: 'SBC Bore Centerline Spacing',
    value: 4.4,
    unit: 'in',
    provenance: 'SOURCED',
    sourceNote: 'Standard SBC 4.400 in bore-to-bore spacing.',
  });
  ledger.setEntry({
    key: 'SRC_DECK_HEIGHT',
    label: 'SBC Block Deck Height',
    value: 9.025,
    unit: 'in',
    provenance: 'SOURCED',
    sourceNote: '9.025 in deck height @ 90 deg V-angle.',
  });
  ledger.setEntry({
    key: 'SRC_GASKET_THK',
    label: 'Intake Gasket Compressed Thickness',
    value: 0.039,
    unit: 'in',
    provenance: 'SOURCED',
    sourceNote: '0.039 in nominal gasket thickness.',
  });
  ledger.setEntry({
    key: 'SRC_DECK_CLEARANCE',
    label: 'Piston-to-Deck Reference Clearance',
    value: 0.015,
    unit: 'in',
    provenance: 'SOURCED',
    sourceNote: '0.015 in deck clearance reference.',
  });
  ledger.setEntry({
    key: 'DRV_BORE_SPAN',
    label: '4-Cylinder Bore Span (Centerline-to-End)',
    value: 17.2,
    unit: 'in',
    provenance: 'DERIVED',
    sourceNote: '3 × 4.400 in spacing + 4.000 in bore = 17.200 in.',
  });
  ledger.setEntry({
    key: 'SRC_BLOWER_LEN',
    label: 'Weiand 6-71 Case Flange Length',
    value: 15.0,
    unit: 'in',
    provenance: 'SOURCED',
    sourceNote: '15.000 in blower mounting flange length.',
  });
  ledger.setEntry({
    key: 'SRC_BLOWER_HEIGHT',
    label: 'Weiand 6-71 Supercharger Case Height',
    value: 7.5,
    unit: 'in',
    provenance: 'SOURCED',
    sourceNote: '7.500 in blower housing height.',
  });
  ledger.setEntry({
    key: 'DRV_BLOWER_SETBACK',
    label: 'Centered Blower Fore/Aft Setback',
    value: 1.1,
    unit: 'in',
    provenance: 'DERIVED',
    sourceNote: '(17.200 in bore span - 15.000 in blower) / 2 = 1.100 in.',
  });
  ledger.setEntry({
    key: 'CONCEPT_BLOCK_WIDTH_PLACEHOLDER',
    label: 'Concept Envelope Width (Placeholder)',
    value: 16.0,
    unit: 'in',
    provenance: 'CONCEPT',
    sourceNote:
      "Concept envelope placeholder; physical Performer 60909 head inspection NEEDED.",
  });
  ledger.setEntry({
    key: 'UNVERIFIED_BOLT_PATTERN',
    label: '12 × 3/8-16 Intake Bolt Coordinates',
    value: null,
    unit: 'in',
    provenance: "NEEDING RAY'S MEASUREMENT",
    sourceNote:
      'Intentionally omitted until physical Performer 60909 head inspection closes.',
  });

  return ledger;
}
