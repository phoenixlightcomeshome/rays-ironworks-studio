import { ChangeEvent, useRef, useState } from 'react';
import { Plus, Trash2, Upload, Box } from 'lucide-react';
import { DRAWING_SPECS, DrawingTabSpec } from '../data/ironworksData';
import { INITIAL_CONFIG, PIECES, PieceType, ConfiguratorState } from '../types/configurator';
import { buildDetailedCutList } from '../utils/blueprintRenderer';
import { PlasmaCutAnalysis } from '../utils/plasmaCutGeometry';
import { PlasmaPlateShape, PlasmaPlateShapeParams } from '../cad/plateShapes';
import { PlasmaTechnicalDrawingSheet } from './PlasmaTechnicalDrawingSheet';
import { IsometricDrawingModal } from './IsometricDrawingModal';
import { ShopMeasurementTools } from './ShopMeasurementTools';

interface TechnicalDrawingsProps {
  activeTab: DrawingTabSpec['id'];
  onChangeTab: (id: DrawingTabSpec['id']) => void;
  onStartQuote: (quoteType: string) => void;
  plasmaPlateProps?: {
    plateWidthIn: number;
    plateHeightIn: number;
    plateThicknessIn: number;
    plateShape?: PlasmaPlateShape;
    plateShapeParams?: PlasmaPlateShapeParams;
    plasmaAnalysis?: PlasmaCutAnalysis | null;
    onDownloadDxf?: () => void;
  };
  config?: ConfiguratorState;
}

interface SheetDraftModel {
  id: string;
  tag: string;
  kind: 'studio' | 'stl' | 'dxf';
  piece: PieceType;
  label: string;
  widthFt: number;
  heightFt: number;
  depthFt: number;
  fileName?: string;
}

const DRAWING_TAB_TO_PIECE: Record<DrawingTabSpec['id'], PieceType> = {
  gate: 'gate',
  railing: 'railing',
  sculpture: 'sculpture-base',
  sign: 'sign-frame',
  patio: 'patio-cover',
  'plasma-plate': 'sign-frame',
};

function ElevationSvg({ id }: { id: DrawingTabSpec['id'] }) {
  if (id === 'gate') {
    return (
      <svg
        viewBox="0 0 420 270"
        role="img"
        aria-label="Technical drawing of a custom steel gate, front elevation with width and height dimensions"
        className="w-full h-auto bg-[#101012] border border-[#2a2a2e] rounded-lg"
      >
        <defs>
          <marker
            id="arr-gate"
            markerWidth="8"
            markerHeight="8"
            refX="4"
            refY="4"
            orient="auto"
          >
            <path d="M0,0 L8,4 L0,8 z" fill="#E8A317" />
          </marker>
        </defs>
        <line
          x1="60"
          y1="38"
          x2="360"
          y2="38"
          stroke="#E8A317"
          strokeWidth="1.5"
          markerStart="url(#arr-gate)"
          markerEnd="url(#arr-gate)"
        />
        <text
          x="210"
          y="28"
          fill="#E8A317"
          fontSize="13"
          textAnchor="middle"
          fontFamily="sans-serif"
        >
          WIDTH — tell us the opening
        </text>
        <line
          x1="388"
          y1="55"
          x2="388"
          y2="235"
          stroke="#E8A317"
          strokeWidth="1.5"
          markerStart="url(#arr-gate)"
          markerEnd="url(#arr-gate)"
        />
        <text
          x="402"
          y="150"
          fill="#E8A317"
          fontSize="13"
          textAnchor="middle"
          fontFamily="sans-serif"
          transform="rotate(90 402 150)"
        >
          HEIGHT
        </text>
        <rect
          x="55"
          y="55"
          width="14"
          height="180"
          fill="#3a3f46"
          stroke="#C9883D"
        />
        <rect
          x="351"
          y="55"
          width="14"
          height="180"
          fill="#3a3f46"
          stroke="#C9883D"
        />
        <rect
          x="55"
          y="55"
          width="310"
          height="12"
          fill="#3a3f46"
          stroke="#C9883D"
        />
        <rect
          x="55"
          y="223"
          width="310"
          height="12"
          fill="#3a3f46"
          stroke="#C9883D"
        />
        <g stroke="#8a8f98" strokeWidth="5">
          <line x1="95" y1="67" x2="95" y2="223" />
          <line x1="125" y1="67" x2="125" y2="223" />
          <line x1="155" y1="67" x2="155" y2="223" />
          <line x1="185" y1="67" x2="185" y2="223" />
          <line x1="215" y1="67" x2="215" y2="223" />
          <line x1="245" y1="67" x2="245" y2="223" />
          <line x1="275" y1="67" x2="275" y2="223" />
          <line x1="305" y1="67" x2="305" y2="223" />
          <line x1="335" y1="67" x2="335" y2="223" />
        </g>
        <text x="62" y="252" fill="#a8a29a" fontSize="12" fontFamily="sans-serif">
          Steel posts
        </text>
        <text
          x="210"
          y="252"
          fill="#a8a29a"
          fontSize="12"
          textAnchor="middle"
          fontFamily="sans-serif"
        >
          Frame + vertical slats
        </text>
      </svg>
    );
  }

  if (id === 'railing') {
    return (
      <svg
        viewBox="0 0 420 220"
        role="img"
        aria-label="Technical drawing of a railing run, front elevation with length and height dimensions"
        className="w-full h-auto bg-[#101012] border border-[#2a2a2e] rounded-lg"
      >
        <defs>
          <marker
            id="arr-rail"
            markerWidth="8"
            markerHeight="8"
            refX="4"
            refY="4"
            orient="auto"
          >
            <path d="M0,0 L8,4 L0,8 z" fill="#E8A317" />
          </marker>
        </defs>
        <line
          x1="30"
          y1="30"
          x2="390"
          y2="30"
          stroke="#E8A317"
          strokeWidth="1.5"
          markerStart="url(#arr-rail)"
          markerEnd="url(#arr-rail)"
        />
        <text
          x="210"
          y="20"
          fill="#E8A317"
          fontSize="13"
          textAnchor="middle"
          fontFamily="sans-serif"
        >
          RUN LENGTH — total feet of railing
        </text>
        <line
          x1="404"
          y1="50"
          x2="404"
          y2="170"
          stroke="#E8A317"
          strokeWidth="1.5"
          markerStart="url(#arr-rail)"
          markerEnd="url(#arr-rail)"
        />
        <text
          x="414"
          y="112"
          fill="#E8A317"
          fontSize="13"
          textAnchor="middle"
          fontFamily="sans-serif"
          transform="rotate(90 414 112)"
        >
          HEIGHT
        </text>
        <rect
          x="25"
          y="48"
          width="370"
          height="10"
          fill="#3a3f46"
          stroke="#C9883D"
        />
        <rect
          x="25"
          y="160"
          width="370"
          height="8"
          fill="#3a3f46"
          stroke="#C9883D"
        />
        <g stroke="#8a8f98" strokeWidth="4">
          {[55, 85, 115, 145, 175, 205, 235, 265, 295, 325, 355, 385].map(
            (x) => (
              <line key={x} x1={x} y1="58" x2={x} y2="160" />
            ),
          )}
        </g>
        <rect
          x="25"
          y="48"
          width="10"
          height="122"
          fill="#3a3f46"
          stroke="#C9883D"
        />
        <rect
          x="385"
          y="48"
          width="10"
          height="122"
          fill="#3a3f46"
          stroke="#C9883D"
        />
        <text x="30" y="196" fill="#a8a29a" fontSize="12" fontFamily="sans-serif">
          Top rail &middot; balusters &middot; posts
        </text>
        <text
          x="390"
          y="196"
          fill="#a8a29a"
          fontSize="12"
          textAnchor="end"
          fontFamily="sans-serif"
        >
          Stairs? Note the slope.
        </text>
      </svg>
    );
  }

  if (id === 'sculpture') {
    return (
      <svg
        viewBox="0 0 320 270"
        role="img"
        aria-label="Technical drawing of a sculpture on a base, with height dimension"
        className="w-full h-auto bg-[#101012] border border-[#2a2a2e] rounded-lg"
      >
        <defs>
          <marker
            id="arr-sc"
            markerWidth="8"
            markerHeight="8"
            refX="4"
            refY="4"
            orient="auto"
          >
            <path d="M0,0 L8,4 L0,8 z" fill="#E8A317" />
          </marker>
        </defs>
        <line
          x1="268"
          y1="30"
          x2="268"
          y2="210"
          stroke="#E8A317"
          strokeWidth="1.5"
          markerStart="url(#arr-sc)"
          markerEnd="url(#arr-sc)"
        />
        <text
          x="282"
          y="122"
          fill="#E8A317"
          fontSize="13"
          textAnchor="middle"
          fontFamily="sans-serif"
          transform="rotate(90 282 122)"
        >
          HEIGHT
        </text>
        <rect
          x="90"
          y="210"
          width="140"
          height="16"
          fill="#3a3f46"
          stroke="#C9883D"
        />
        <rect
          x="100"
          y="226"
          width="120"
          height="10"
          fill="#3a3f46"
          stroke="#C9883D"
        />
        <path
          d="M160 210 C 150 160, 120 150, 105 110 C 95 85, 110 70, 130 80 C 120 60, 135 40, 155 55 C 160 35, 175 30, 180 50 C 195 40, 205 60, 195 75 C 215 70, 225 90, 210 105 C 225 125, 200 150, 185 165 C 175 180, 168 195, 160 210 Z"
          fill="#8a8f98"
          stroke="#C9883D"
          strokeWidth="1.5"
        />
        <text
          x="160"
          y="258"
          fill="#a8a29a"
          fontSize="12"
          textAnchor="middle"
          fontFamily="sans-serif"
        >
          Cast or forged form on a base
        </text>
      </svg>
    );
  }

  if (id === 'sign') {
    return (
      <svg
        viewBox="0 0 420 230"
        role="img"
        aria-label="Technical drawing of a monument sign, front elevation with width and height dimensions"
        className="w-full h-auto bg-[#101012] border border-[#2a2a2e] rounded-lg"
      >
        <defs>
          <marker
            id="arr-sign"
            markerWidth="8"
            markerHeight="8"
            refX="4"
            refY="4"
            orient="auto"
          >
            <path d="M0,0 L8,4 L0,8 z" fill="#E8A317" />
          </marker>
        </defs>
        <line
          x1="70"
          y1="28"
          x2="350"
          y2="28"
          stroke="#E8A317"
          strokeWidth="1.5"
          markerStart="url(#arr-sign)"
          markerEnd="url(#arr-sign)"
        />
        <text
          x="210"
          y="18"
          fill="#E8A317"
          fontSize="13"
          textAnchor="middle"
          fontFamily="sans-serif"
        >
          PANEL WIDTH
        </text>
        <line
          x1="382"
          y1="45"
          x2="382"
          y2="165"
          stroke="#E8A317"
          strokeWidth="1.5"
          markerStart="url(#arr-sign)"
          markerEnd="url(#arr-sign)"
        />
        <text
          x="396"
          y="108"
          fill="#E8A317"
          fontSize="13"
          textAnchor="middle"
          fontFamily="sans-serif"
          transform="rotate(90 396 108)"
        >
          HEIGHT
        </text>
        <rect
          x="70"
          y="45"
          width="280"
          height="120"
          fill="#3a3f46"
          stroke="#C9883D"
        />
        <rect
          x="90"
          y="65"
          width="240"
          height="80"
          fill="none"
          stroke="#8a8f98"
          strokeWidth="2"
        />
        <text
          x="210"
          y="112"
          fill="#F2EFE8"
          fontSize="20"
          textAnchor="middle"
          fontFamily="sans-serif"
        >
          YOUR NAME HERE
        </text>
        <rect
          x="90"
          y="165"
          width="12"
          height="45"
          fill="#3a3f46"
          stroke="#C9883D"
        />
        <rect
          x="318"
          y="165"
          width="12"
          height="45"
          fill="#3a3f46"
          stroke="#C9883D"
        />
        <text
          x="210"
          y="222"
          fill="#a8a29a"
          fontSize="12"
          textAnchor="middle"
          fontFamily="sans-serif"
        >
          Steel framework &middot; finished metal panels &middot; set in concrete
        </text>
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 420 230"
      role="img"
      aria-label="Technical drawing of a patio cover, side elevation with span and height dimensions"
      className="w-full h-auto bg-[#101012] border border-[#2a2a2e] rounded-lg"
    >
      <defs>
        <marker
          id="arr-patio"
          markerWidth="8"
          markerHeight="8"
          refX="4"
          refY="4"
          orient="auto"
        >
          <path d="M0,0 L8,4 L0,8 z" fill="#E8A317" />
        </marker>
      </defs>
      <line
        x1="50"
        y1="30"
        x2="370"
        y2="30"
        stroke="#E8A317"
        strokeWidth="1.5"
        markerStart="url(#arr-patio)"
        markerEnd="url(#arr-patio)"
      />
      <text
        x="210"
        y="20"
        fill="#E8A317"
        fontSize="13"
        textAnchor="middle"
        fontFamily="sans-serif"
      >
        SPAN — how far it reaches
      </text>
      <line
        x1="396"
        y1="60"
        x2="396"
        y2="190"
        stroke="#E8A317"
        strokeWidth="1.5"
        markerStart="url(#arr-patio)"
        markerEnd="url(#arr-patio)"
      />
      <text
        x="408"
        y="128"
        fill="#E8A317"
        fontSize="13"
        textAnchor="middle"
        fontFamily="sans-serif"
        transform="rotate(90 408 128)"
      >
        HEIGHT
      </text>
      <polygon
        points="40,70 380,50 380,66 40,86"
        fill="#3a3f46"
        stroke="#C9883D"
      />
      <g stroke="#8a8f98" strokeWidth="4">
        <line x1="60" y1="84" x2="150" y2="80" />
        <line x1="150" y1="80" x2="240" y2="76" />
        <line x1="240" y1="76" x2="330" y2="72" />
      </g>
      <rect
        x="55"
        y="86"
        width="12"
        height="104"
        fill="#3a3f46"
        stroke="#C9883D"
      />
      <rect
        x="200"
        y="78"
        width="12"
        height="112"
        fill="#3a3f46"
        stroke="#C9883D"
      />
      <rect
        x="345"
        y="70"
        width="12"
        height="120"
        fill="#3a3f46"
        stroke="#C9883D"
      />
      <line
        x1="40"
        y1="190"
        x2="380"
        y2="190"
        stroke="#a8a29a"
        strokeWidth="1.5"
      />
      <text
        x="210"
        y="212"
        fill="#a8a29a"
        fontSize="12"
        textAnchor="middle"
        fontFamily="sans-serif"
      >
        Posts &middot; beams &middot; roof — attached or freestanding
      </text>
    </svg>
  );
}

export function TechnicalDrawings({
  activeTab,
  onChangeTab,
  onStartQuote,
  plasmaPlateProps,
  config,
}: TechnicalDrawingsProps) {
  const activeSpec =
    DRAWING_SPECS.find((s) => s.id === activeTab) || DRAWING_SPECS[0];
  const [extraSheetModels, setExtraSheetModels] = useState<SheetDraftModel[]>([]);
  const [addOpen, setAddOpen] = useState(false);
  const [newPiece, setNewPiece] = useState<PieceType>('railing');
  const [newLabel, setNewLabel] = useState('');
  const [newWidthFt, setNewWidthFt] = useState(8);
  const [newHeightFt, setNewHeightFt] = useState(3.5);
  const [importNotice, setImportNotice] = useState('');
  const [showIsoModal, setShowIsoModal] = useState(false);
  const importRef = useRef<HTMLInputElement | null>(null);

  const handleAddPieceToSheet = () => {
    const tag = `Model ${String.fromCharCode(66 + extraSheetModels.length)}`;
    setExtraSheetModels((prev) => [
      ...prev,
      {
        id: `td-model-${Date.now()}`,
        tag,
        kind: 'studio',
        piece: newPiece,
        label: newLabel.trim() || PIECES[newPiece].label,
        widthFt: Math.max(1, newWidthFt),
        heightFt: Math.max(1, newHeightFt),
        depthFt: 1,
      },
    ]);
    setAddOpen(false);
    setNewLabel('');
  };

  const handleImportModelToSheet = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    if (ext !== 'stl' && ext !== 'dxf') {
      setImportNotice(
        `"${file.name}" — This file type can't be shown or cut here — the app uses images for photos, STL/DXF for models, and exports DXF for the table.`,
      );
      return;
    }
    setImportNotice('');
    const tag = `Model ${String.fromCharCode(66 + extraSheetModels.length)}`;
    setExtraSheetModels((prev) => [
      ...prev,
      {
        id: `td-file-${Date.now()}`,
        tag,
        kind: ext === 'stl' ? 'stl' : 'dxf',
        piece: DRAWING_TAB_TO_PIECE[activeSpec.id],
        label: file.name,
        fileName: file.name,
        widthFt: 4,
        heightFt: 3,
        depthFt: 1,
      },
    ]);
  };

  return (
    <div className="mt-8 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-3">
        <div>
          <p className="font-display uppercase tracking-[0.2em] text-xs text-[#c9883d] mb-1">
            Measurement reference
          </p>
          <h3 className="text-xl sm:text-2xl text-[#f2efe8] m-0">
            How Each Project Type Is Drawn &amp; Measured
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="flex flex-wrap gap-1.5"
            role="tablist"
            aria-label="Project types"
          >
            {DRAWING_SPECS.map((spec) => {
              const active = spec.id === activeTab;
              return (
                <button
                  key={spec.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onChangeTab(spec.id)}
                  className={`font-display uppercase tracking-[0.06em] text-xs sm:text-sm px-3.5 py-1.5 rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#c9883d] text-[#141210] border-[#c9883d] font-semibold'
                      : 'bg-[#1c1c1f] text-[#cfc9bf] border-[#2a2a2e] hover:border-[#c9883d]/60'
                  }`}
                >
                  {spec.tabLabel}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setShowIsoModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0284c7] hover:bg-[#0369a1] text-white text-xs font-bold cursor-pointer shadow transition-colors"
          >
            <Box className="w-3.5 h-3.5" aria-hidden="true" />
            Isometric View / Print
          </button>
        </div>
      </div>

      {/* Measurement Suite for Technical Drawings */}
      <ShopMeasurementTools
        sectionTitle="Technical Drawings Precision Measuring Suite"
        currentWidthIn={activeSpec.id === 'plasma-plate' ? (plasmaPlateProps?.plateWidthIn ?? 24) : 96}
        currentHeightIn={activeSpec.id === 'plasma-plate' ? (plasmaPlateProps?.plateHeightIn ?? 12) : 42}
        currentThicknessIn={activeSpec.id === 'plasma-plate' ? (plasmaPlateProps?.plateThicknessIn ?? 0.1875) : 0.25}
      />

      {activeTab === 'plasma-plate' ? (
        <PlasmaTechnicalDrawingSheet
          plateWidthIn={plasmaPlateProps?.plateWidthIn ?? 24}
          plateHeightIn={plasmaPlateProps?.plateHeightIn ?? 12}
          plateThicknessIn={plasmaPlateProps?.plateThicknessIn ?? 0.1875}
          plateShape={plasmaPlateProps?.plateShape}
          plateShapeParams={plasmaPlateProps?.plateShapeParams}
          plasmaAnalysis={plasmaPlateProps?.plasmaAnalysis}
          onOpenIsometric={() => setShowIsoModal(true)}
          onDownloadDxf={plasmaPlateProps?.onDownloadDxf}
        />
      ) : (
        <div
          role="tabpanel"
          className="bg-[#1c1c1f] border border-[#2a2a2e] rounded-xl p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] gap-6 items-start"
        >
        <div className="space-y-3">
          <ElevationSvg id={activeSpec.id} />

          {/* Multi-Model Sheet Strip right below the primary drawing */}
          <div className="bg-[#141416] border border-[#2a2a2e] rounded-lg p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#e8a317]">
                Multi-Model Drafting Sheet (Model A + {extraSheetModels.length} additional)
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  ref={importRef}
                  type="file"
                  onChange={handleImportModelToSheet}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => setAddOpen((v) => !v)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#c9883d]/70 bg-[#1c1a16] hover:border-[#e8a317] text-xs font-semibold text-[#e8a317] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Add model
                </button>
                <button
                  type="button"
                  onClick={() => importRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#2a2a2e] bg-[#18181b] hover:border-[#c9883d] text-xs text-[#cfc9bf] cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  STL / DXF (All types)
                </button>
              </div>
            </div>
            {importNotice && (
              <p className="m-0 rounded border border-[#f59e0b]/60 bg-[#2a1808] px-2.5 py-1.5 text-xs text-[#fde68a]">
                {importNotice}
              </p>
            )}

            {addOpen && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-[#2a2a2e] text-xs">
                <select
                  value={newPiece}
                  onChange={(e) => setNewPiece(e.target.value as PieceType)}
                  className="px-2 py-1.5 rounded bg-[#101012] border border-[#2a2a2e] text-[#f2efe8]"
                >
                  {(Object.keys(PIECES) as PieceType[]).map((k) => (
                    <option key={k} value={k}>
                      {PIECES[k].label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Label (optional)"
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  className="px-2 py-1.5 rounded bg-[#101012] border border-[#2a2a2e] text-[#f2efe8]"
                />
                <input
                  type="number"
                  min={1}
                  step={0.5}
                  value={newWidthFt}
                  onChange={(e) => setNewWidthFt(Math.max(1, Number(e.target.value) || 4))}
                  aria-label="Additional model width in feet"
                  className="px-2 py-1.5 rounded bg-[#101012] border border-[#2a2a2e] text-[#f2efe8]"
                />
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    min={1}
                    step={0.5}
                    value={newHeightFt}
                    onChange={(e) => setNewHeightFt(Math.max(1, Number(e.target.value) || 3.5))}
                    aria-label="Additional model height in feet"
                    className="w-full px-2 py-1.5 rounded bg-[#101012] border border-[#2a2a2e] text-[#f2efe8]"
                  />
                  <button
                    type="button"
                    onClick={handleAddPieceToSheet}
                    className="px-2.5 py-1.5 rounded bg-[#c9883d] text-[#141210] font-bold cursor-pointer shrink-0"
                  >
                    Add
                  </button>
                </div>
              </div>
            )}

            {extraSheetModels.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-[#2a2a2e]">
                {extraSheetModels.map((item) => {
                  const subCut = buildDetailedCutList({
                    ...INITIAL_CONFIG,
                    hasPiece: true,
                    piece: item.piece,
                    width: item.widthFt,
                    height: item.heightFt,
                    depth: item.depthFt,
                  });
                  return (
                    <div
                      key={item.id}
                      className="rounded border border-[#2a2a2e] bg-[#101012] p-2.5 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <strong className="text-[#e8a317]">
                          {item.tag} — {item.label} ({item.widthFt} ft × {item.heightFt} ft)
                        </strong>
                        <button
                          type="button"
                          onClick={() =>
                            setExtraSheetModels((prev) =>
                              prev.filter((x) => x.id !== item.id),
                            )
                          }
                          aria-label={`Remove ${item.tag}`}
                          className="text-[#fca5a5] hover:text-white cursor-pointer bg-transparent border-0 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <p className="text-[11px] text-[#a8a29a] m-0">
                        {item.kind !== 'studio'
                          ? `Imported ${item.kind.toUpperCase()} (${item.fileName}) · Ready on sheet alongside Model A`
                          : `Cut list: ${subCut.items.length} line items · ${subCut.totals.linearFeet} linear ft (~${subCut.totals.estimated20FtSticks} × 20' sticks)`}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div>
          <h4 className="font-display uppercase text-xl text-[#e8a317] mb-2">
            {activeSpec.title}
          </h4>
          <p className="text-[#d5cfc5] mb-3">{activeSpec.summary}</p>
          <ul className="list-disc pl-5 space-y-1.5 text-[#d5cfc5] mb-5">
            {activeSpec.bullets.map((b) => (
              <li key={b.lead}>
                <strong className="text-[#f2efe8]">{b.lead}</strong> {b.text}
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => onStartQuote(activeSpec.quoteType)}
            className="px-4 py-2.5 rounded-lg bg-[#c9883d] hover:bg-[#e8a317] text-[#141210] font-bold text-sm transition-colors cursor-pointer"
          >
            {activeSpec.buttonLabel}
          </button>
        </div>
      </div>
      )}

      {/* Isometric View / Print Modal */}
      <IsometricDrawingModal
        isOpen={showIsoModal}
        onClose={() => setShowIsoModal(false)}
        config={config}
        plasmaProps={
          activeTab === 'plasma-plate'
            ? {
                plateWidthIn: plasmaPlateProps?.plateWidthIn ?? 24,
                plateHeightIn: plasmaPlateProps?.plateHeightIn ?? 12,
                plateThicknessIn: plasmaPlateProps?.plateThicknessIn ?? 0.1875,
                plateShape: plasmaPlateProps?.plateShape,
                plateShapeParams: plasmaPlateProps?.plateShapeParams,
                plasmaAnalysis: plasmaPlateProps?.plasmaAnalysis,
              }
            : null
        }
        title={`Technical Drawing — ${activeSpec.title}`}
      />
    </div>
  );
}
