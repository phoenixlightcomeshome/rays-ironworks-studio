import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  ChevronDown,
  Download,
  FileText,
  Image as ImageIcon,
  Plus,
} from 'lucide-react';
import {
  ConfiguratorState,
  DECOR_ITEMS,
  FINISHES,
  MATERIALS,
  PICKET_FORM_STYLES,
  PICKET_SIZES,
  PIECES,
  getPicketLayoutStats,
} from '../types/configurator';
import { computeEngineeringMetrics } from './SubmittalDrawingSheet';
import { generateCanvasPdfBlob } from '../utils/cutShare';
import { IsometricDrawingModal } from './IsometricDrawingModal';
import { ShopMeasurementTools } from './ShopMeasurementTools';

export type DescriptionSectionMenuId =
  | 'description'
  | 'dimensions'
  | 'tolerances'
  | 'revisions'
  | 'notes';

export type DimensionTrustLevel = 'MEASURED' | 'FROM PHOTO' | 'ASSUMED';

export interface RevisionHistoryEntry {
  rev: string;
  date: string;
  author: string;
  note: string;
}

interface DrawingDescriptionSheetProps {
  config: ConfiguratorState;
  jobName: string;
  drawingNo: string;
  revision: string;
  onJobNameChange: (val: string) => void;
  onDrawingNoChange: (val: string) => void;
  onRevisionChange: (val: string) => void;
  initialDimensionTrust?: DimensionTrustLevel;
  onStatusMessage?: (text: string, kind: '' | 'ok' | 'warn') => void;
}

const TRUST_STYLES: Record<
  DimensionTrustLevel,
  { badge: string; text: string; shortLabel: string }
> = {
  MEASURED: {
    badge: 'bg-[#dcfce7] text-[#166534] border-[#16a34a]',
    text: '#15803d',
    shortLabel: 'MEASURED',
  },
  'FROM PHOTO': {
    badge: 'bg-[#e0f2fe] text-[#075985] border-[#0284c7]',
    text: '#0369a1',
    shortLabel: 'FROM PHOTO',
  },
  ASSUMED: {
    badge: 'bg-[#fef3c7] text-[#92400e] border-[#d97706]',
    text: '#b45309',
    shortLabel: 'ASSUMED',
  },
};

function fmtInMm(inches: number): string {
  return `${inches.toFixed(2)}" (${(inches * 25.4).toFixed(0)} mm)`;
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function DrawingDescriptionSheet({
  config,
  jobName,
  drawingNo,
  revision,
  onJobNameChange,
  onDrawingNoChange,
  onRevisionChange,
  initialDimensionTrust = 'ASSUMED',
  onStatusMessage,
}: DrawingDescriptionSheetProps) {
  const m = useMemo(() => computeEngineeringMetrics(config), [config]);
  const picketStats = useMemo(() => getPicketLayoutStats(config), [config]);

  const [openMenu, setOpenMenu] = useState<DescriptionSectionMenuId | null>(null);
  const [activeSection, setActiveSection] =
    useState<DescriptionSectionMenuId>('description');
  const [activeSubFocus, setActiveSubFocus] = useState<string>('overview');

  // Trust level per dimension group — defaults strictly to ASSUMED (or FROM PHOTO if applied from Photo Deskew).
  const [dimTrust, setDimTrust] = useState<{
    width: DimensionTrustLevel;
    height: DimensionTrustLevel;
    depth: DimensionTrustLevel;
    clearance: DimensionTrustLevel;
  }>({
    width: initialDimensionTrust,
    height: initialDimensionTrust,
    depth: 'ASSUMED',
    clearance: 'ASSUMED',
  });

  useEffect(() => {
    if (initialDimensionTrust === 'FROM PHOTO') {
      setDimTrust((prev) => ({
        ...prev,
        width: prev.width === 'MEASURED' ? 'MEASURED' : 'FROM PHOTO',
        height: prev.height === 'MEASURED' ? 'MEASURED' : 'FROM PHOTO',
      }));
    }
  }, [initialDimensionTrust]);

  // Revision history always starts at Rev A
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [revisionHistory, setRevisionHistory] = useState<RevisionHistoryEntry[]>(
    () => [
      {
        rev: revision?.trim() || 'Rev A',
        date: new Date().toISOString().slice(0, 10),
        author: 'Raymond Mroczkowski',
        note: 'Initial Drawing Description generated from live studio configuration',
      },
    ],
  );
  const [newRevNote, setNewRevNote] = useState('');
  const [shopNotes, setShopNotes] = useState(
    'Verify all field opening, masonry plumb, and grade slope measurements on site before cutting stock. Continuous weld perimeter seams; grind smooth on exposed faces.',
  );
  const [showIsoModal, setShowIsoModal] = useState(false);

  const menuBarRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openMenu) return;
    const onPointerDown = (ev: MouseEvent) => {
      if (menuBarRef.current && !menuBarRef.current.contains(ev.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setOpenMenu(null);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [openMenu]);

  const allMeasured =
    config.hasPiece &&
    dimTrust.width === 'MEASURED' &&
    dimTrust.height === 'MEASURED' &&
    dimTrust.depth === 'MEASURED' &&
    dimTrust.clearance === 'MEASURED';

  const activeDecorLabels = useMemo(() => {
    const names: string[] = [];
    for (const item of DECOR_ITEMS) {
      if (config.decor[item.key]) {
        names.push(item.label);
      }
    }
    return names;
  }, [config.decor]);

  const hardwareSummary = useMemo(() => {
    if (config.piece === 'gate') {
      const hingeSpec =
        m.perLeafWtLbs > 180
          ? 'Heavy-Duty Weld-On Barrel Hinges (2/leaf)'
          : 'Standard Weld-On Barrel Hinges (2/leaf)';
      const latchSpec =
        config.leaves === 'double'
          ? 'Double-Leaf Cane Bolt & Gravity Latch'
          : 'Gravity Gate Latch (Standard)';
      const postSpec = '4"×4"×11ga Sq. Tube Support Posts';
      return `${hingeSpec}; ${latchSpec}; ${postSpec}`;
    }
    if (config.piece === 'railing') {
      return `4"×4"×11ga Newel/Line Posts @ ${Math.round(config.postSpacing * 12)}" O.C.; Base Plates / Anchors`;
    }
    if (config.piece === 'sign-frame') {
      return '4"×4"×11ga Dual Support Columns; Top & Bottom Frame Retainers';
    }
    if (config.piece === 'patio-cover') {
      return '4"×4"×11ga Columns with Overhead Beam & Rafter Ledger';
    }
    return '1/4" Base Plate Mounting Flange (4 Anchor Holes)';
  }, [config.leaves, config.piece, config.postSpacing, m.perLeafWtLbs]);

  const picketSpecText = useMemo(() => {
    if (!picketStats.supportsPickets || picketStats.totalPickets === 0) {
      return 'N/A for selected piece layout';
    }
    const barSizeLabel =
      PICKET_SIZES.find((s) => s.id === config.picketSize)?.label || config.picketSize;
    const barFormLabel =
      PICKET_FORM_STYLES.find((s) => s.id === config.picketStyle)?.label ||
      config.picketStyle;
    return `${picketStats.totalPickets} bars (${barFormLabel}, ${barSizeLabel}) @ ${config.picketSpacing.toFixed(1)}" O.C. -> ${m.picketClearGapIn.toFixed(2)}" clear gap`;
  }, [
    config.picketSize,
    config.picketSpacing,
    config.picketStyle,
    m.picketClearGapIn,
    picketStats.supportsPickets,
    picketStats.totalPickets,
  ]);

  const finishSpecText = useMemo(() => {
    const fin = FINISHES[config.finish]?.label || config.finish;
    const colorNote = config.customColor ? ` · Custom Color ${config.customColor}` : '';
    return `${fin}${colorNote}`;
  }, [config.customColor, config.finish]);

  const autoDescriptionLines = useMemo(() => {
    if (!config.hasPiece) {
      return [
        'NO PIECE CONFIGURED — Select a piece type (Gate, Railing, Sculpture Base, Sign Frame, or Patio Cover) or click "Load sample gate" in the 3D studio.',
        'All numbers shown on this sheet come strictly from the configured 3D piece — zero dimensions are invented or pulled from photos.',
      ];
    }
    const pieceLabel = PIECES[config.piece].label;
    const matLabel = MATERIALS[config.material]?.label || config.material;
    const layoutNote =
      config.piece === 'gate'
        ? config.leaves === 'double'
          ? `Double-Leaf Swing (${m.leafCount} × ${m.leafWIn.toFixed(2)}" leaf width)`
          : `Single-Leaf Swing (${m.leafWIn.toFixed(2)}" leaf width)`
        : `${config.piece} assembly`;

    return [
      `PIECE TYPE: ${pieceLabel} — ${layoutNote}`,
      `OVERALL FINISHED SIZE (CONFIGURED): ${m.widthIn.toFixed(2)}" W [${dimTrust.width}] × ${m.heightIn.toFixed(2)}" H [${dimTrust.height}] × ${m.depthIn.toFixed(2)}" D [${dimTrust.depth}] (Clear ground gap: ${m.groundGapIn.toFixed(2)}" [${dimTrust.clearance}])`,
      `MATERIAL & FRAME STOCK: ${matLabel} · 2"×2"×11ga Sq. Tube frame rails/stiles · 4"×4"×11ga posts`,
      `PICKET / BAR SPACING: ${picketSpecText}`,
      `HARDWARE & ORNAMENTS: ${hardwareSummary}${activeDecorLabels.length > 0 ? ` · Accents: ${activeDecorLabels.join(', ')}` : ''}`,
      `FINISH & COATING: ${finishSpecText}`,
      `SHOP STATUS: ${
        allMeasured
          ? 'All primary dimensions marked MEASURED by user — verify tolerances before fabrication.'
          : 'PRELIMINARY / NOT SHOP-READY — One or more dimensions are ASSUMED or FROM PHOTO and require field verification.'
      }`,
    ];
  }, [
    activeDecorLabels,
    allMeasured,
    config.hasPiece,
    config.leaves,
    config.material,
    config.piece,
    dimTrust,
    finishSpecText,
    hardwareSummary,
    m.depthIn,
    m.groundGapIn,
    m.heightIn,
    m.leafCount,
    m.leafWIn,
    m.widthIn,
    picketSpecText,
  ]);

  const effectiveRev = revision?.trim() || 'Rev A';
  const latestRevLine = useMemo(() => {
    const last = revisionHistory[revisionHistory.length - 1];
    if (!last) {
      return `${effectiveRev} · ${todayIso} · Initial Drawing Description`;
    }
    return `${last.rev} · ${last.date} · ${last.note}`;
  }, [effectiveRev, revisionHistory, todayIso]);

  const handleBumpRevision = () => {
    const match = effectiveRev.match(/([A-Z])$/i);
    const nextChar = match
      ? String.fromCharCode(
          match[1].toUpperCase() === 'Z' ? 65 : match[1].toUpperCase().charCodeAt(0) + 1,
        )
      : 'B';
    const nextRev = `Rev ${nextChar}`;
    const note =
      newRevNote.trim() ||
      `Updated Drawing Description (${PIECES[config.piece].label} ${m.widthIn}"×${m.heightIn}")`;
    onRevisionChange(nextRev);
    setRevisionHistory((prev) => [
      ...prev,
      {
        rev: nextRev,
        date: new Date().toISOString().slice(0, 10),
        author: 'Raymond Mroczkowski',
        note,
      },
    ]);
    setNewRevNote('');
    onStatusMessage?.(`Added ${nextRev} to Drawing Description revision history.`, 'ok');
  };

  // High-resolution raster canvas builder for both Still PNG and PDF export
  const renderExportCanvas = (): HTMLCanvasElement => {
    const canvas = document.createElement('canvas');
    const W = 2000;
    const H = 1380;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d')!;

    // Sheet background & ASME double border
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, W - 48, H - 48);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(36, 36, W - 72, H - 72);

    // Header bar
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(36, 36, W - 72, 74);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText(
      `RAY'S IRONWORKS — DRAWING DESCRIPTION (${PIECES[config.piece].label.toUpperCase()})`,
      58,
      78,
    );
    ctx.fillStyle = allMeasured ? '#86efac' : '#fde68a';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(
      allMeasured
        ? 'DIMENSIONS MARKED MEASURED — VERIFY TOLERANCES'
        : 'PRELIMINARY CONCEPT — NOT SHOP-READY UNTIL MEASURED',
      W - 58,
      80,
    );
    ctx.textAlign = 'left';

    // Front Elevation Panel (top-left)
    const elevBox = { x: 58, y: 132, w: 1120, h: 610 };
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(elevBox.x, elevBox.y, elevBox.w, elevBox.h);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(
      `1. FRONT ELEVATION — ${config.hasPiece ? PIECES[config.piece].label.toUpperCase() : 'NO PIECE CONFIGURED'}`,
      elevBox.x + 18,
      elevBox.y + 34,
    );

    const drawScale = Math.min(820 / Math.max(12, m.widthIn), 360 / Math.max(12, m.heightIn));
    const drawW = m.widthIn * drawScale;
    const drawH = m.heightIn * drawScale;
    const fx = elevBox.x + (elevBox.w - drawW) / 2;
    const gradeY = elevBox.y + 505;
    const fy = gradeY - drawH;

    // Grade line
    ctx.save();
    ctx.setLineDash([12, 6]);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(fx - 70, gradeY);
    ctx.lineTo(fx + drawW + 70, gradeY);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#475569';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('GRADE', fx + drawW + 76, gradeY + 5);

    // Posts
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.2;
    ctx.fillRect(fx - 18, fy, 18, drawH);
    ctx.strokeRect(fx - 18, fy, 18, drawH);
    ctx.fillRect(fx + drawW, fy, 18, drawH);
    ctx.strokeRect(fx + drawW, fy, 18, drawH);

    // Leaves & Pickets
    const leafPx = m.leafWIn * drawScale;
    const groundPx = m.groundGapIn * drawScale;
    const leafDrawH = Math.max(18, drawH - groundPx);
    for (let li = 0; li < m.leafCount; li++) {
      const lx = fx + m.sideGapIn * drawScale + li * (leafPx + m.centerGapIn * drawScale);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3.5;
      ctx.strokeRect(lx, fy, leafPx, leafDrawH);

      if (picketStats.supportsPickets && picketStats.perLeafPickets > 0) {
        const count = Math.min(28, picketStats.perLeafPickets);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1.6;
        for (let pi = 1; pi <= count; pi++) {
          const px = lx + (leafPx * pi) / (count + 1);
          ctx.beginPath();
          ctx.moveTo(px, fy + 8);
          ctx.lineTo(px, fy + leafDrawH - 8);
          ctx.stroke();
        }
      }

      if (li === 0) {
        ctx.save();
        ctx.setLineDash([7, 5]);
        ctx.strokeStyle = '#2563eb';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(lx, fy + leafDrawH);
        ctx.lineTo(lx + leafPx, fy);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Overall width dimension line + trust tag
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(fx, gradeY + 46);
    ctx.lineTo(fx + drawW, gradeY + 46);
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 17px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      `OVERALL WIDTH: ${fmtInMm(m.widthIn)} [${dimTrust.width}]`,
      fx + drawW / 2,
      gradeY + 72,
    );

    // Height dimension line + trust tag
    ctx.beginPath();
    ctx.moveTo(fx - 52, fy);
    ctx.lineTo(fx - 52, gradeY);
    ctx.stroke();
    ctx.save();
    ctx.translate(fx - 64, fy + drawH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(`HEIGHT: ${fmtInMm(m.heightIn)} [${dimTrust.height}]`, 0, 0);
    ctx.restore();
    ctx.textAlign = 'left';

    // Detail Bubbles A, B, C on Front Elevation
    const bubbles: Array<{ tag: string; cx: number; cy: number; tx: number; ty: number }> = [
      { tag: 'A', cx: fx + 46, cy: fy - 28, tx: fx + 6, ty: fy + 6 },
      { tag: 'B', cx: fx - 44, cy: fy + 84, tx: fx - 12, ty: fy + 76 },
      {
        tag: 'C',
        cx: fx + drawW / 2,
        cy: fy + leafDrawH * 0.5,
        tx: fx + drawW / 2,
        ty: fy + leafDrawH * 0.5,
      },
    ];
    bubbles.forEach((b) => {
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(b.cx, b.cy);
      ctx.lineTo(b.tx, b.ty);
      ctx.stroke();
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(b.cx, b.cy, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#92400e';
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(b.tag, b.cx, b.cy + 6);
      ctx.textAlign = 'left';
    });

    // Side Section & Detail Bubbles Panel (top-right)
    const sideBox = { x: 1200, y: 132, w: 742, h: 610 };
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(sideBox.x, sideBox.y, sideBox.w, sideBox.h);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('2. SIDE / SECTION PROFILE & DETAIL BUBBLES (A / B / C)', sideBox.x + 18, sideBox.y + 34);

    // Side section post + depth schematic
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.fillRect(sideBox.x + 95, sideBox.y + 72, 26, 200);
    ctx.strokeRect(sideBox.x + 95, sideBox.y + 72, 26, 200);
    ctx.strokeRect(sideBox.x + 121, sideBox.y + 82, 16, 150);
    ctx.fillStyle = '#0f172a';
    ctx.font = '15px sans-serif';
    ctx.fillText(`Depth: ${fmtInMm(m.depthIn)} [${dimTrust.depth}]`, sideBox.x + 165, sideBox.y + 108);
    ctx.fillText(
      `Ground Clearance: ${fmtInMm(m.groundGapIn)} [${dimTrust.clearance}]`,
      sideBox.x + 165,
      sideBox.y + 138,
    );
    ctx.fillText('Post Footing Embedment: 24.00" (610 mm) [ASSUMED]', sideBox.x + 165, sideBox.y + 168);
    ctx.fillText('Frame Profile: 2"×2"×11ga Sq. Tube', sideBox.x + 165, sideBox.y + 198);

    // Detail bubbles A, B, C text blocks
    const details = [
      {
        tag: 'DETAIL A',
        title: 'Corner Frame Joint',
        desc: '2"×2" rail-to-stile 45° miter, continuous perimeter weld, ground flush.',
      },
      {
        tag: 'DETAIL B',
        title: 'Hinge & Post Hardware',
        desc: hardwareSummary,
      },
      {
        tag: 'DETAIL C',
        title: 'Picket / Infill & Latch',
        desc: picketSpecText,
      },
    ];
    details.forEach((d, idx) => {
      const dy = sideBox.y + 296 + idx * 96;
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#cbd5e1';
      ctx.fillRect(sideBox.x + 18, dy, sideBox.w - 36, 82);
      ctx.strokeRect(sideBox.x + 18, dy, sideBox.w - 36, 82);
      ctx.fillStyle = '#b45309';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(`${d.tag} — ${d.title}`, sideBox.x + 32, dy + 28);
      ctx.fillStyle = '#1e293b';
      ctx.font = '15px sans-serif';
      ctx.fillText(d.desc.slice(0, 76), sideBox.x + 32, dy + 58);
    });

    // Spec Block (bottom-left)
    const specBox = { x: 58, y: 764, w: 1884, h: 356 };
    ctx.strokeStyle = '#94a3b8';
    ctx.strokeRect(specBox.x, specBox.y, specBox.w, specBox.h);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(
      '3. TECHNICAL DRAWING DESCRIPTION & FABRICATION SPEC (FROM CONFIGURED PIECE ONLY)',
      specBox.x + 18,
      specBox.y + 34,
    );
    ctx.font = '17px monospace';
    autoDescriptionLines.forEach((line, idx) => {
      ctx.fillStyle = '#1e293b';
      ctx.fillText(line.slice(0, 148), specBox.x + 20, specBox.y + 72 + idx * 34);
    });
    ctx.fillStyle = '#475569';
    ctx.font = '15px sans-serif';
    ctx.fillText(`SHOP NOTES: ${shopNotes.slice(0, 150)}`, specBox.x + 20, specBox.y + 326);

    // ASME Title Block (bottom)
    const tbY = 1142;
    const tbH = 180;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.strokeRect(58, tbY, 1884, tbH);
    const cols = [58, 520, 1020, 1480, 1942];
    cols.slice(1, -1).forEach((cx) => {
      ctx.beginPath();
      ctx.moveTo(cx, tbY);
      ctx.lineTo(cx, tbY + tbH);
      ctx.stroke();
    });
    ctx.font = 'bold 14px sans-serif';
    ctx.fillStyle = '#475569';
    ctx.fillText('SHOP / AUTHOR', 76, tbY + 28);
    ctx.fillText('PIECE NAME & JOB', 538, tbY + 28);
    ctx.fillText('DRAWING NO. & REVISION', 1038, tbY + 28);
    ctx.fillText('REVISION HISTORY & STATUS', 1498, tbY + 28);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText("Ray's Ironworks", 76, tbY + 66);
    ctx.fillText(PIECES[config.piece].label, 538, tbY + 66);
    ctx.fillText(`${drawingNo} · ${effectiveRev}`, 1038, tbY + 66);
    ctx.fillText(allMeasured ? 'MEASURED' : 'NOT SHOP-READY', 1498, tbY + 66);

    ctx.font = '15px sans-serif';
    ctx.fillStyle = '#334155';
    ctx.fillText('Raymond Mroczkowski', 76, tbY + 102);
    ctx.fillText(jobName, 538, tbY + 102);
    ctx.fillText(`Scale: Live CAD Projection`, 1038, tbY + 102);
    ctx.fillText(latestRevLine.slice(0, 52), 1498, tbY + 102);
    ctx.fillText(`Date: ${todayIso}`, 1038, tbY + 136);

    return canvas;
  };

  const handleExportStillPng = () => {
    const canvas = renderExportCanvas();
    canvas.toBlob((blob) => {
      if (!blob) return;
      downloadBlob(
        blob,
        `rays-ironworks-${config.piece}-drawing-description.png`,
      );
      onStatusMessage?.(
        `Saved Drawing Description Still PNG (${PIECES[config.piece].label}, ${effectiveRev}).`,
        'ok',
      );
    }, 'image/png');
  };

  const handleExportPdf = () => {
    const canvas = renderExportCanvas();
    const blob = generateCanvasPdfBlob(
      canvas,
      `Ray's Ironworks - Drawing Description (${PIECES[config.piece].label} - ${effectiveRev})`,
    );
    downloadBlob(
      blob,
      `rays-ironworks-${config.piece}-drawing-description.pdf`,
    );
    onStatusMessage?.(
      `Saved Drawing Description PDF (${PIECES[config.piece].label}, ${effectiveRev}).`,
      'ok',
    );
  };

  // Live SVG geometry calculation
  const svgW = 940;
  const svgH = 380;
  const elevScale = Math.min(370 / Math.max(12, m.widthIn), 200 / Math.max(12, m.heightIn));
  const drawW = m.widthIn * elevScale;
  const drawH = m.heightIn * elevScale;
  const fx = 92;
  const gradeY = 278;
  const fy = gradeY - drawH;
  const leafPx = m.leafWIn * elevScale;
  const groundPx = m.groundGapIn * elevScale;
  const leafDrawH = Math.max(14, drawH - groundPx);

  const sideX = 595;
  const sideY = 48;

  const MENU_CONFIG: Array<{
    id: DescriptionSectionMenuId;
    label: string;
    items: Array<{ key: string; label: string; sub: string }>;
  }> = [
    {
      id: 'description',
      label: 'Description',
      items: [
        { key: 'overview', label: 'Fabrication Overview', sub: 'Piece, layout, framing & finish' },
        { key: 'material', label: 'Material & Finish Spec', sub: 'Alloy, bar profile & coating' },
        { key: 'hardware', label: 'Hardware & Ornaments', sub: 'Posts, hinges, latch & accents' },
      ],
    },
    {
      id: 'dimensions',
      label: 'Dimensions',
      items: [
        { key: 'envelope', label: 'Finished Envelope (W × H × D)', sub: 'Inches, mm & clear gaps' },
        { key: 'trust', label: 'Trust Levels (MEASURED / FROM PHOTO / ASSUMED)', sub: 'Mark field-verified readings' },
      ],
    },
    {
      id: 'tolerances',
      label: 'Tolerances',
      items: [
        { key: 'shop-tol', label: 'Shop Cut & Weld Tolerances', sub: 'Linear & diagonal squareness' },
        { key: 'site-gaps', label: 'Clearance & Swing Gaps', sub: 'Hinge, center & ground gap' },
      ],
    },
    {
      id: 'revisions',
      label: 'Revisions',
      items: [
        { key: 'rev-history', label: 'Revision History Table', sub: `Current: ${effectiveRev}` },
        { key: 'rev-add', label: 'Add / Bump Revision', sub: 'Record new revision line' },
      ],
    },
    {
      id: 'notes',
      label: 'Notes',
      items: [
        { key: 'shop-notes', label: 'General Shop & Weld Notes', sub: 'Editable fabrication instructions' },
        { key: 'field-check', label: 'Field Verification List', sub: 'Open measurements before cut' },
      ],
    },
  ];

  return (
    <div className="mt-4 bg-[#f8fafc] text-[#0f172a] rounded-xl border border-[#cbd5e1] shadow-2xl p-4 sm:p-6 space-y-4 print-sheet-only">
      {/* Top Sheet Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-[#0f172a] pb-3">
        <div>
          <p className="font-display uppercase tracking-[0.14em] text-[11px] text-[#b45309] font-bold m-0">
            Ray&apos;s Ironworks · Technical Drawings
          </p>
          <h2 className="font-display uppercase tracking-[0.06em] text-xl sm:text-2xl text-[#0f172a] m-0">
            Drawing Description — {PIECES[config.piece].label}
          </h2>
          <p className="text-xs text-[#475569] m-0 mt-0.5 tabular-nums">
            Drawing No: <strong>{drawingNo}</strong> · Revision:{' '}
            <strong>{effectiveRev}</strong> · Updated live from configured studio piece
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <button
            type="button"
            onClick={() => setShowIsoModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0284c7] hover:bg-[#0369a1] text-white text-xs font-bold cursor-pointer shadow"
          >
            <Box className="w-3.5 h-3.5" aria-hidden="true" />
            Isometric View / Print
          </button>
          <button
            type="button"
            onClick={handleExportStillPng}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#0f172a] bg-white hover:bg-[#e2e8f0] text-[#0f172a] text-xs font-bold cursor-pointer"
          >
            <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
            Still PNG
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#c9883d] hover:bg-[#e8a317] text-[#141210] text-xs font-bold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export PDF
          </button>
        </div>
      </div>

      {/* Honest Trust Status Banner */}
      <div
        className={`rounded-lg border px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2 ${
          allMeasured
            ? 'bg-[#dcfce7] border-[#16a34a] text-[#14532d]'
            : 'bg-[#fef3c7] border-[#d97706] text-[#78350f]'
        }`}
      >
        <div className="flex items-center gap-2 font-semibold">
          {allMeasured ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-[#15803d]" aria-hidden="true" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0 text-[#b45309]" aria-hidden="true" />
          )}
          <span>
            {allMeasured
              ? 'ALL PRIMARY DIMENSIONS MARKED MEASURED — Verify tolerances and shop notes before fabrication.'
              : 'NOT SHOP-READY — One or more dimensions are ASSUMED or FROM PHOTO. No dimension is pulled from a picture; field-measure before cutting steel.'}
          </span>
        </div>
        <span className="font-mono text-[11px] font-bold">
          {allMeasured ? 'MEASURED' : 'PRELIMINARY · NOT SHOP-READY'}
        </span>
      </div>

      {/* Precision Shop Measurement Tools Dock */}
      <ShopMeasurementTools
        sectionTitle="Drawing Description Precision Measuring Tools"
        currentWidthIn={config.width * 12}
        currentHeightIn={config.height * 12}
        currentDepthIn={config.depth * 12}
        currentThicknessIn={0.25}
      />

      {/* Top Section Drop-Down Menus: Description / Dimensions / Tolerances / Revisions / Notes */}
      <div
        ref={menuBarRef}
        className="flex flex-wrap items-center gap-2 rounded-lg border border-[#334155] bg-[#0f172a] p-2 no-print relative"
      >
        <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#e8a317] px-1.5">
          Sheet Sections:
        </span>
        {MENU_CONFIG.map((menu) => {
          const isOpen = openMenu === menu.id;
          const isCurrent = activeSection === menu.id;
          return (
            <div key={menu.id} className="relative">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={isOpen}
                onClick={() => setOpenMenu(isOpen ? null : menu.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-semibold cursor-pointer ${
                  isOpen || isCurrent
                    ? 'bg-[#c9883d] text-[#141210] border-[#e8a317]'
                    : 'bg-[#1e293b] text-[#e2e8f0] border-[#475569] hover:border-[#e8a317]'
                }`}
              >
                {menu.label}
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              </button>

              {isOpen && (
                <div
                  role="menu"
                  className="absolute left-0 top-full mt-1 w-64 rounded-lg border border-[#475569] bg-[#0b1220] shadow-2xl p-1.5 z-50 space-y-0.5"
                >
                  {menu.items.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setActiveSection(menu.id);
                        setActiveSubFocus(item.key);
                        setOpenMenu(null);
                      }}
                      className={`w-full text-left px-2.5 py-2 rounded-md text-xs cursor-pointer transition-colors ${
                        activeSection === menu.id && activeSubFocus === item.key
                          ? 'bg-[#c9883d]/25 text-[#fbbf24] font-semibold'
                          : 'text-[#e2e8f0] hover:bg-[#1e293b]'
                      }`}
                    >
                      <div className="font-semibold">{item.label}</div>
                      <div className="text-[10px] text-[#94a3b8]">{item.sub}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Active Section Panel opened from the top drop-down menus */}
      <div className="rounded-lg border border-[#94a3b8] bg-white p-3.5 space-y-2.5 text-xs">
        {activeSection === 'description' && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e2e8f0] pb-1.5">
              <strong className="uppercase tracking-[0.06em] text-[#0f172a]">
                Section Panel: Description —{' '}
                {activeSubFocus === 'material'
                  ? 'Material & Finish Spec'
                  : activeSubFocus === 'hardware'
                    ? 'Hardware & Ornaments'
                    : 'Fabrication Overview'}
              </strong>
              <span className="text-[11px] text-[#475569]">
                Synced live from configured 3D piece
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="rounded border border-[#cbd5e1] bg-[#f8fafc] p-2.5">
                <span className="block text-[10px] uppercase font-bold text-[#64748b]">
                  Piece &amp; Layout
                </span>
                <strong className="text-[#0f172a]">{PIECES[config.piece].label}</strong>
                <p className="m-0 mt-1 text-[#475569]">
                  {config.piece === 'gate'
                    ? config.leaves === 'double'
                      ? `Double leaf (${m.leafWIn.toFixed(2)}" per leaf)`
                      : `Single leaf (${m.leafWIn.toFixed(2)}" leaf)`
                    : `${config.width.toFixed(2)} ft × ${config.height.toFixed(2)} ft`}
                </p>
              </div>
              <div className="rounded border border-[#cbd5e1] bg-[#f8fafc] p-2.5">
                <span className="block text-[10px] uppercase font-bold text-[#64748b]">
                  Material &amp; Coating
                </span>
                <strong className="text-[#0f172a]">
                  {MATERIALS[config.material]?.label || config.material}
                </strong>
                <p className="m-0 mt-1 text-[#475569]">{finishSpecText}</p>
              </div>
              <div className="rounded border border-[#cbd5e1] bg-[#f8fafc] p-2.5">
                <span className="block text-[10px] uppercase font-bold text-[#64748b]">
                  Hardware &amp; Spacing
                </span>
                <strong className="text-[#0f172a]">{hardwareSummary}</strong>
                <p className="m-0 mt-1 text-[#475569]">{picketSpecText}</p>
              </div>
            </div>
          </div>
        )}

        {activeSection === 'dimensions' && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e2e8f0] pb-1.5">
              <strong className="uppercase tracking-[0.06em] text-[#0f172a]">
                Section Panel: Finished Dimensions &amp; Trust Audit
              </strong>
              <button
                type="button"
                onClick={() =>
                  setDimTrust({
                    width: 'MEASURED',
                    height: 'MEASURED',
                    depth: 'MEASURED',
                    clearance: 'MEASURED',
                  })
                }
                className="px-2.5 py-1 rounded bg-[#166534] hover:bg-[#15803d] text-white text-[11px] font-bold cursor-pointer no-print"
              >
                Mark all field-MEASURED
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {(
                [
                  {
                    key: 'width' as const,
                    label: 'Overall Opening Width',
                    val: fmtInMm(m.widthIn),
                  },
                  {
                    key: 'height' as const,
                    label: 'Overall Height',
                    val: fmtInMm(m.heightIn),
                  },
                  {
                    key: 'depth' as const,
                    label: 'Depth / Projection',
                    val: fmtInMm(m.depthIn),
                  },
                  {
                    key: 'clearance' as const,
                    label: 'Ground Clearance Gap',
                    val: fmtInMm(m.groundGapIn),
                  },
                ] as const
              ).map((row) => (
                <div
                  key={row.key}
                  className="rounded border border-[#cbd5e1] bg-[#f8fafc] p-2 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-semibold text-[#475569]">
                      {row.label}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${TRUST_STYLES[dimTrust[row.key]].badge}`}
                    >
                      {dimTrust[row.key]}
                    </span>
                  </div>
                  <div className="text-sm font-bold text-[#0f172a] tabular-nums">
                    {row.val}
                  </div>
                  <select
                    aria-label={`${row.label} trust level`}
                    value={dimTrust[row.key]}
                    onChange={(e) =>
                      setDimTrust((prev) => ({
                        ...prev,
                        [row.key]: e.target.value as DimensionTrustLevel,
                      }))
                    }
                    className="w-full px-1.5 py-1 rounded border border-[#94a3b8] bg-white text-[11px] text-[#0f172a] no-print"
                  >
                    <option value="ASSUMED">ASSUMED (Concept config)</option>
                    <option value="FROM PHOTO">FROM PHOTO (Reference only)</option>
                    <option value="MEASURED">MEASURED (Verified by tape)</option>
                  </select>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeSection === 'tolerances' && (
          <div className="space-y-2">
            <strong className="block uppercase tracking-[0.06em] text-[#0f172a] border-b border-[#e2e8f0] pb-1.5">
              Section Panel: Shop Tolerances &amp; Clearances
            </strong>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="rounded border border-[#cbd5e1] bg-[#f8fafc] p-2.5">
                <span className="block font-bold text-[#0f172a]">Frame Squareness / Diagonal</span>
                <p className="m-0 mt-1 text-[#475569] tabular-nums">
                  Nominal Diag: {m.diagIn.toFixed(2)}&quot; · Shop tolerance: NEEDING RAY&apos;S MEASUREMENT [ASSUMED ±1/8&quot;]
                </p>
              </div>
              <div className="rounded border border-[#cbd5e1] bg-[#f8fafc] p-2.5">
                <span className="block font-bold text-[#0f172a]">Hinge &amp; Center Swing Gaps</span>
                <p className="m-0 mt-1 text-[#475569] tabular-nums">
                  Side hinge gap: {m.sideGapIn.toFixed(2)}&quot; · Center meeting gap: {m.centerGapIn.toFixed(2)}&quot; [{dimTrust.clearance}]
                </p>
              </div>
              <div className="rounded border border-[#cbd5e1] bg-[#f8fafc] p-2.5">
                <span className="block font-bold text-[#0f172a]">Saw Kerf &amp; Code Reference</span>
                <p className="m-0 mt-1 text-[#475569] tabular-nums">
                  Saw kerf est.: {m.sawKerfIn}&quot; · IRC 4&quot; Sphere Check:{' '}
                  {picketStats.supportsPickets
                    ? `${m.picketClearGapIn.toFixed(2)}" (${m.ircPass ? 'PASS est.' : 'CHECK'})`
                    : 'N/A'}
                </p>
              </div>
            </div>
          </div>
        )}

        {activeSection === 'revisions' && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e2e8f0] pb-1.5">
              <strong className="uppercase tracking-[0.06em] text-[#0f172a]">
                Section Panel: Revisions (Starts Rev A)
              </strong>
              <span className="text-[11px] font-mono text-[#475569]">
                Active Title Block Revision: <strong>{effectiveRev}</strong>
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 no-print">
              <input
                type="text"
                value={newRevNote}
                onChange={(e) => setNewRevNote(e.target.value)}
                placeholder="Revision change note (e.g. Updated opening width after site check)"
                className="flex-1 min-w-[240px] px-2.5 py-1.5 rounded border border-[#94a3b8] bg-white text-xs text-[#0f172a]"
              />
              <button
                type="button"
                onClick={handleBumpRevision}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[#0f172a] hover:bg-[#1e293b] text-white font-bold text-xs cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Add Revision
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-[#f1f5f9] border-b border-[#cbd5e1] text-left">
                    <th className="p-1.5">Rev</th>
                    <th className="p-1.5">Date</th>
                    <th className="p-1.5">Author</th>
                    <th className="p-1.5">Revision History Description</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e2e8f0]">
                  {revisionHistory.map((row, idx) => (
                    <tr key={`${row.rev}-${idx}`}>
                      <td className="p-1.5 font-bold font-mono">{row.rev}</td>
                      <td className="p-1.5 tabular-nums">{row.date}</td>
                      <td className="p-1.5">{row.author}</td>
                      <td className="p-1.5">{row.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeSection === 'notes' && (
          <div className="space-y-2">
            <strong className="block uppercase tracking-[0.06em] text-[#0f172a] border-b border-[#e2e8f0] pb-1.5">
              Section Panel: Shop &amp; Field Verification Notes
            </strong>
            <textarea
              value={shopNotes}
              onChange={(e) => setShopNotes(e.target.value)}
              rows={3}
              className="w-full p-2 rounded border border-[#94a3b8] bg-white text-xs text-[#0f172a]"
            />
            <p className="m-0 text-[11px] text-[#b45309] font-semibold">
              Open verification items before cut: Field opening width, masonry/column plumbness, concrete footing depth, and AWS weld schedule (NEEDING RAY&apos;S MEASUREMENT).
            </p>
          </div>
        )}
      </div>

      {/* Live Engineering Sheet SVG: Front Elevation + Finished Dimensions + Side Section + Detail Bubbles A/B/C */}
      <div className="border border-[#94a3b8] rounded-lg p-3 bg-white overflow-x-auto">
        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full min-w-[680px] h-auto block">
          {/* Front Elevation */}
          <text x={fx} y={24} fontSize="12" fontWeight="bold" fill="#0f172a">
            FRONT ELEVATION — {PIECES[config.piece].label.toUpperCase()} ({m.widthIn}&quot; W × {m.heightIn}&quot; H)
          </text>
          <line
            x1={fx - 28}
            y1={gradeY}
            x2={fx + drawW + 28}
            y2={gradeY}
            stroke="#475569"
            strokeWidth="1.5"
            strokeDasharray="8,3"
          />
          <text x={fx + drawW + 32} y={gradeY + 4} fontSize="9" fill="#475569">
            GRADE
          </text>

          {/* Support Posts */}
          <rect x={fx - 12} y={fy} width={12} height={drawH} fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.5" />
          <rect x={fx + drawW} y={fy} width={12} height={drawH} fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.5" />

          {/* Leaf / Frame Elevation */}
          {Array.from({ length: m.leafCount }).map((_, leafIdx) => {
            const lx = fx + m.sideGapIn * elevScale + leafIdx * (leafPx + m.centerGapIn * elevScale);
            const barCount = picketStats.supportsPickets
              ? Math.min(24, Math.max(0, picketStats.perLeafPickets))
              : 0;
            return (
              <g key={leafIdx}>
                <rect x={lx} y={fy} width={leafPx} height={leafDrawH} fill="none" stroke="#0f172a" strokeWidth="2.4" />
                {Array.from({ length: barCount }).map((__, bi) => {
                  const bx = lx + (leafPx * (bi + 1)) / (barCount + 1);
                  return (
                    <line
                      key={bi}
                      x1={bx}
                      y1={fy + 4}
                      x2={bx}
                      y2={fy + leafDrawH - 4}
                      stroke="#334155"
                      strokeWidth="1.2"
                    />
                  );
                })}
                {leafIdx === 0 && (
                  <>
                    <line
                      x1={lx}
                      y1={fy + leafDrawH}
                      x2={lx + leafPx}
                      y2={fy}
                      stroke="#2563eb"
                      strokeDasharray="4,3"
                      strokeWidth="1"
                    />
                    <text x={lx + leafPx / 2} y={fy + leafDrawH / 2 - 4} fontSize="9" fill="#1d4ed8" textAnchor="middle">
                      DIAG {m.diagIn.toFixed(1)}&quot; [{dimTrust.width}]
                    </text>
                  </>
                )}
              </g>
            );
          })}

          {/* Real Finished Dimensions on Front Elevation */}
          <line x1={fx} y1={gradeY + 26} x2={fx + drawW} y2={gradeY + 26} stroke="#0f172a" strokeWidth="1.2" />
          <text x={fx + drawW / 2} y={gradeY + 42} fontSize="11" fontWeight="bold" textAnchor="middle" fill="#0f172a">
            FINISHED WIDTH: {m.widthIn.toFixed(2)}&quot; ({(m.widthIn * 25.4).toFixed(0)} mm) [{dimTrust.width}]
          </text>
          <text x={fx + drawW / 2} y={gradeY + 58} fontSize="9.5" textAnchor="middle" fill="#475569">
            CLEAR GAP ABOVE GRADE: {m.groundGapIn.toFixed(2)}&quot; [{dimTrust.clearance}] · LEAF: {m.leafWIn.toFixed(2)}&quot;
          </text>

          <line x1={fx - 34} y1={fy} x2={fx - 34} y2={gradeY} stroke="#0f172a" strokeWidth="1.2" />
          <text
            x={fx - 44}
            y={fy + drawH / 2}
            fontSize="10"
            fontWeight="bold"
            textAnchor="middle"
            fill="#0f172a"
            transform={`rotate(-90 ${fx - 44} ${fy + drawH / 2})`}
          >
            {m.heightIn.toFixed(2)}&quot; H [{dimTrust.height}]
          </text>

          {/* Detail Bubbles A / B / C pointing to joints and hardware */}
          <g>
            <line x1={fx + 22} y1={fy - 18} x2={fx + 4} y2={fy + 4} stroke="#b45309" strokeWidth="1.3" />
            <circle cx={fx + 26} cy={fy - 22} r={10} fill="#fef3c7" stroke="#b45309" strokeWidth="1.5" />
            <text x={fx + 26} y={fy - 18} fontSize="10" fontWeight="bold" fill="#92400e" textAnchor="middle">
              A
            </text>

            <line x1={fx - 26} y1={fy + 46} x2={fx - 6} y2={fy + 46} stroke="#b45309" strokeWidth="1.3" />
            <circle cx={fx - 34} cy={fy + 46} r={10} fill="#fef3c7" stroke="#b45309" strokeWidth="1.5" />
            <text x={fx - 34} y={fy + 50} fontSize="10" fontWeight="bold" fill="#92400e" textAnchor="middle">
              B
            </text>

            <circle cx={fx + drawW / 2} cy={fy + leafDrawH - 18} r={10} fill="#fef3c7" stroke="#b45309" strokeWidth="1.5" />
            <text x={fx + drawW / 2} y={fy + leafDrawH - 14} fontSize="10" fontWeight="bold" fill="#92400e" textAnchor="middle">
              C
            </text>
          </g>

          {/* Side / Section Profile */}
          <text x={sideX} y={24} fontSize="12" fontWeight="bold" fill="#0f172a">
            SIDE / SECTION PROFILE (X-X)
          </text>
          <rect x={sideX + 24} y={sideY} width={16} height={146} fill="#cbd5e1" stroke="#0f172a" strokeWidth="1.4" />
          <rect x={sideX + 40} y={sideY + 6} width={10} height={116} fill="#f1f5f9" stroke="#0f172a" strokeWidth="1.5" />
          <line x1={sideX + 6} y1={sideY + 132} x2={sideX + 95} y2={sideY + 132} stroke="#475569" strokeDasharray="4,2" />
          <text x={sideX + 64} y={sideY + 26} fontSize="9.5" fontWeight="bold" fill="#0f172a">
            DEPTH: {m.depthIn.toFixed(2)}&quot; [{dimTrust.depth}]
          </text>
          <text x={sideX + 64} y={sideY + 46} fontSize="9.5" fill="#334155">
            FRAME: 2&quot;×2&quot;×11ga Sq. Tube
          </text>
          <text x={sideX + 64} y={sideY + 66} fontSize="9.5" fill="#334155">
            POST: 4&quot;×4&quot;×11ga Sq. Tube
          </text>
          <text x={sideX + 64} y={sideY + 86} fontSize="9.5" fill="#334155">
            GROUND GAP: {m.groundGapIn.toFixed(2)}&quot; [{dimTrust.clearance}]
          </text>
          <text x={sideX + 64} y={sideY + 106} fontSize="9.5" fill="#92400e">
            EMBED: 24&quot; concrete [ASSUMED]
          </text>

          {/* Detail Bubbles A / B / C Legend Boxes */}
          {[
            {
              tag: 'A',
              title: 'DETAIL A — Corner Frame Joint',
              line: '2"×2" rail-to-stile 45° miter + perimeter weld',
            },
            {
              tag: 'B',
              title: 'DETAIL B — Hinges & Post Hardware',
              line: hardwareSummary.slice(0, 48),
            },
            {
              tag: 'C',
              title: 'DETAIL C — Picket / Infill & Latch',
              line: picketSpecText.slice(0, 48),
            },
          ].map((d, idx) => {
            const by = 212 + idx * 52;
            return (
              <g key={d.tag}>
                <rect x={sideX} y={by} width={325} height={44} rx={4} fill="#f8fafc" stroke="#cbd5e1" />
                <circle cx={sideX + 18} cy={by + 22} r={9} fill="#fef3c7" stroke="#b45309" strokeWidth="1.2" />
                <text x={sideX + 18} y={by + 26} fontSize="9.5" fontWeight="bold" fill="#92400e" textAnchor="middle">
                  {d.tag}
                </text>
                <text x={sideX + 34} y={by + 17} fontSize="9.5" fontWeight="bold" fill="#0f172a">
                  {d.title}
                </text>
                <text x={sideX + 34} y={by + 33} fontSize="8.8" fill="#475569">
                  {d.line}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Auto-generated Technical Drawing Description & Fabrication Spec Block */}
      <div className="rounded-lg border border-[#cbd5e1] bg-[#f8fafc] p-3.5 space-y-2">
        <div className="flex items-center gap-2 border-b border-[#cbd5e1] pb-1.5">
          <FileText className="w-4 h-4 text-[#b45309]" aria-hidden="true" />
          <h3 className="font-display uppercase tracking-[0.06em] text-sm text-[#0f172a] m-0">
            Technical Drawing Description &amp; Fabrication Spec
          </h3>
        </div>
        <div className="font-mono text-xs text-[#1e293b] space-y-1 bg-white border border-[#cbd5e1] rounded p-3">
          {autoDescriptionLines.map((line, i) => (
            <p key={i} className="m-0 leading-relaxed">
              {line}
            </p>
          ))}
        </div>
      </div>

      {/* Editable Metadata Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 rounded-lg p-3 text-xs bg-[#f1f5f9] border border-[#cbd5e1] no-print">
        <label className="flex flex-col gap-1 text-[#334155] font-semibold">
          Project / Job Name
          <input
            type="text"
            value={jobName}
            onChange={(e) => onJobNameChange(e.target.value)}
            className="px-2.5 py-1.5 rounded border border-[#94a3b8] bg-white text-[#0f172a] text-xs"
          />
        </label>
        <label className="flex flex-col gap-1 text-[#334155] font-semibold">
          Drawing Number
          <input
            type="text"
            value={drawingNo}
            onChange={(e) => onDrawingNoChange(e.target.value)}
            className="px-2.5 py-1.5 rounded border border-[#94a3b8] bg-white text-[#0f172a] text-xs font-mono"
          />
        </label>
        <label className="flex flex-col gap-1 text-[#334155] font-semibold">
          Revision
          <input
            type="text"
            value={revision}
            onChange={(e) => onRevisionChange(e.target.value)}
            className="px-2.5 py-1.5 rounded border border-[#94a3b8] bg-white text-[#0f172a] text-xs font-mono"
          />
        </label>
      </div>

      {/* Title Block */}
      <div className="grid grid-cols-1 sm:grid-cols-4 border-2 border-[#0f172a] text-xs bg-white">
        <div className="p-2.5 sm:border-r border-b sm:border-b-0 border-[#cbd5e1]">
          <span className="block text-[10px] uppercase text-[#64748b] font-semibold">
            Piece Name &amp; Job
          </span>
          <strong className="text-[#0f172a] block">{PIECES[config.piece].label}</strong>
          <span className="text-[11px] text-[#475569]">{jobName}</span>
        </div>
        <div className="p-2.5 sm:border-r border-b sm:border-b-0 border-[#cbd5e1]">
          <span className="block text-[10px] uppercase text-[#64748b] font-semibold">
            Drawing Number
          </span>
          <strong className="font-mono text-[#0f172a]">{drawingNo}</strong>
          <span className="block text-[11px] text-[#475569]">
            Ray&apos;s Ironworks · Raymond Mroczkowski
          </span>
        </div>
        <div className="p-2.5 sm:border-r border-b sm:border-b-0 border-[#cbd5e1]">
          <span className="block text-[10px] uppercase text-[#64748b] font-semibold">
            Revision
          </span>
          <strong className="font-mono text-[#0f172a]">{effectiveRev}</strong>
          <span className="block text-[11px] text-[#475569]">
            Status: {allMeasured ? 'MEASURED' : 'NOT SHOP-READY'}
          </span>
        </div>
        <div className="p-2.5">
          <span className="block text-[10px] uppercase text-[#64748b] font-semibold">
            Latest Revision History
          </span>
          <strong className="text-[#0f172a] block text-[11px] leading-snug">
            {latestRevLine}
          </strong>
        </div>
      </div>

      {/* Isometric View / Print Modal */}
      <IsometricDrawingModal
        isOpen={showIsoModal}
        onClose={() => setShowIsoModal(false)}
        config={config}
        title={`Drawing Description — ${PIECES[config.piece].label}`}
      />
    </div>
  );
}
