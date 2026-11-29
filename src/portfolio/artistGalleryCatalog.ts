/**
 * src/portfolio/artistGalleryCatalog.ts
 *
 * AeroForge Artist Portfolio (1 of 3) — Ironwork & Digital Art Gallery Catalog,
 * Real Story & Pricing Provenance, CAD Assembly/Drawing Bridge, and Readiness Auditor.
 *
 * Builds on:
 * - ../cad/specLedger (SpecLedger, ProvenanceStatus, createWeiand671ManifoldLedger)
 * - ../cad/drawingRoom (createManifoldConceptDrawing, renderDrawingSheetToSvg)
 * - ../cad/parametricExtrudeEngine (buildWeiand671ManifoldAssembly, Weiand671AssemblyResult)
 * - ../cad/showroomPbrRenderer (CameraPresetId type for Showroom deep-links)
 *
 * ZERO-INVENTION RULE:
 * - Never invents artwork titles, stories, dimensions, weights, photo URLs, or dollar prices.
 * - Prices use integer cents (`number | null`) — null throws UnpricedArtworkError at checkout.
 * - Unentered physical/story/media fields carry NEEDING RAY'S MEASUREMENT provenance.
 */
import {
  SpecLedger,
  ProvenanceStatus,
  createWeiand671ManifoldLedger,
} from '../cad/specLedger';
import {
  createManifoldConceptDrawing,
  renderDrawingSheetToSvg,
} from '../cad/drawingRoom';
import {
  buildWeiand671ManifoldAssembly,
  Weiand671AssemblyResult,
} from '../cad/parametricExtrudeEngine';
import type { CameraPresetId } from '../cad/showroomPbrRenderer';

export type ArtworkMedium =
  | 'IRONWORK_GATE' | 'IRONWORK_SCULPTURE' | 'CUSTOM_METAL_FABRICATION' | 'DIGITAL_3D_CAD' | 'SHOWROOM_RENDER_PRINT';

export type AvailabilityStatus =
  | 'AVAILABLE' | 'COMMISSION_SAMPLE' | 'SOLD' | 'CONCEPT_EXHIBITION_ONLY' | "NEEDING RAY'S MEASUREMENT";

export type FulfillmentType =
  | 'FREIGHT_CRATED_PHYSICAL' | 'PARCEL_PHYSICAL' | 'LOCAL_PICKUP_OR_INSTALL' | 'DIGITAL_DOWNLOAD_OR_PRINT';

export interface ArtworkDimensionsIn {
  lengthIn: number | null;
  widthIn: number | null;
  heightIn: number | null;
  weightLbs: number | null;
  provenance: ProvenanceStatus;
  note?: string;
}

export interface ArtworkPriceSpec {
  /** Integer USD cents (e.g., 250000 = $2,500.00). Null blocks checkout! */
  amountCents: number | null;
  currency: 'USD';
  /** Optional shipping/crating estimate in cents; null if calculated by quote or digital */
  flatShippingCents: number | null;
  taxable: boolean;
  provenance: ProvenanceStatus;
  note?: string;
}

export interface ArtworkStory {
  headline: string;
  /** Ray's real narrative (inspiration, build story, client/site context). Null until Ray writes it. */
  narrative: string | null;
  craftNotes: string[];
  yearCompleted: number | null;
  locationOrExhibition: string | null;
  provenance: ProvenanceStatus;
}

export interface ArtworkMediaAsset {
  id: string;
  kind: 'PHOTO' | 'CAD_SHOWROOM_SNAPSHOT' | 'TECHNICAL_DRAWING_SVG' | 'PROCESS_VIDEO';
  urlOrDataUri: string | null;
  altText: string;
  caption?: string;
  provenance: ProvenanceStatus;
}

export interface LinkedCadShowcase {
  ledger: SpecLedger;
  assembly: Weiand671AssemblyResult;
  drawingBlueprintSvg: string;
  recommendedCameraPreset: CameraPresetId;
}

export interface PortfolioPiece {
  id: string;
  slug: string;
  title: string;
  artistName: string;
  medium: ArtworkMedium;
  materials: string[];
  processesUsed: string[];
  availability: AvailabilityStatus;
  fulfillment: FulfillmentType;
  editionText: string;
  dimensions: ArtworkDimensionsIn;
  price: ArtworkPriceSpec;
  story: ArtworkStory;
  media: ArtworkMediaAsset[];
  /** Optional live bridge to the 4 CAD modules for digital engineering pieces */
  cadShowcase?: LinkedCadShowcase;
  featuredForGrantJury: boolean;
  tags: string[];
}

export interface PieceReadinessReport {
  pieceId: string;
  title: string;
  shopCheckoutReady: boolean;
  grantJuryReady: boolean;
  missingForShop: string[];
  missingForGrantJury: string[];
}

export class UnpricedArtworkError extends Error {
  public readonly pieceId: string;
  constructor(pieceId: string, title: string) {
    super(`[UnpricedArtworkError] Piece "${title}" (${pieceId}) has no verified price (NEEDING RAY'S MEASUREMENT). ` + `Never invent a checkout price.`);
    this.name = 'UnpricedArtworkError';
    this.pieceId = pieceId;
  }
}

export class UnverifiedPortfolioFieldError extends Error {
  public readonly pieceId: string;
  constructor(pieceId: string, missingFields: string[]) {
    super(`[UnverifiedPortfolioFieldError] Piece "${pieceId}" cannot proceed due to unverified fields: ${missingFields.join('; ')}`);
    this.name = 'UnverifiedPortfolioFieldError';
    this.pieceId = pieceId;
  }
}

export function formatUsdCents(amountCents: number | null): string {
  if (amountCents === null) return "PRICE: NEEDING RAY'S MEASUREMENT";
  return new Intl.NumberFormat('en-US', {
    style: 'currency', currency: 'USD',
  }).format(amountCents / 100);
}

export class ArtistGalleryCatalog {
  private readonly pieces = new Map<string, PortfolioPiece>();
  public readonly artistName = 'Raymond Mroczkowski';
  public readonly studioName = "Ray's Ironworks & AeroForge 3D Studio";
  public readonly contactEmail = 'raysironworks101@gmail.com';

  public registerPiece(piece: PortfolioPiece): void {
    if (piece.price.amountCents !== null) {
      if (!Number.isInteger(piece.price.amountCents) || piece.price.amountCents <= 0) {
        throw new Error(`Piece "${piece.id}" price.amountCents must be a positive integer or null.`);
      }
    }
    this.pieces.set(piece.id, {
      ...piece, materials: [...piece.materials], processesUsed: [...piece.processesUsed], media: [...piece.media], tags: [...piece.tags],
    });
  }

  public getPiece(id: string): PortfolioPiece {
    const piece = this.pieces.get(id);
    if (!piece) {
      throw new Error(`Portfolio piece "${id}" does not exist in catalog.`);
    }
    return piece;
  }

  public listAll(): PortfolioPiece[] {
    return Array.from(this.pieces.values());
  }

  public listByMedium(medium: ArtworkMedium): PortfolioPiece[] {
    return this.listAll().filter((p) => p.medium === medium);
  }

  public listGrantFeatured(): PortfolioPiece[] {
    return this.listAll().filter((p) => p.featuredForGrantJury);
  }

  /**
   * Evaluates whether a piece has real story, dimensions, media, and pricing ready
   * for direct buyer checkout and/or grant jury submission.
   */
  public evaluatePieceReadiness(id: string): PieceReadinessReport {
    const p = this.getPiece(id);
    const missingForShop: string[] = [];
    const missingForGrantJury: string[] = [];

    // Shop checks
    if (p.availability !== 'AVAILABLE') {
      missingForShop.push(`Availability is "${p.availability}" (must be AVAILABLE for direct checkout).`);
    }
    if (p.price.amountCents === null) {
      missingForShop.push("Price is null (NEEDING RAY'S MEASUREMENT).");
    }
    if (p.price.provenance === "NEEDING RAY'S MEASUREMENT") {
      missingForShop.push("Price provenance is NEEDING RAY'S MEASUREMENT.");
    }
    if (
      p.fulfillment !== 'DIGITAL_DOWNLOAD_OR_PRINT' &&
      (p.dimensions.lengthIn === null ||
        p.dimensions.widthIn === null ||
        p.dimensions.heightIn === null ||
        p.dimensions.weightLbs === null)
    ) {
      missingForShop.push("Physical dimensions/weight incomplete for shipping/crating (NEEDING RAY'S MEASUREMENT).");
    }
    if (
      p.fulfillment === 'PARCEL_PHYSICAL' || p.fulfillment === 'FREIGHT_CRATED_PHYSICAL') {
      if (p.price.flatShippingCents === null) {
        missingForShop.push("Shipping/crating fee is null (NEEDING RAY'S MEASUREMENT).");
      }
    }
    const hasRealVisual = p.media.some((m) => m.urlOrDataUri !== null && m.provenance !== "NEEDING RAY'S MEASUREMENT");
    if (!hasRealVisual) {
      missingForShop.push("No verified photo/render asset uploaded (NEEDING RAY'S MEASUREMENT).");
      missingForGrantJury.push("Work sample photo or verified render missing (NEEDING RAY'S MEASUREMENT).");
    }

    // Grant jury checks
    if (!p.story.narrative || p.story.narrative.trim().length < 20 || p.story.provenance === "NEEDING RAY'S MEASUREMENT") {
      missingForGrantJury.push("Real artist/piece story narrative not yet entered (NEEDING RAY'S MEASUREMENT).");
    }
    if (p.story.yearCompleted === null) {
      missingForGrantJury.push("Completion year is null (NEEDING RAY'S MEASUREMENT).");
    }
    if (
      p.dimensions.lengthIn === null ||
      p.dimensions.widthIn === null ||
      p.dimensions.heightIn === null) {
      missingForGrantJury.push("Full dimensions L x W x H incomplete (NEEDING RAY'S MEASUREMENT).");
    }
    if (p.materials.length === 0 || p.processesUsed.length === 0) {
      missingForGrantJury.push('Materials or fabrication processes missing.');
    }

    return {
      pieceId: p.id, title: p.title, shopCheckoutReady: missingForShop.length === 0, grantJuryReady: missingForGrantJury.length === 0,
      missingForShop,
      missingForGrantJury,
    };
  }

  /**
   * Strict lookup used by directCheckoutShop.ts (2 of 3).
   * Blocks unpriced or unverified physical works from going to payment.
   */
  public requireSellablePiece(id: string): PortfolioPiece {
    const piece = this.getPiece(id);
    if (piece.price.amountCents === null) {
      throw new UnpricedArtworkError(piece.id, piece.title);
    }
    const readiness = this.evaluatePieceReadiness(id);
    if (!readiness.shopCheckoutReady) {
      throw new UnverifiedPortfolioFieldError(piece.id, readiness.missingForShop);
    }
    return piece;
  }

  /**
   * Returns complete catalog audit summary for the Grant Jury Presentation builder (3 of 3).
   */
  public auditAllReadiness(): PieceReadinessReport[] {
    return this.listAll().map((p) => this.evaluatePieceReadiness(p.id));
  }
}

/**
 * Helper for Ray to add or update a real physical ironwork or digital art piece
 * with verified tape-measured dimensions, photo URLs, real build story, and USD cents price.
 */
export function registerVerifiedPortfolioPiece(
  catalog: ArtistGalleryCatalog,
  input: {
    id: string;
    slug: string;
    title: string;
    medium: ArtworkMedium;
    materials: string[];
    processesUsed: string[];
    availability: AvailabilityStatus;
    fulfillment: FulfillmentType;
    editionText: string;
    lengthIn: number;
    widthIn: number;
    heightIn: number;
    weightLbs: number | null;
    priceDollars: number | null;
    flatShippingDollars: number | null;
    taxable?: boolean;
    yearCompleted: number;
    locationOrExhibition?: string | null;
    headline: string;
    storyNarrative: string;
    craftNotes: string[];
    photoUrls: Array<{ url: string; alt: string; caption?: string }>;
    featuredForGrantJury?: boolean;
    tags?: string[];
  }
): void {
  catalog.registerPiece({
    id: input.id, slug: input.slug, title: input.title, artistName: catalog.artistName, medium: input.medium, materials: input.materials, processesUsed: input.processesUsed, availability: input.availability, fulfillment: input.fulfillment, editionText: input.editionText,
    dimensions: {
      lengthIn: input.lengthIn, widthIn: input.widthIn, heightIn: input.heightIn, weightLbs: input.weightLbs, provenance: input.weightLbs !== null ? 'SOURCED' : "NEEDING RAY'S MEASUREMENT",
    },
    price: {
      amountCents: input.priceDollars !== null ? Math.round(input.priceDollars * 100) : null, currency: 'USD', flatShippingCents:
        input.flatShippingDollars !== null ? Math.round(input.flatShippingDollars * 100) : null, taxable: input.taxable ?? true, provenance: input.priceDollars !== null ? 'SOURCED' : "NEEDING RAY'S MEASUREMENT",
    },
    story: {
      headline: input.headline, narrative: input.storyNarrative, craftNotes: input.craftNotes, yearCompleted: input.yearCompleted, locationOrExhibition: input.locationOrExhibition ?? null, provenance: 'SOURCED',
    },
    media: input.photoUrls.map((p, idx) => ({
      id: `${input.id}_photo_${idx + 1}`, kind: 'PHOTO', urlOrDataUri: p.url, altText: p.alt, caption: p.caption, provenance: 'SOURCED',
    })),
    featuredForGrantJury: input.featuredForGrantJury ?? true, tags: input.tags ?? [],
  });
}

/**
 * Seeds the catalog using ONLY verified facts from Ray's active builds.
 * Connects the Weiand 6-71 CAD Manifold + Drawing Room SVG directly to the 4 CAD modules,
 * while keeping unmeasured ironwork slots, stories, and prices explicitly flagged
 * as NEEDING RAY'S MEASUREMENT.
 */
export function createRayPortfolioSeedCatalog(): ArtistGalleryCatalog {
  const catalog = new ArtistGalleryCatalog();

  // 1. Live CAD Showcase Piece (Bridged directly to Modules 1-4)
  const ledger = createWeiand671ManifoldLedger();
  const assembly = buildWeiand671ManifoldAssembly(ledger, { mode: 'CONCEPT_PREVIEW' });
  const drawing = createManifoldConceptDrawing(ledger);
  const drawingSvg = renderDrawingSheetToSvg(drawing);
  const svgDataUri = `data:image/svg+xml;utf8,${encodeURIComponent(drawingSvg)}`;
  const manifoldPart = assembly.parts[0];
  const boreSpanIn = ledger.requireValue('DRV_BORE_SPAN', { mode: 'CONCEPT_PREVIEW' }); // 17.200 in
  const blowerLenIn = ledger.requireValue('SRC_BLOWER_LEN', { mode: 'CONCEPT_PREVIEW' }); // 15.000 in
  const blowerHtIn = ledger.requireValue('SRC_BLOWER_HEIGHT', { mode: 'CONCEPT_PREVIEW' }); // 7.500 in
  const setbackIn = ledger.requireValue('DRV_BLOWER_SETBACK', { mode: 'CONCEPT_PREVIEW' }); // 1.100 in
  catalog.registerPiece({
    id: 'ray-cad-weiand-671-concept', slug: 'weiand-671-sbc-350-concept-manifold', title: 'Supercharged V8 — SBC 350 Weiand 6-71 Manifold Concept & Technical Study', artistName: catalog.artistName, medium: 'DIGITAL_3D_CAD', materials: ['Parametric 3D CAD (Onshape / AeroForge Three.js PBR)', 'Target: A356-T6 Cast / 6061-T6 Billet'], processesUsed: ['Parametric Solid Modeling', 'ASME Y14.3 Third-Angle Technical Drafting', 'Section A-A Cross-Hatching', 'WebGL PBR Showroom Rendering'],
    availability: 'CONCEPT_EXHIBITION_ONLY', fulfillment: 'DIGITAL_DOWNLOAD_OR_PRINT', editionText: "Design Concept Exhibition (Print/Edition Pricing NEEDING RAY'S MEASUREMENT)",
    dimensions: {
      lengthIn: boreSpanIn, // Sourced/Derived 17.200 in
      widthIn: manifoldPart.boundsIn.size.x, // Reflects 16.000 in block placeholder -> flagged below!
      heightIn: Number((manifoldPart.boundsIn.size.y + blowerHtIn).toFixed(3)), weightLbs: null, provenance: "NEEDING RAY'S MEASUREMENT", note: `Length ${boreSpanIn.toFixed(3)} in (centered ${blowerLenIn.toFixed(3)} in blower = ${setbackIn.toFixed(3)} in setbacks) is SOURCED/DERIVED; ` + `width relies on 16.000 in block placeholder and manifold height is CONCEPT — NEEDING RAY'S MEASUREMENT.`,
    },
    price: {
      amountCents: null, currency: 'USD', flatShippingCents: null, taxable: false, provenance: "NEEDING RAY'S MEASUREMENT", note: 'Set print or digital licensing price if offered for sale.',
    },
    story: {
      headline: 'Bridging Classical Hot-Rod Iron & Aerospace-Grade Parametric Provenance', narrative: null, // Ray's personal statement / build story goes here
      craftNotes: ['Built strictly to sourced engine interfaces (4.000 in bore, 4.400 in spacing, 9.025 in deck @ 90° V, 0.039 in gasket, 0.015 in deck clearance).', 'Runner bores and 12 x 3/8-16 bolt coordinates intentionally omitted until physical Performer 60909 head inspection closes.'],
      yearCompleted: 2026, locationOrExhibition: 'AeroForge 3D CAD Studio & Onshape Showroom', provenance: "NEEDING RAY'S MEASUREMENT",
    },
    media: [
      { id: 'weiand_671_drawing_svg', kind: 'TECHNICAL_DRAWING_SVG', urlOrDataUri: svgDataUri, altText: 'Third-angle orthographic technical drawing with Section A-A of Weiand 6-71 concept manifold', caption: 'Live ASME Y14.3 Drawing Room export (Concept Only — amber dashed unverified specs)', provenance: 'CONCEPT' },
    ],
    cadShowcase: {
      ledger,
      assembly, drawingBlueprintSvg: drawingSvg, recommendedCameraPreset: 'HERO_3_4',
    },
    featuredForGrantJury: true, tags: ['SBC 350', 'Weiand 6-71', 'Parametric CAD', 'AeroForge', 'Engineering Art'],
  });

  // 2. Ironwork Gate Slot (Zero fake dimensions/prices — ready for Ray's real gate specs)
  catalog.registerPiece({
    id: 'ray-ironwork-gate-slot-01', slug: 'custom-ironwork-gate-slot-01', title: "Custom Architectural Ironwork Gate [NEEDING RAY'S MEASUREMENT — Piece Title & Specs]", artistName: catalog.artistName, medium: 'IRONWORK_GATE', materials: ["Mild Steel / Aluminum [NEEDING RAY'S MEASUREMENT]", "Optional Wood Inlay [NEEDING RAY'S MEASUREMENT]"], processesUsed: ['Layout & Print Reading', 'CNC Plasma Cutting', 'MIG / TIG Welding', 'Surface Prep & Finishing'], availability: "NEEDING RAY'S MEASUREMENT", fulfillment: 'FREIGHT_CRATED_PHYSICAL', editionText: 'One-of-a-Kind Commission / Original Fabrication',
    dimensions: {
      lengthIn: null, widthIn: null, heightIn: null, weightLbs: null, provenance: "NEEDING RAY'S MEASUREMENT", note: 'Measure finished height, span width, depth, and weight before listing or shipping.',
    },
    price: {
      amountCents: null, currency: 'USD', flatShippingCents: null, taxable: true, provenance: "NEEDING RAY'S MEASUREMENT",
    },
    story: {
      headline: "Architectural Metalwork — Story Pending Ray's Words", narrative: null, craftNotes: ["Custom steel/aluminum fabrication from Ray's Ironworks."], yearCompleted: null, locationOrExhibition: null, provenance: "NEEDING RAY'S MEASUREMENT",
    },
    media: [
      { id: 'gate_slot_01_photo', kind: 'PHOTO', urlOrDataUri: null, altText: "Gate photo pending upload (NEEDING RAY'S MEASUREMENT)", provenance: "NEEDING RAY'S MEASUREMENT" },
    ],
    featuredForGrantJury: true, tags: ['Ironwork', 'Gates', 'Welding', 'CNC Plasma'],
  });

  // 3. Ironwork Sculpture Slot (Zero fake dimensions/prices — ready for Ray's real sculpture specs)
  catalog.registerPiece({
    id: 'ray-ironwork-sculpture-slot-01', slug: 'custom-metal-sculpture-slot-01', title: "Custom Welded Steel / Aluminum Sculpture [NEEDING RAY'S MEASUREMENT — Piece Title & Specs]", artistName: catalog.artistName, medium: 'IRONWORK_SCULPTURE', materials: ["Forged / Fabricated Steel & Aluminum [NEEDING RAY'S MEASUREMENT]"], processesUsed: ['TIG / MIG / Stick Welding', 'CNC Plasma / Waterjet Cutting', 'Patina / Powder Finish'], availability: "NEEDING RAY'S MEASUREMENT", fulfillment: 'PARCEL_PHYSICAL', editionText: 'Original Sculpture',
    dimensions: {
      lengthIn: null, widthIn: null, heightIn: null, weightLbs: null, provenance: "NEEDING RAY'S MEASUREMENT",
    },
    price: {
      amountCents: null, currency: 'USD', flatShippingCents: null, taxable: true, provenance: "NEEDING RAY'S MEASUREMENT",
    },
    story: {
      headline: "Metal Sculpture — Story Pending Ray's Words", narrative: null, craftNotes: ['Hand-fabricated ironwork sculpture.'], yearCompleted: null, locationOrExhibition: null, provenance: "NEEDING RAY'S MEASUREMENT",
    },
    media: [
      { id: 'sculpture_slot_01_photo', kind: 'PHOTO', urlOrDataUri: null, altText: "Sculpture photo pending upload (NEEDING RAY'S MEASUREMENT)", provenance: "NEEDING RAY'S MEASUREMENT" },
    ],
    featuredForGrantJury: true, tags: ['Sculpture', 'Ironwork', 'Steel', 'Aluminum'],
  });

  // 4. Digital Art / AeroForge Studio Piece Slot
  catalog.registerPiece({
    id: 'ray-digital-art-aeroforge-slot-01', slug: 'aeroforge-digital-engineering-art-slot-01', title: "AeroForge 3D CAD & Digital Engineering Art [NEEDING RAY'S MEASUREMENT — Piece Title & Specs]", artistName: catalog.artistName, medium: 'SHOWROOM_RENDER_PRINT', materials: ['Digital 3D WebGL / PBR Render', "Archival Print Medium [NEEDING RAY'S MEASUREMENT]"], processesUsed: ['Custom TypeScript 3D CAD Engine', 'Three.js PBR Lighting', 'Technical Blueprint Composition'], availability: "NEEDING RAY'S MEASUREMENT", fulfillment: 'DIGITAL_DOWNLOAD_OR_PRINT', editionText: "Edition Size NEEDING RAY'S MEASUREMENT",
    dimensions: {
      lengthIn: null, widthIn: null, heightIn: null, weightLbs: null, provenance: "NEEDING RAY'S MEASUREMENT",
    },
    price: {
      amountCents: null, currency: 'USD', flatShippingCents: null, taxable: true, provenance: "NEEDING RAY'S MEASUREMENT",
    },
    story: {
      headline: "Software-as-Craft & Engineering Art — Story Pending Ray's Words", narrative: null, craftNotes: ['Custom-engineered CAD/CAM studio combining traditional metal trades with WebGL software.'], yearCompleted: 2026, locationOrExhibition: 'AeroForge Engineering Studio', provenance: "NEEDING RAY'S MEASUREMENT",
    },
    media: [
      { id: 'digital_art_slot_01_render', kind: 'CAD_SHOWROOM_SNAPSHOT', urlOrDataUri: null, altText: "Showroom render capture pending export (NEEDING RAY'S MEASUREMENT)", provenance: "NEEDING RAY'S MEASUREMENT" },
    ],
    featuredForGrantJury: true, tags: ['Digital Art', 'AeroForge', 'WebGL', 'Engineering Craft'],
  });

  return catalog;
}
