import { ChangeEvent, useMemo, useRef, useState } from 'react';
import { Box, Download, Plus, Printer, Trash2, Upload } from 'lucide-react';
import {
  ConfiguratorState,
  PIECES,
  PieceType,
  getPicketLayoutStats,
} from '../types/configurator';
import { buildDetailedCutList } from '../utils/blueprintRenderer';
import { IsometricDrawingModal } from './IsometricDrawingModal';
import { SpinbuttonInput } from './SpinbuttonInput';

export type DrawToolType = 'dimension' | 'section' | 'detail' | 'titleblock';

export interface SheetExtraModel {
  id: string;
  balloonTag: string;
  kind: 'studio' | 'stl' | 'dxf';
  piece: PieceType;
  label: string;
  widthIn: number;
  heightIn: number;
  depthIn: number;
  fileName?: string;
  notes?: string;
}

interface SubmittalDrawingSheetProps {
  config: ConfiguratorState;
  jobName: string;
  drawingNo: string;
  revision: string;
  onJobNameChange: (val: string) => void;
  onDrawingNoChange: (val: string) => void;
  onRevisionChange: (val: string) => void;
  artMode: 'plasma_cut' | 'relief' | 'decal';
  artThinWarning: boolean;
  onDownloadDxf: () => void;
  onDownloadPdfCutSheet: () => void;
  extraModels: SheetExtraModel[];
  onAddExtraModel: (model: SheetExtraModel) => void;
  onRemoveExtraModel: (id: string) => void;
  activeDrawTool?: DrawToolType | null;
  onSelectDrawTool?: (tool: DrawToolType | null) => void;
  plasmaPlateSummary?: {
    enabled: boolean;
    widthIn: number;
    heightIn: number;
    thicknessIn: number;
    label: string;
    islandCount: number;
  } | null;
}

const PIECE_OPTIONS: PieceType[] = [
  'gate',
  'railing',
  'sculpture-base',
  'sign-frame',
  'patio-cover',
];

function parseStlBoundingBoxIn(buffer: ArrayBuffer): { w: number; h: number; d: number } | null {
  try {
    const view = new DataView(buffer);
    if (buffer.byteLength >= 84) {
      const triCount = view.getUint32(80, true);
      if (84 + triCount * 50 === buffer.byteLength && triCount > 0) {
        let minX = Infinity, minY = Infinity, minZ = Infinity;
        let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
        for (let i = 0; i < triCount; i++) {
          const base = 84 + i * 50;
          for (let v = 1; v <= 3; v++) {
            const off = base + v * 12;
            const x = view.getFloat32(off, true);
            const y = view.getFloat32(off + 4, true);
            const z = view.getFloat32(off + 8, true);
            if (x < minX) minX = x; if (x > maxX) maxX = x;
            if (y < minY) minY = y; if (y > maxY) maxY = y;
            if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
          }
        }
        return {
          w: Math.max(4, +(maxX - minX).toFixed(1)),
          h: Math.max(4, +(maxY - minY).toFixed(1)),
          d: Math.max(1, +(maxZ - minZ).toFixed(1)),
        };
      }
    }
    const text = new TextDecoder().decode(buffer.slice(0, Math.min(buffer.byteLength, 250_000)));
    const matches = text.matchAll(/vertex\s+([-+0-9.eE]+)\s+([-+0-9.eE]+)\s+([-+0-9.eE]+)/g);
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    let count = 0;
    for (const m of matches) {
      const x = parseFloat(m[1]);
      const y = parseFloat(m[2]);
      const z = parseFloat(m[3]);
      if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
        count++;
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
        if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
      }
    }
    if (count > 0) {
      return {
        w: Math.max(4, +(maxX - minX).toFixed(1)),
        h: Math.max(4, +(maxY - minY).toFixed(1)),
        d: Math.max(1, +(maxZ - minZ).toFixed(1)),
      };
    }
  } catch {
    return null;
  }
  return null;
}

function parseDxfExtentsIn(text: string): { w: number; h: number } | null {
  try {
    const lines = text.split(/\r?\n/);
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    let hits = 0;
    for (let i = 0; i < lines.length - 1; i++) {
      const code = lines[i].trim();
      const val = parseFloat(lines[i + 1]);
      if (!Number.isFinite(val)) continue;
      if (code === '10' || code === '11') {
        hits++;
        if (val < minX) minX = val;
        if (val > maxX) maxX = val;
      } else if (code === '20' || code === '21') {
        if (val < minY) minY = val;
        if (val > maxY) maxY = val;
      }
    }
    if (hits > 0 && Number.isFinite(maxX - minX) && Number.isFinite(maxY - minY)) {
      return {
        w: Math.max(4, +(maxX - minX).toFixed(1)),
        h: Math.max(4, +(maxY - minY).toFixed(1)),
      };
    }
  } catch {
    return null;
  }
  return null;
}

export function computeEngineeringMetrics(config: ConfiguratorState) {
  const widthIn = Math.max(12, Math.round(config.width * 12));
  const heightIn = Math.max(12, Math.round(config.height * 12));
  const depthIn = Math.max(6, Math.round(config.depth * 12));
  const isGate = config.piece === 'gate';
  const isDouble = isGate && config.leaves === 'double';
  const isRailing = config.piece === 'railing';
  const isSign = config.piece === 'sign-frame';
  const leafCount = isDouble ? 2 : 1;

  const groundGapIn = isRailing ? 3.5 : isSign ? 24 : 2.0;
  const sideGapIn = isGate ? 0.75 : 0;
  const centerGapIn = isDouble ? 0.5 : 0;
  const leafWIn = Math.max(12, (widthIn - sideGapIn * 2 - centerGapIn) / leafCount);
  const frameHIn = Math.max(12, heightIn - groundGapIn);

  const picketStats = getPicketLayoutStats(config);
  const perLeafPickets = picketStats.perLeafPickets;
  const picketClearGapIn =
    perLeafPickets > 0
      ? Math.max(0, (leafWIn - 4 - perLeafPickets * 0.75) / (perLeafPickets + 1))
      : 0;
  const ircPass = !picketStats.supportsPickets || picketClearGapIn <= 4.0;

  const postLenIn = heightIn + 24;
  const panelWIn = Math.min(leafWIn * 0.48, 30);
  const panelHIn = Math.min(frameHIn * 0.54, 34);
  const panelAreaSqFt = (panelWIn * panelHIn) / 144;

  const bom = [
    {
      id: 1,
      name: 'Support Posts',
      spec: '4"×4"×11ga Sq. Tube',
      qty: isSign || isGate ? 2 : Math.max(2, Math.round(config.width / config.postSpacing) + 1),
      lenIn: postLenIn,
      note: '24" footing embedment (est.)',
      wt: (isSign || isGate ? 2 : Math.max(2, Math.round(config.width / config.postSpacing) + 1)) * (postLenIn / 12) * 6.46,
    },
    {
      id: 2,
      name: 'Horizontal Frame Rails',
      spec: '2"×2"×11ga Sq. Tube',
      qty: leafCount * 2,
      lenIn: leafWIn,
      note: '45° miter / continuous weld',
      wt: leafCount * 2 * (leafWIn / 12) * 3.05,
    },
    {
      id: 3,
      name: 'Vertical Frame Stiles',
      spec: '2"×2"×11ga Sq. Tube',
      qty: leafCount * 2,
      lenIn: frameHIn,
      note: 'Square cut to frame height',
      wt: leafCount * 2 * (frameHIn / 12) * 3.05,
    },
  ];

  if (picketStats.supportsPickets && perLeafPickets > 0) {
    bom.push({
      id: 4,
      name: 'Vertical Pickets / Bars',
      spec: '3/4"×3/4"×14ga Sq. Tube',
      qty: picketStats.totalPickets,
      lenIn: Math.max(8, frameHIn - 4),
      note: `${picketClearGapIn.toFixed(2)}" est. clear gap @ ${config.picketSpacing}" O.C.`,
      wt: picketStats.totalPickets * (Math.max(8, frameHIn - 4) / 12) * 0.72,
    });
  }

  bom.push({
    id: 5,
    name: 'Center Art / Sign Plate',
    spec: '11ga Mild Steel Plate (Plasma)',
    qty: leafCount,
    lenIn: panelWIn,
    note: `${panelWIn.toFixed(1)}"×${panelHIn.toFixed(1)}" center insert`,
    wt: panelAreaSqFt * 5.0 * leafCount,
  });

  const totalWtLbs = bom.reduce((sum, r) => sum + r.wt, 0);
  const postWtLbs = bom[0].wt;
  const perLeafWtLbs = Math.max(0, (totalWtLbs - postWtLbs) / leafCount);
  const sawKerfIn = 0.125;
  const linearFrameIn =
    bom[1].qty * (bom[1].lenIn + sawKerfIn) +
    bom[2].qty * (bom[2].lenIn + sawKerfIn);
  const sticksNeeded = Math.max(1, Math.ceil(linearFrameIn / (20 * 12)));

  return {
    widthIn,
    heightIn,
    depthIn,
    isDouble,
    isRailing,
    isSign,
    leafCount,
    leafWIn,
    frameHIn,
    groundGapIn,
    sideGapIn,
    centerGapIn,
    perLeafPickets,
    picketClearGapIn,
    ircPass,
    panelWIn,
    panelHIn,
    bom,
    totalWtLbs,
    perLeafWtLbs,
    sticksNeeded,
    sawKerfIn,
    diagIn: Math.hypot(leafWIn, frameHIn),
  };
}

export function SubmittalDrawingSheet({
  config,
  jobName,
  drawingNo,
  revision,
  onJobNameChange,
  onDrawingNoChange,
  onRevisionChange,
  artMode,
  artThinWarning,
  onDownloadDxf,
  onDownloadPdfCutSheet,
  extraModels,
  onAddExtraModel,
  onRemoveExtraModel,
  activeDrawTool = null,
  onSelectDrawTool,
  plasmaPlateSummary = null,
}: SubmittalDrawingSheetProps) {
  const m = useMemo(() => computeEngineeringMetrics(config), [config]);
  const [addFormOpen, setAddFormOpen] = useState(false);
  const [addPiece, setAddPiece] = useState<PieceType>('railing');
  const [addLabel, setAddLabel] = useState('');
  const [addWidthIn, setAddWidthIn] = useState(96);
  const [addHeightIn, setAddHeightIn] = useState(42);
  const [addDepthIn, setAddDepthIn] = useState(12);
  const [specOverride, setSpecOverride] = useState<string | null>(null);
  const [importNotice, setImportNotice] = useState('');
  const [showIsoModal, setShowIsoModal] = useState(false);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const autoDescription = useMemo(() => {
    const modeLabel =
      artMode === 'plasma_cut'
        ? 'CNC Plasma Cut-Through 11ga Plate'
        : artMode === 'relief'
          ? 'Raised 3D Metal Relief Plate'
          : 'Full-Color Sign Infill';
    const extraLine =
      extraModels.length > 0
        ? `\nADDITIONAL SHEET MODELS (${extraModels.length}): ` +
          extraModels
            .map(
              (em) =>
                `[${em.balloonTag}] ${em.label} (${em.widthIn}" W × ${em.heightIn}" H${em.depthIn ? ` × ${em.depthIn}" D` : ''})`,
            )
            .join('; ')
        : '';
    return (
      `MODEL A: ${PIECES[config.piece].label.toUpperCase()} — CONCEPT ESTIMATE (verify measurements on site)\n` +
      `OPENING: ${m.widthIn}" W × ${m.heightIn}" H (${m.leafCount} leaf @ ${m.leafWIn.toFixed(1)}" W × ${m.frameHIn.toFixed(1)}" H).\n` +
      `DIAGONAL SQUARENESS CHECK: ${m.diagIn.toFixed(1)}" corner-to-corner per leaf.\n` +
      `POSTS & CLEARANCES: (2) 4"×4"×11ga Sq. Tube posts, 24" footing embed; ${m.groundGapIn}" ground gap; ${m.sideGapIn}" reveal.\n` +
      `FRAME & PICKETS: 2"×2"×11ga Sq. Tube; ${m.perLeafPickets} pickets/leaf @ ${m.picketClearGapIn.toFixed(2)}" est. clear gap (${m.ircPass ? 'IRC 4" Sphere PASS (est.)' : 'EXCEEDS 4" GAP — adjust spacing'}).\n` +
      `CENTER INSERT: ${m.panelWIn.toFixed(1)}"×${m.panelHIn.toFixed(1)}" ${modeLabel}${artThinWarning ? ' (CHECK THIN WEB)' : ''}.\n` +
      `EST. WEIGHT: ${m.totalWtLbs.toFixed(0)} lbs total (${m.perLeafWtLbs.toFixed(0)} lbs/leaf) — est. concept calculation.\n` +
      `WELD & FINISH: Continuous MIG/TIG, ground flush on exposed faces; powder coat / finish per studio selection.` +
      extraLine
    );
  }, [config.piece, m, artMode, artThinWarning, extraModels]);

  const handleAddStudioPiece = () => {
    const idx = extraModels.length + 1;
    const tag = `Model ${String.fromCharCode(65 + idx)}`;
    const pieceLabel = addLabel.trim() || `${PIECES[addPiece].label}`;
    onAddExtraModel({
      id: `sheet-model-${Date.now()}`,
      balloonTag: tag,
      kind: 'studio',
      piece: addPiece,
      label: pieceLabel,
      widthIn: Math.max(12, addWidthIn),
      heightIn: Math.max(12, addHeightIn),
      depthIn: Math.max(2, addDepthIn),
      notes: 'Added to multi-model drafting sheet',
    });
    setAddFormOpen(false);
    setAddLabel('');
  };

  const handleImportModelFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    const idx = extraModels.length + 1;
    const tag = `Model ${String.fromCharCode(65 + idx)}`;

    if (ext === 'stl') {
      try {
        const buf = await file.arrayBuffer();
        const bbox = parseStlBoundingBoxIn(buf);
        setImportNotice('');
        onAddExtraModel({
          id: `sheet-stl-${Date.now()}`,
          balloonTag: tag,
          kind: 'stl',
          piece: 'sculpture-base',
          label: file.name,
          fileName: file.name,
          widthIn: bbox ? bbox.w : 36,
          heightIn: bbox ? bbox.h : 36,
          depthIn: bbox ? bbox.d : 12,
          notes: bbox
            ? `STL bounding box (${bbox.w} × ${bbox.h} × ${bbox.d} units)`
            : 'Imported STL reference',
        });
      } catch {
        setImportNotice(
          `"${file.name}" — Could not read STL geometry cleanly; the rest of the sheet stays intact.`,
        );
      }
      return;
    }

    if (ext === 'dxf') {
      try {
        const txt = await file.text();
        const ext2d = parseDxfExtentsIn(txt);
        setImportNotice('');
        onAddExtraModel({
          id: `sheet-dxf-${Date.now()}`,
          balloonTag: tag,
          kind: 'dxf',
          piece: 'sign-frame',
          label: file.name,
          fileName: file.name,
          widthIn: ext2d ? ext2d.w : 48,
          heightIn: ext2d ? ext2d.h : 24,
          depthIn: 2,
          notes: ext2d
            ? `DXF 2D extents (${ext2d.w}" × ${ext2d.h}")`
            : 'Imported DXF cut file',
        });
      } catch {
        setImportNotice(
          `"${file.name}" — Could not parse DXF entities cleanly; the rest of the sheet stays intact.`,
        );
      }
      return;
    }

    setImportNotice(
      `"${file.name}" — This file type can't be shown or cut here — the app uses images for photos, STL/DXF for models, and exports DXF for the table.`,
    );
  };

  // Multi-model SVG layout computation
  const svgW = 940;
  const svgH = 350;
  const maxElevW = extraModels.length > 0 ? 310 : 440;
  const scale = Math.min(maxElevW / m.widthIn, 200 / m.heightIn);
  const drawW = m.widthIn * scale;
  const drawH = m.heightIn * scale;
  const fx = 66;
  const gradeY = 262;
  const fy = gradeY - drawH;
  const leafPx = m.leafWIn * scale;
  const groundPx = m.groundGapIn * scale;

  const planX = 630;
  const planY = 135;
  const planW = 240;
  const pLeaf = planW / m.leafCount;

  return (
    <div className="mt-4 bg-[#f8fafc] text-[#0f172a] rounded-xl border border-[#cbd5e1] shadow-2xl p-5 sm:p-7 space-y-5 print-sheet-only">
      {/* Header + Controls (no-print controls hidden during print) */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#0f172a] pb-3.5">
        <div>
          <h2 className="font-display uppercase tracking-[0.06em] text-xl sm:text-2xl text-[#0f172a] m-0">
            RAY&apos;S IRONWORKS — FABRICATION SUBMITTAL &amp; CUT SHEET
          </h2>
          <p className="text-xs text-[#475569] m-0 mt-1">
            Drawing No: <strong>{drawingNo}</strong> | Rev: <strong>{revision}</strong> |{' '}
            Date: <strong>{new Date().toISOString().slice(0, 10)}</strong> | Multi-Model Sheet ({1 + extraModels.length}{' '}
            model{extraModels.length === 0 ? '' : 's'})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <input
            ref={importInputRef}
            type="file"
            onChange={handleImportModelFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => setAddFormOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0f172a] text-white hover:bg-[#1e293b] text-xs font-bold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Add model
          </button>
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#334155] bg-white text-[#0f172a] hover:bg-[#e2e8f0] text-xs font-semibold cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            Import Model (All types)
          </button>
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
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#c9883d] hover:bg-[#e8a317] text-[#141210] text-xs font-bold cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            Print / PDF Sheet
          </button>
          <button
            type="button"
            onClick={onDownloadPdfCutSheet}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#c9883d] bg-[#fff7ed] text-[#9a3412] text-xs font-bold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            PDF Cut Sheet
          </button>
          <button
            type="button"
            onClick={onDownloadDxf}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#0f172a] bg-white text-[#0f172a] text-xs font-bold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export DXF
          </button>
        </div>
      </div>

      {importNotice && (
        <div
          role="alert"
          className="rounded-lg border border-[#d97706] bg-[#fef3c7] px-3 py-2 text-xs text-[#92400e] font-semibold no-print"
        >
          {importNotice}
        </div>
      )}

      {/* Draw Tool Focus Strip (when opened via Tools -> Draw -> Dimension / Section View / Detail View / Title Block) */}
      <div className="rounded-lg border border-[#334155] bg-[#0f172a] text-[#e2e8f0] p-3 space-y-2.5 no-print">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-display uppercase tracking-[0.08em] text-xs text-[#e8a317]">
            Draw Tools — Technical Sheet Inspector
          </span>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'dimension', label: 'Dimension' },
                { id: 'section', label: 'Section View' },
                { id: 'detail', label: 'Detail View' },
                { id: 'titleblock', label: 'Title Block' },
              ] as const
            ).map((tool) => {
              const active = activeDrawTool === tool.id;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => onSelectDrawTool?.(active ? null : tool.id)}
                  className={`px-2.5 py-1 rounded text-xs font-semibold border cursor-pointer ${
                    active
                      ? 'bg-[#c9883d] text-[#141210] border-[#e8a317]'
                      : 'bg-[#1e293b] text-[#cbd5e1] border-[#475569] hover:border-[#e8a317]'
                  }`}
                >
                  {tool.label}
                </button>
              );
            })}
          </div>
        </div>

        {activeDrawTool === 'dimension' && (
          <div className="rounded border border-[#38bdf8]/50 bg-[#082f49]/40 p-2.5 text-xs space-y-1">
            <p className="m-0 font-semibold text-[#7dd3fc]">
              Active Tool: Dimension (Inches first, Millimeters alongside)
            </p>
            <p className="m-0 text-[#e2e8f0] tabular-nums">
              Opening Width: <strong>{m.widthIn.toFixed(2)}&quot;</strong> ({(m.widthIn * 25.4).toFixed(1)} mm) ·{' '}
              Height: <strong>{m.heightIn.toFixed(2)}&quot;</strong> ({(m.heightIn * 25.4).toFixed(1)} mm) ·{' '}
              Leaf Width: <strong>{m.leafWIn.toFixed(2)}&quot;</strong> ({(m.leafWIn * 25.4).toFixed(1)} mm) ·{' '}
              Diagonal Check: <strong>{m.diagIn.toFixed(2)}&quot;</strong> ({(m.diagIn * 25.4).toFixed(1)} mm)
            </p>
            <p className="m-0 text-[11px] text-[#fca5a5]">
              Field site opening &amp; masonry plumb tolerances: NEEDING RAY&apos;S MEASUREMENT before cutting steel.
            </p>
          </div>
        )}

        {activeDrawTool === 'section' && (
          <div className="rounded border border-[#e8a317]/50 bg-[#1c1917] p-2.5 text-xs space-y-1">
            <p className="m-0 font-semibold text-[#e8a317]">
              Active Tool: Section View A-A (Post, Grade Clearance &amp; Rib/Web Hatch Rules)
            </p>
            <p className="m-0 text-[#e2e8f0]">
              Ground clearance: <strong>{m.groundGapIn.toFixed(2)}&quot;</strong> ({(m.groundGapIn * 25.4).toFixed(1)} mm) ·{' '}
              Concept post footing embedment: <strong>24.00&quot;</strong> ({(24 * 25.4).toFixed(0)} mm est.) ·{' '}
              Hatching convention: ribs &amp; webs are not hatched lengthwise.
            </p>
            <p className="m-0 text-[11px] text-[#fca5a5]">
              Anchor bolt pattern &amp; frost-depth local code requirement: NEEDING RAY&apos;S MEASUREMENT.
            </p>
          </div>
        )}

        {activeDrawTool === 'detail' && (
          <div className="rounded border border-[#e8a317]/50 bg-[#1c1917] p-2.5 text-xs grid grid-cols-1 sm:grid-cols-[170px_1fr] gap-3 items-center">
            <svg viewBox="0 0 180 110" className="w-full h-24 rounded border border-[#475569] bg-[#0b1220]">
              <line x1="25" y1="20" x2="145" y2="20" stroke="#93c5fd" strokeWidth="1.5" />
              <line x1="25" y1="90" x2="25" y2="20" stroke="#93c5fd" strokeWidth="1.5" />
              <line x1="25" y1="20" x2="65" y2="60" stroke="#e8a317" strokeWidth="2" strokeDasharray="3,2" />
              <rect x="65" y="45" width="75" height="42" fill="none" stroke="#64748b" strokeWidth="1" />
              <circle cx="44" cy="39" r="6" fill="none" stroke="#f87171" strokeWidth="1.5" />
              <text x="58" y="95" fontSize="9" fill="#e2e8f0">45° MITER + WELD</text>
              <text x="12" y="14" fontSize="8" fill="#fbbf24">DETAIL B (NTS)</text>
            </svg>
            <div className="space-y-1">
              <p className="m-0 font-semibold text-[#e8a317]">
                Active Tool: Detail View B — Corner Miter Joint &amp; Weld Symbol
              </p>
              <p className="m-0 text-[#e2e8f0]">
                2&quot;×2&quot; frame rail-to-stile 45° miter, continuous perimeter weld, ground flush on exposed faces.
                Law #1: weld first, drill/machine after cooling.
              </p>
              <p className="m-0 text-[11px] text-[#fca5a5]">
                Shop AWS weld spec / fillet leg size for this build: NEEDING RAY&apos;S MEASUREMENT.
              </p>
            </div>
          </div>
        )}

        {activeDrawTool === 'titleblock' && (
          <div className="rounded border border-[#38bdf8]/50 bg-[#082f49]/40 p-2.5 text-xs">
            <p className="m-0 font-semibold text-[#7dd3fc]">
              Active Tool: ASME Title Block Editor (highlights editable metadata fields below — Author: Raymond Mroczkowski · Concept Stamp)
            </p>
          </div>
        )}
      </div>

      {/* Sheet Job / Dwg Metadata Strip (no-print quick editors) */}
      <div
        className={`grid grid-cols-1 sm:grid-cols-3 gap-2.5 rounded-lg p-3 text-xs no-print border ${
          activeDrawTool === 'titleblock'
            ? 'bg-[#eff6ff] border-[#2563eb] ring-2 ring-[#3b82f6]/40'
            : 'bg-[#f1f5f9] border-[#cbd5e1]'
        }`}
      >
        <label className="flex flex-col gap-1 text-[#334155] font-semibold">
          Job / Project Name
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

      {/* Add Additional Model Inline Form (Enhancement 5) */}
      {addFormOpen && (
        <div className="bg-[#eff6ff] border border-[#3b82f6] rounded-lg p-3.5 space-y-2.5 no-print">
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-display uppercase text-xs tracking-[0.08em] text-[#1e3a8a] m-0">
              Add Model {String.fromCharCode(65 + extraModels.length + 1)} to Multi-Model Drafting Sheet
            </h4>
            <button
              type="button"
              onClick={() => setAddFormOpen(false)}
              className="text-xs text-[#475569] underline bg-transparent border-0 cursor-pointer"
            >
              Cancel
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
            <label className="flex flex-col gap-1 text-[#1e293b]">
              Piece type
              <select
                value={addPiece}
                onChange={(e) => setAddPiece(e.target.value as PieceType)}
                className="px-2 py-1.5 rounded border border-[#94a3b8] bg-white text-[#0f172a]"
              >
                {PIECE_OPTIONS.map((p) => (
                  <option key={p} value={p}>
                    {PIECES[p].label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-[#1e293b]">
              Label (optional)
              <input
                type="text"
                placeholder="e.g. Side Railing"
                value={addLabel}
                onChange={(e) => setAddLabel(e.target.value)}
                className="px-2 py-1.5 rounded border border-[#94a3b8] bg-white text-[#0f172a]"
              />
            </label>
            <label className="flex flex-col gap-1 text-[#1e293b]">
              Width (in)
              <SpinbuttonInput
                min={12}
                step="any"
                value={addWidthIn}
                onCommit={(val) => setAddWidthIn(Math.max(12, val))}
                className="px-2 py-1.5 rounded border border-[#94a3b8] bg-white text-[#0f172a]"
              />
            </label>
            <label className="flex flex-col gap-1 text-[#1e293b]">
              Height (in)
              <SpinbuttonInput
                min={12}
                step="any"
                value={addHeightIn}
                onCommit={(val) => setAddHeightIn(Math.max(12, val))}
                className="px-2 py-1.5 rounded border border-[#94a3b8] bg-white text-[#0f172a]"
              />
            </label>
            <div className="flex items-end">
              <button
                type="button"
                onClick={handleAddStudioPiece}
                className="w-full py-1.5 px-3 rounded bg-[#1d4ed8] hover:bg-[#1e40af] text-white font-bold cursor-pointer"
              >
                Place on Sheet
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Multi-View SVG Drafting Sheet */}
      <div className="border border-[#94a3b8] rounded-lg p-3 bg-white overflow-x-auto">
        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full min-w-[680px] h-auto block">
          {/* Model A Front Elevation */}
          <text x={fx} y={22} fontSize="12" fontWeight="bold" fill="#0f172a">
            FRONT ELEVATION (MODEL A — {PIECES[config.piece].label.toUpperCase()})
          </text>
          <line
            x1={fx - 26}
            y1={gradeY}
            x2={fx + drawW + 26}
            y2={gradeY}
            stroke="#475569"
            strokeWidth="1.5"
            strokeDasharray="8,3"
          />
          <text x={fx + drawW + 30} y={gradeY + 4} fontSize="9" fill="#475569">
            GRADE
          </text>
          {/* Posts */}
          <rect x={fx - 12} y={fy} width={12} height={drawH} fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.5" />
          <rect x={fx + drawW} y={fy} width={12} height={drawH} fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.5" />
          {/* Balloons (1) & (2) */}
          <circle cx={fx - 6} cy={fy - 14} r={9} fill="#fff" stroke="#0f172a" />
          <text x={fx - 6} y={fy - 10} fontSize="10" fontWeight="bold" textAnchor="middle">
            1
          </text>
          <circle cx={fx + drawW / 2} cy={fy - 14} r={9} fill="#fff" stroke="#0f172a" />
          <text x={fx + drawW / 2} y={fy - 10} fontSize="10" fontWeight="bold" textAnchor="middle">
            2
          </text>

          {Array.from({ length: m.leafCount }).map((_, leafIdx) => {
            const lx = fx + m.sideGapIn * scale + leafIdx * (leafPx + m.centerGapIn * scale);
            const leafDrawH = drawH - groundPx;
            const pw = m.panelWIn * scale;
            const ph = m.panelHIn * scale;
            const px = lx + (leafPx - pw) / 2;
            const py = fy + (leafDrawH - ph) / 2;
            return (
              <g key={leafIdx}>
                <rect x={lx} y={fy} width={leafPx} height={leafDrawH} fill="none" stroke="#0f172a" strokeWidth="2.4" />
                {leafIdx === 0 && (
                  <>
                    <line
                      x1={lx}
                      y1={fy + leafDrawH}
                      x2={lx + leafPx}
                      y2={fy}
                      stroke="#2563eb"
                      strokeDasharray="5,4"
                      strokeWidth="1"
                    />
                    <text x={lx + leafPx / 2} y={fy + leafDrawH / 2 - 4} fontSize="10" fill="#2563eb" textAnchor="middle">
                      DIAG {m.diagIn.toFixed(1)}&quot;
                    </text>
                  </>
                )}
                <rect x={px} y={py} width={pw} height={ph} fill="#f1f5f9" stroke="#ea580c" strokeWidth="1.5" />
                <text x={px + pw / 2} y={py + ph / 2 + 4} fontSize="9" fill="#ea580c" fontWeight="bold" textAnchor="middle">
                  ART (5)
                </text>
              </g>
            );
          })}

          {/* Overall Dimension Chains */}
          <line x1={fx} y1={gradeY + 24} x2={fx + drawW} y2={gradeY + 24} stroke="#0f172a" strokeWidth="1" />
          <text x={fx + drawW / 2} y={gradeY + 38} fontSize="11" fontWeight="bold" textAnchor="middle">
            OPENING WIDTH: {m.widthIn}&quot;
          </text>
          <line x1={fx - 30} y1={fy} x2={fx - 30} y2={gradeY} stroke="#0f172a" strokeWidth="1" />
          <text x={fx - 34} y={fy + drawH / 2} fontSize="10" fontWeight="bold" textAnchor="end">
            {m.heightIn}&quot; H
          </text>

          {/* Additional Sheet Models Side-by-Side (Enhancement 5) */}
          {extraModels.slice(0, 2).map((em, i) => {
            const boxX = fx + drawW + 58 + i * 115;
            const eScale = Math.min(82 / em.widthIn, 125 / em.heightIn);
            const ew = Math.max(36, em.widthIn * eScale);
            const eh = Math.max(36, em.heightIn * eScale);
            const ey = gradeY - eh;
            return (
              <g key={em.id}>
                <text x={boxX + ew / 2} y={ey - 12} fontSize="9" fontWeight="bold" fill="#1d4ed8" textAnchor="middle">
                  {em.balloonTag.toUpperCase()}
                </text>
                <rect x={boxX} y={ey} width={ew} height={eh} fill="#eff6ff" stroke="#1d4ed8" strokeWidth="2" />
                <line x1={boxX} y1={ey + eh} x2={boxX + ew} y2={ey} stroke="#93c5fd" strokeDasharray="3,2" />
                <text x={boxX + ew / 2} y={gradeY + 16} fontSize="9" fill="#0f172a" fontWeight="bold" textAnchor="middle">
                  {em.widthIn}&quot;×{em.heightIn}&quot;
                </text>
              </g>
            );
          })}

          {/* Top / Plan View (Swing Clearance) */}
          <text x={planX} y={22} fontSize="12" fontWeight="bold" fill="#0f172a">
            TOP / PLAN VIEW (SWING CLEARANCE)
          </text>
          <rect x={planX - 10} y={planY - 6} width={10} height={12} fill="#94a3b8" stroke="#0f172a" />
          <rect x={planX + planW} y={planY - 6} width={10} height={12} fill="#94a3b8" stroke="#0f172a" />
          <line x1={planX} y1={planY} x2={planX + planW} y2={planY} stroke="#0f172a" strokeWidth="3" />
          <path
            d={`M ${planX} ${planY} A ${pLeaf} ${pLeaf} 0 0 0 ${planX + pLeaf} ${planY - pLeaf}`}
            fill="none"
            stroke="#dc2626"
            strokeDasharray="4,3"
            strokeWidth="1.2"
          />
          {m.isDouble && (
            <path
              d={`M ${planX + planW} ${planY} A ${pLeaf} ${pLeaf} 0 0 1 ${planX + planW - pLeaf} ${planY - pLeaf}`}
              fill="none"
              stroke="#dc2626"
              strokeDasharray="4,3"
              strokeWidth="1.2"
            />
          )}
          <text x={planX + planW / 2} y={planY + 24} fontSize="10" fill="#dc2626" fontWeight="bold" textAnchor="middle">
            MAX SWING RADIUS: {m.leafWIn.toFixed(1)}&quot;
          </text>

          {/* Side Section View */}
          <text x={planX} y={208} fontSize="12" fontWeight="bold" fill="#0f172a">
            SIDE SECTION (POST &amp; CLEARANCE)
          </text>
          <rect x={planX + 35} y={224} width={16} height={82} fill="#cbd5e1" stroke="#0f172a" />
          <line x1={planX + 10} y1={282} x2={planX + 95} y2={282} stroke="#475569" strokeDasharray="4,2" />
          <text x={planX + 64} y={248} fontSize="9" fill="#0f172a">
            GROUND GAP: {m.groundGapIn}&quot;
          </text>
          <text x={planX + 64} y={298} fontSize="9" fill="#0f172a">
            EMBED: 24&quot; CONCRETE (EST.)
          </text>
        </svg>
      </div>

      {/* Extra Models Roster (with remove buttons) */}
      {extraModels.length > 0 && (
        <div className="rounded-lg border border-[#bfdbfe] bg-[#eff6ff] p-3 space-y-2">
          <p className="font-display uppercase text-xs tracking-[0.08em] text-[#1e3a8a] m-0">
            Additional Models on Multi-Model Sheet ({extraModels.length})
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {extraModels.map((em) => (
              <div
                key={em.id}
                className="flex items-center justify-between gap-2 bg-white border border-[#cbd5e1] rounded-md px-3 py-2 text-xs"
              >
                <div>
                  <strong className="text-[#1d4ed8]">[{em.balloonTag}]</strong>{' '}
                  <strong className="text-[#0f172a]">{em.label}</strong>
                  <span className="block text-[11px] text-[#475569] tabular-nums">
                    {em.widthIn}&quot; W × {em.heightIn}&quot; H × {em.depthIn}&quot; D · {em.notes}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveExtraModel(em.id)}
                  aria-label={`Remove ${em.balloonTag}`}
                  className="p-1.5 rounded text-[#b91c1c] hover:bg-[#fee2e2] cursor-pointer no-print"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Technical Drawing Description */}
      <div>
        <h3 className="font-display uppercase tracking-[0.06em] text-sm text-[#0f172a] border-b border-[#cbd5e1] pb-1 mb-2">
          Technical Drawing Description (Shop &amp; Submittal Notes)
        </h3>
        <textarea
          value={specOverride ?? autoDescription}
          onChange={(e) => setSpecOverride(e.target.value)}
          rows={6}
          className="w-full p-2.5 rounded border border-[#94a3b8] bg-white text-[#0f172a] text-xs font-mono leading-relaxed"
        />
        {specOverride !== null && (
          <button
            type="button"
            onClick={() => setSpecOverride(null)}
            className="mt-1 text-[11px] text-[#1d4ed8] underline bg-transparent border-0 cursor-pointer no-print"
          >
            Reset to auto-synced spec text
          </button>
        )}
      </div>

      {/* Ballooned Cut List & BOM Table */}
      <div>
        <h3 className="font-display uppercase tracking-[0.06em] text-sm text-[#0f172a] border-b border-[#cbd5e1] pb-1 mb-2">
          Ballooned Material Cut List &amp; Bill of Materials (Model A — {PIECES[config.piece].label})
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-[#f1f5f9] border-b border-[#cbd5e1] text-left">
                <th className="p-2">Balloon</th>
                <th className="p-2">Part Description</th>
                <th className="p-2">Stock Material</th>
                <th className="p-2">Qty</th>
                <th className="p-2">Cut Length</th>
                <th className="p-2">Cut Note</th>
                <th className="p-2">Est. Wt (lb)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e2e8f0]">
              {m.bom.map((row) => (
                <tr key={row.id}>
                  <td className="p-2 font-bold">({row.id})</td>
                  <td className="p-2 font-semibold">{row.name}</td>
                  <td className="p-2">{row.spec}</td>
                  <td className="p-2 tabular-nums">{row.qty}</td>
                  <td className="p-2 tabular-nums">{row.lenIn.toFixed(2)}&quot;</td>
                  <td className="p-2 text-[#475569]">{row.note}</td>
                  <td className="p-2 tabular-nums">{row.wt.toFixed(1)}</td>
                </tr>
              ))}
              {plasmaPlateSummary?.enabled && (
                <tr className="bg-[#fff7ed]">
                  <td className="p-2 font-bold">(P1)</td>
                  <td className="p-2 font-semibold">
                    Plasma Cut Steel Plate — {plasmaPlateSummary.label || 'Custom Cutout'}
                  </td>
                  <td className="p-2">{plasmaPlateSummary.thicknessIn}&quot; Steel Plate</td>
                  <td className="p-2 tabular-nums">1 plate</td>
                  <td className="p-2 tabular-nums">
                    {plasmaPlateSummary.widthIn.toFixed(2)}&quot; × {plasmaPlateSummary.heightIn.toFixed(2)}&quot;
                  </td>
                  <td className="p-2 text-[#9a3412]">
                    Kerf &amp; min bridge NEEDING RAY&apos;S MEASUREMENT
                    {plasmaPlateSummary.islandCount > 0
                      ? ` · ${plasmaPlateSummary.islandCount} floating island(s)`
                      : ''}
                  </td>
                  <td className="p-2 tabular-nums">—</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs font-semibold text-[#1e293b]">
          RAW BAR STOCK (2&quot;×2&quot;×11ga Sq. Tube): Pull {m.sticksNeeded} × 20-ft stick(s) (includes {m.sawKerfIn}&quot; saw kerf estimate).
        </p>

        {/* Cut List sections for any additional models added via "Add model" */}
        {extraModels.map((em) => {
          const mockCfg: ConfiguratorState = {
            ...config,
            hasPiece: true,
            piece: em.piece,
            width: em.widthIn / 12,
            height: em.heightIn / 12,
            depth: em.depthIn / 12,
          };
          const subCut = buildDetailedCutList(mockCfg);
          return (
            <div key={em.id} className="mt-4 pt-3 border-t border-[#cbd5e1]">
              <h4 className="font-display uppercase text-xs text-[#1e3a8a] mb-1.5">
                {em.balloonTag} Cut List — {em.label} ({em.widthIn}&quot; W × {em.heightIn}&quot; H)
              </h4>
              {em.kind !== 'studio' ? (
                <p className="text-xs text-[#475569] m-0">
                  Imported {em.kind.toUpperCase()} file ({em.fileName}) · Extents: {em.widthIn}&quot; W × {em.heightIn}&quot; H × {em.depthIn}&quot; D.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-[11px]">
                    <thead>
                      <tr className="bg-[#f8fafc] border-b border-[#cbd5e1] text-left">
                        <th className="p-1.5">Tag</th>
                        <th className="p-1.5">Part</th>
                        <th className="p-1.5">Stock Profile</th>
                        <th className="p-1.5">Qty</th>
                        <th className="p-1.5">Cut Length</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e2e8f0]">
                      {subCut.items.slice(0, 6).map((item) => (
                        <tr key={item.tag}>
                          <td className="p-1.5 font-bold">({em.balloonTag}-{item.tag})</td>
                          <td className="p-1.5">{item.part}</td>
                          <td className="p-1.5">{item.stockProfile}</td>
                          <td className="p-1.5 tabular-nums">{item.qty}</td>
                          <td className="p-1.5 tabular-nums">{item.cutLength}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* ASME-style Title Block */}
      <div className="grid grid-cols-2 sm:grid-cols-4 border-2 border-[#0f172a] text-xs">
        <div className="p-2.5 border-r border-b sm:border-b-0 border-[#cbd5e1]">
          <span className="block text-[10px] uppercase text-[#64748b] font-semibold">Company / Shop</span>
          <strong>Ray&apos;s Ironworks · Reno / Tahoe</strong>
        </div>
        <div className="p-2.5 sm:border-r border-b sm:border-b-0 border-[#cbd5e1]">
          <span className="block text-[10px] uppercase text-[#64748b] font-semibold">Project / Job</span>
          <strong>{jobName}</strong>
        </div>
        <div className="p-2.5 border-r border-[#cbd5e1]">
          <span className="block text-[10px] uppercase text-[#64748b] font-semibold">Total Est. Weight</span>
          <strong>{m.totalWtLbs.toFixed(0)} lbs ({m.perLeafWtLbs.toFixed(0)} lbs/leaf)</strong>
        </div>
        <div className="p-2.5">
          <span className="block text-[10px] uppercase text-[#64748b] font-semibold">Concept Compliance Note</span>
          <strong>{m.ircPass ? 'IRC 4" Sphere PASS (est.)' : 'EXCEEDS 4" GAP — adjust'}</strong>
        </div>
      </div>

      <IsometricDrawingModal
        isOpen={showIsoModal}
        onClose={() => setShowIsoModal(false)}
        config={config}
        plasmaProps={
          !config.hasPiece && plasmaPlateSummary?.enabled
            ? {
                plateWidthIn: plasmaPlateSummary.widthIn,
                plateHeightIn: plasmaPlateSummary.heightIn,
                plateThicknessIn: plasmaPlateSummary.thicknessIn,
              }
            : null
        }
        title={`Technical Drawings & Spec — ${
          !config.hasPiece && plasmaPlateSummary?.enabled
            ? 'Plasma Cut Steel Plate'
            : PIECES[config.piece].label
        }`}
      />
    </div>
  );
}
