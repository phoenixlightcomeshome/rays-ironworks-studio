/**
 * src/portfolio/portfolioCatalogBridge.ts
 *
 * Single source of truth connecting artistGalleryCatalog.ts (Ray's 4 catalog
 * slots & honest provenance) with Ray's 23 real work photos in public/images/.
 *
 * ZERO-INVENTION RULE:
 * - Never invents dimensions, weights, prices, completion stories, or titles.
 * - Photo labels come strictly from the real piece shown in each photograph.
 * - Unpriced / unmeasured pieces remain flagged NEEDING RAY'S MEASUREMENT and
 *   cannot proceed to checkout (checked via catalog.evaluatePieceReadiness).
 */
import {
  ArtistGalleryCatalog,
  ArtworkMediaAsset,
  PieceReadinessReport,
  PortfolioPiece,
  createRayPortfolioSeedCatalog,
  formatUsdCents,
} from './artistGalleryCatalog';
import { resolveAssetPath } from '../components/ResilientImage';

export interface PortfolioPhotoEntry {
  id: string;
  catalogPieceId: string;
  catalogPieceTitle: string;
  pieceName: string;
  fileName: string;
  url: string;
  alt: string;
  kind: ArtworkMediaAsset['kind'];
  provenanceNote: string;
  isPortalBackground?: boolean;
  isOptionalDiagram?: boolean;
}

interface RealWorkPhotoSpec {
  id: string;
  catalogPieceId: string;
  fileName: string;
  publicSubdir?: 'portal';
  pieceName: string;
  alt: string;
  kind?: ArtworkMediaAsset['kind'];
  isPortalBackground?: boolean;
  isOptionalDiagram?: boolean;
  provenanceNote?: string;
}

/**
 * All real work photos from public/images/ plus the 12 recommended 3D Live Portal
 * backgrounds and 2 optional design diagrams in public/images/portal/.
 * Every label comes strictly from the real piece shown in the file.
 */
const REAL_PUBLIC_IMAGES: RealWorkPhotoSpec[] = [
  // Wingfield Park Amphitheater Gates & Architectural Ironwork / Railings -> Gate slot
  {
    id: 'photo-wingfield-gates-installed',
    catalogPieceId: 'ray-ironwork-gate-slot-01',
    fileName: 'wingfield-gates-installed.jpg',
    pieceName: 'Wingfield Park Amphitheater Gates — installed',
    alt: 'Wingfield Park Amphitheater Gates, installed outdoors',
  },
  {
    id: 'photo-wingfield-gates-fabrication',
    catalogPieceId: 'ray-ironwork-gate-slot-01',
    fileName: 'wingfield-gates-fabrication.jpg',
    pieceName: 'Wingfield Park Amphitheater Gates — in-shop fabrication',
    alt: 'Wingfield Park Amphitheater Gates in the shop during fabrication',
  },
  {
    id: 'photo-beverly-hills-railing',
    catalogPieceId: 'ray-ironwork-gate-slot-01',
    fileName: 'beverly-hills-railing.jpg',
    pieceName: 'Beverly Hills House railing — full-length shot',
    alt: 'Beverly Hills House black steel slat railings, full-length shot',
  },
  {
    id: 'photo-beverly-hills-railing-angle2',
    catalogPieceId: 'ray-ironwork-gate-slot-01',
    fileName: 'beverly-hills-railing-angle2-cropped.jpg',
    pieceName: 'Beverly Hills House railing — deck angle',
    alt: 'Beverly Hills House black steel slat railing deck angle along the wood deck',
  },
  {
    id: 'photo-beverly-hills-wip-polishing',
    catalogPieceId: 'ray-ironwork-gate-slot-01',
    fileName: 'beverly-hills-wip-polishing-rail.jpg',
    pieceName: 'Beverly Hills House railing — work in progress: polishing top rail',
    alt: 'Polishing the black steel top rail of the Beverly Hills House railing',
  },
  {
    id: 'photo-beverly-hills-wip-deck-run',
    catalogPieceId: 'ray-ironwork-gate-slot-01',
    fileName: 'beverly-hills-wip-deck-run.jpg',
    pieceName: 'Beverly Hills House railing — work in progress: deck run',
    alt: 'Beverly Hills House railing run along the wood deck with posts set',
  },
  {
    id: 'photo-beverly-hills-wip-corner',
    catalogPieceId: 'ray-ironwork-gate-slot-01',
    fileName: 'beverly-hills-wip-corner-joint.jpg',
    pieceName: 'Beverly Hills House railing — work in progress: mitered corner joint',
    alt: 'Mitered corner joint of the Beverly Hills House railing top rail, clamped during fitting',
  },
  {
    id: 'photo-beverly-hills-wip-ray',
    catalogPieceId: 'ray-ironwork-gate-slot-01',
    fileName: 'beverly-hills-wip-ray-on-site.jpg',
    pieceName: 'Beverly Hills House railing — work in progress: Ray on site',
    alt: 'Ray on site at the Beverly Hills House railing',
  },
  {
    id: 'photo-venice-storefront',
    catalogPieceId: 'ray-ironwork-gate-slot-01',
    fileName: 'venice-storefront.jpg',
    pieceName: 'Wabi on Rose storefront, Venice',
    alt: 'Wabi on Rose storefront outdoor steel framework, Venice',
  },
  {
    id: 'photo-skyline-patio',
    catalogPieceId: 'ray-ironwork-gate-slot-01',
    fileName: 'skyline-patio.jpg',
    pieceName: 'Skyline Patio, Reno',
    alt: 'Skyline Patio — architectural ironwork, Reno',
  },
  {
    id: 'photo-sunburst-fence',
    catalogPieceId: 'ray-ironwork-gate-slot-01',
    fileName: 'sunburst-fence.jpg',
    pieceName: 'Wells Fence',
    alt: 'Wells Fence — artistic fence',
  },
  {
    id: 'photo-boat-tower',
    catalogPieceId: 'ray-ironwork-gate-slot-01',
    fileName: 'boat-tower.jpg',
    pieceName: 'Aluminum Boat Racks',
    alt: 'TIG-welded aluminum boat racks',
  },

  // Sculpture & Monument pieces -> Sculpture slot
  {
    id: 'photo-found-faith',
    catalogPieceId: 'ray-ironwork-sculpture-slot-01',
    fileName: 'found-faith.jpg',
    pieceName: 'Found Faith',
    alt: 'Found Faith — life-size aluminum figure holding a cross',
  },
  {
    id: 'photo-ghosts-of-malibu',
    catalogPieceId: 'ray-ironwork-sculpture-slot-01',
    fileName: 'ghosts-of-malibu.jpg',
    pieceName: 'Ghosts of Malibu',
    alt: 'Ghosts of Malibu — cast aluminum sculpture',
  },
  {
    id: 'photo-wing',
    catalogPieceId: 'ray-ironwork-sculpture-slot-01',
    fileName: 'wing.jpg',
    pieceName: 'Wing',
    alt: 'Wing — cast aluminum sculpture on wood',
  },
  {
    id: 'photo-reach',
    catalogPieceId: 'ray-ironwork-sculpture-slot-01',
    fileName: 'reach.jpg',
    pieceName: 'Reach',
    alt: 'Reach — branching cast aluminum sculpture',
  },
  {
    id: 'photo-sentinel',
    catalogPieceId: 'ray-ironwork-sculpture-slot-01',
    fileName: 'sentinel.jpg',
    pieceName: 'Sentinel',
    alt: 'Sentinel — standing cast aluminum figure',
  },
  {
    id: 'photo-monument-of-legacy',
    catalogPieceId: 'ray-ironwork-sculpture-slot-01',
    fileName: 'monument-of-legacy.jpg',
    pieceName: 'Monument of Legacy',
    alt: 'Monument of Legacy — downtown Reno monument sign',
  },
  {
    id: 'photo-monument-evolve',
    catalogPieceId: 'ray-ironwork-sculpture-slot-01',
    fileName: 'monument-evolve.jpg',
    pieceName: 'Monument of Legacy — Evolve side',
    alt: 'Monument of Legacy — Evolve side back view, downtown Reno',
  },
  {
    id: 'photo-conflux-installation',
    catalogPieceId: 'ray-ironwork-sculpture-slot-01',
    fileName: 'conflux-installation.jpg',
    pieceName: 'Conflux installation',
    alt: 'Conflux installation — fabricated architectural sculpture',
  },
  {
    id: 'photo-metal-grass-day',
    catalogPieceId: 'ray-ironwork-sculpture-slot-01',
    fileName: 'metal-grass-day.jpg',
    pieceName: 'Metal Grass',
    alt: 'Metal Grass — forged botanical sculpture by day',
  },

  // Shop / Studio Heritage -> AeroForge 3D CAD & Digital Engineering Art slot
  {
    id: 'photo-on-the-job',
    catalogPieceId: 'ray-digital-art-aeroforge-slot-01',
    fileName: 'on-the-job.jpg',
    pieceName: "Ray on the job — Ray's Ironworks",
    alt: "Ray Mroczkowski welding on the job",
  },
  {
    id: 'photo-childhood-welding-shop',
    catalogPieceId: 'ray-digital-art-aeroforge-slot-01',
    fileName: 'childhood-welding-shop.jpg',
    pieceName: "Childhood welding shop — Ski's Welding",
    alt: "Ray as a boy in the welding shop at Ski's Welding",
  },

  // 12 Recommended Portal Backgrounds from "Ray's Artist Portfolio · 2026"
  {
    id: 'portal-p-058',
    catalogPieceId: 'ray-ironwork-sculpture-slot-01',
    fileName: 'p-058.jpg',
    publicSubdir: 'portal',
    pieceName: "Ray's work — Burning Man tower, wide desert shot",
    alt: "Ray's work — Burning Man tower, wide desert shot (p-058.jpg)",
    isPortalBackground: true,
    isOptionalDiagram: false,
  },
  {
    id: 'portal-p-060',
    catalogPieceId: 'ray-ironwork-sculpture-slot-01',
    fileName: 'p-060.jpg',
    publicSubdir: 'portal',
    pieceName: "Ray's work — Ray at the Burning Man tower",
    alt: "Ray's work — Ray at the Burning Man tower (p-060.jpg)",
    isPortalBackground: true,
    isOptionalDiagram: false,
  },
  {
    id: 'portal-p-001',
    catalogPieceId: 'ray-ironwork-sculpture-slot-01',
    fileName: 'p-001.jpg',
    publicSubdir: 'portal',
    pieceName: "Ray's work — colorful mosaic walls, Reno",
    alt: "Ray's work — colorful mosaic walls, Reno (p-001.jpg)",
    isPortalBackground: true,
    isOptionalDiagram: false,
  },
  {
    id: 'portal-p-004',
    catalogPieceId: 'ray-ironwork-gate-slot-01',
    fileName: 'p-004.jpg',
    publicSubdir: 'portal',
    pieceName: "Ray's work — modern gate and canopy",
    alt: "Ray's work — modern gate and canopy (p-004.jpg)",
    isPortalBackground: true,
    isOptionalDiagram: false,
  },
  {
    id: 'portal-p-069',
    catalogPieceId: 'ray-ironwork-sculpture-slot-01',
    fileName: 'p-069.jpg',
    publicSubdir: 'portal',
    pieceName: "Ray's work — abstract aluminum sculpture outdoors",
    alt: "Ray's work — abstract aluminum sculpture outdoors (p-069.jpg)",
    isPortalBackground: true,
    isOptionalDiagram: false,
  },
  {
    id: 'portal-p-023',
    catalogPieceId: 'ray-ironwork-gate-slot-01',
    fileName: 'p-023.jpg',
    publicSubdir: 'portal',
    pieceName: "Ray's work — residential fence at sunset",
    alt: "Ray's work — residential fence at sunset (p-023.jpg)",
    isPortalBackground: true,
    isOptionalDiagram: false,
  },
  {
    id: 'portal-p-008',
    catalogPieceId: 'ray-ironwork-gate-slot-01',
    fileName: 'p-008.jpg',
    publicSubdir: 'portal',
    pieceName: "Ray's work — interior balcony railing",
    alt: "Ray's work — interior balcony railing (p-008.jpg)",
    isPortalBackground: true,
    isOptionalDiagram: false,
  },
  {
    id: 'portal-p-018',
    catalogPieceId: 'ray-ironwork-gate-slot-01',
    fileName: 'p-018.jpg',
    publicSubdir: 'portal',
    pieceName: "Ray's work — storefront railing",
    alt: "Ray's work — storefront railing (p-018.jpg)",
    isPortalBackground: true,
    isOptionalDiagram: false,
  },
  {
    id: 'portal-p-068',
    catalogPieceId: 'ray-ironwork-sculpture-slot-01',
    fileName: 'p-068.jpg',
    publicSubdir: 'portal',
    pieceName: "Ray's work — small aluminum sculpture in hand",
    alt: "Ray's work — small aluminum sculpture in hand (p-068.jpg)",
    isPortalBackground: true,
    isOptionalDiagram: false,
  },
  {
    id: 'portal-p-057',
    catalogPieceId: 'ray-ironwork-sculpture-slot-01',
    fileName: 'p-057.jpg',
    publicSubdir: 'portal',
    pieceName: "Ray's work — Burning Man tower from the deck",
    alt: "Ray's work — Burning Man tower from the deck (p-057.jpg)",
    isPortalBackground: true,
    isOptionalDiagram: false,
  },
  {
    id: 'portal-p-013',
    catalogPieceId: 'ray-ironwork-gate-slot-01',
    fileName: 'p-013.jpg',
    publicSubdir: 'portal',
    pieceName: "Ray's work — deck railing, warm light",
    alt: "Ray's work — deck railing, warm light (p-013.jpg)",
    isPortalBackground: true,
    isOptionalDiagram: false,
  },
  {
    id: 'portal-p-030',
    catalogPieceId: 'ray-ironwork-sculpture-slot-01',
    fileName: 'p-030.jpg',
    publicSubdir: 'portal',
    pieceName: "Ray's work — hillside sculpture",
    alt: "Ray's work — hillside sculpture (p-030.jpg)",
    isPortalBackground: true,
    isOptionalDiagram: false,
  },

  // 2 Optional Tech Renders (Design diagrams, not photos)
  {
    id: 'portal-diagram-p-063',
    catalogPieceId: 'ray-digital-art-aeroforge-slot-01',
    fileName: 'p-063.jpg',
    publicSubdir: 'portal',
    pieceName: 'Modular Design diagram',
    alt: 'Modular Design diagram — design diagram, not a photo (p-063.jpg)',
    kind: 'TECHNICAL_DRAWING_SVG',
    isPortalBackground: true,
    isOptionalDiagram: true,
    provenanceNote: "Design diagram (not a photo) · Optional portal pick",
  },
  {
    id: 'portal-diagram-p-064',
    catalogPieceId: 'ray-digital-art-aeroforge-slot-01',
    fileName: 'p-064.jpg',
    publicSubdir: 'portal',
    pieceName: 'purple technical render',
    alt: 'Purple technical render — design diagram, not a photo (p-064.jpg)',
    kind: 'TECHNICAL_DRAWING_SVG',
    isPortalBackground: true,
    isOptionalDiagram: true,
    provenanceNote: "Design diagram (not a photo) · Optional portal pick",
  },
];

let cachedPortfolioState: {
  catalog: ArtistGalleryCatalog;
  pieces: PortfolioPiece[];
  readiness: Record<string, PieceReadinessReport>;
  photos: PortfolioPhotoEntry[];
  portalBackgrounds: PortfolioPhotoEntry[];
  portalOptionalDiagrams: PortfolioPhotoEntry[];
} | null = null;

export function getRayPortfolioCatalogData() {
  if (cachedPortfolioState) return cachedPortfolioState;

  const catalog = createRayPortfolioSeedCatalog();
  const basePieces = catalog.listAll();
  const photos: PortfolioPhotoEntry[] = [];
  const portalBackgrounds: PortfolioPhotoEntry[] = [];
  const portalOptionalDiagrams: PortfolioPhotoEntry[] = [];
  const readiness: Record<string, PieceReadinessReport> = {};

  const pieces = basePieces.map((piece) => {
    readiness[piece.id] = catalog.evaluatePieceReadiness(piece.id);

    // Keep honest catalog visual on the Weiand 6-71 CAD showcase piece
    for (const m of piece.media) {
      if (m.urlOrDataUri) {
        photos.push({
          id: `${piece.id}-${m.id}`,
          catalogPieceId: piece.id,
          catalogPieceTitle: piece.title,
          pieceName: piece.title,
          fileName: `${piece.slug}.svg`,
          url: m.urlOrDataUri,
          alt: m.altText,
          kind: m.kind,
          provenanceNote: m.caption || `${m.provenance} visual`,
        });
      }
    }

    // Attach matching real photos from public/images/ & public/images/portal/ while preserving honest NEEDING RAY'S MEASUREMENT piece status
    const matchingReal = REAL_PUBLIC_IMAGES.filter(
      (img) => img.catalogPieceId === piece.id,
    );
    const attachedAssets: ArtworkMediaAsset[] = matchingReal.map((img) => {
      const subPath = img.publicSubdir
        ? `/images/${img.publicSubdir}/${img.fileName}`
        : `/images/${img.fileName}`;
      const resolvedUrl = resolveAssetPath(subPath);
      const entryKind: ArtworkMediaAsset['kind'] = img.kind ?? 'PHOTO';
      const entry: PortfolioPhotoEntry = {
        id: img.id,
        catalogPieceId: piece.id,
        catalogPieceTitle: piece.title,
        pieceName: img.pieceName,
        fileName: img.fileName,
        url: resolvedUrl,
        alt: img.alt,
        kind: entryKind,
        provenanceNote:
          img.provenanceNote ??
          "Real work photo (dimensions/price NEEDING RAY'S MEASUREMENT)",
        isPortalBackground: img.isPortalBackground,
        isOptionalDiagram: img.isOptionalDiagram,
      };
      photos.push(entry);
      if (img.isPortalBackground && !img.isOptionalDiagram) {
        portalBackgrounds.push(entry);
      } else if (img.isPortalBackground && img.isOptionalDiagram) {
        portalOptionalDiagrams.push(entry);
      }
      return {
        id: img.id,
        kind: entryKind,
        urlOrDataUri: resolvedUrl,
        altText: img.alt,
        caption: img.pieceName,
        provenance: "NEEDING RAY'S MEASUREMENT",
      };
    });

    const combinedMedia = [
      ...piece.media.filter((m) => m.urlOrDataUri !== null),
      ...attachedAssets,
      ...piece.media.filter((m) => m.urlOrDataUri === null),
    ];

    return {
      ...piece,
      media: combinedMedia,
    };
  });

  // Preserve exact showcase ordering for the 12 recommended backgrounds & 2 diagrams
  const portalOrder = new Map(
    REAL_PUBLIC_IMAGES.filter((img) => img.isPortalBackground).map((img, i) => [
      img.id,
      i,
    ]),
  );
  portalBackgrounds.sort(
    (a, b) => (portalOrder.get(a.id) ?? 999) - (portalOrder.get(b.id) ?? 999),
  );
  portalOptionalDiagrams.sort(
    (a, b) => (portalOrder.get(a.id) ?? 999) - (portalOrder.get(b.id) ?? 999),
  );

  cachedPortfolioState = {
    catalog,
    pieces,
    readiness,
    photos,
    portalBackgrounds,
    portalOptionalDiagrams,
  };
  return cachedPortfolioState;
}

export { formatUsdCents };

/**
 * Loads a portfolio photo (or SVG dataUri) into an offscreen HTMLImageElement
 * and converts it into a clean PNG data URL so pixel reading (3D relief,
 * plasma cutout thresholding, and 4-point homography deskew) always has a
 * CORS-safe same-origin bitmap without browser canvas tainting.
 */
export async function loadPortfolioEntryAsDataUrl(
  entry: PortfolioPhotoEntry,
): Promise<{ dataUrl: string; width: number; height: number; fileName: string }> {
  const res = await fetch(entry.url);
  if (!res.ok) {
    throw new Error(`Could not load portfolio photo "${entry.fileName}".`);
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image failed to decode.'));
      el.src = objectUrl;
    });
    const natW = Math.max(1, img.naturalWidth || img.width || 1200);
    const natH = Math.max(1, img.naturalHeight || img.height || 800);
    const canvas = document.createElement('canvas');
    canvas.width = natW;
    canvas.height = natH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not prepare canvas for portfolio image.');
    }
    ctx.drawImage(img, 0, 0, natW, natH);
    const dataUrl = canvas.toDataURL('image/png');
    return {
      dataUrl,
      width: natW,
      height: natH,
      fileName: entry.fileName,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
