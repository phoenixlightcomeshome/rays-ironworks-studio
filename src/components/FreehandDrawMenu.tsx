import {
  PenTool,
  Minus,
  Circle,
  Square,
  Eraser,
  Undo2,
  Redo2,
  Trash2,
  Flame,
  Highlighter,
} from 'lucide-react';

export type FreehandDrawTool =
  | 'pen'
  | 'marker'
  | 'eraser'
  | 'line'
  | 'circle'
  | 'rectangle';

export interface FreehandDrawMenuProps {
  activeTool: FreehandDrawTool;
  onChangeTool: (tool: FreehandDrawTool) => void;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  onClear?: () => void;
  // Plasma or Sheet mode
  mode?: 'plasma' | 'blueprint';
  // Cut width / Line width
  strokeWidthIn?: number;
  strokeWidthPx?: number;
  onChangeStrokeWidthIn?: (widthIn: number) => void;
  onChangeStrokeWidthPx?: (widthPx: number) => void;
  // Blueprint annotation colors
  activeColor?: string;
  onChangeColor?: (color: string) => void;
  // Fill closed shapes
  fillClosed?: boolean;
  onChangeFillClosed?: (fill: boolean) => void;
  // Auto-bridge islands (plasma)
  bridgeIslands?: boolean;
  onChangeBridgeIslands?: (bridge: boolean) => void;
  // Helper smoothing / close-shape
  onCloseShape?: () => void;
  onSmooth?: () => void;
  strokeCount?: number;
}

const BLUEPRINT_PALETTE = [
  { id: '#e8a317', name: 'Ray Gold / Torch Amber' },
  { id: '#ffffff', name: 'Drafting White' },
  { id: '#38bdf8', name: 'Cyan Alignment' },
  { id: '#ef4444', name: 'Red Revision Callout' },
  { id: '#10b981', name: 'Emerald Dimension' },
];

export function FreehandDrawMenu({
  activeTool,
  onChangeTool,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  onClear,
  mode = 'plasma',
  strokeWidthIn = 0.25,
  strokeWidthPx = 3,
  onChangeStrokeWidthIn,
  onChangeStrokeWidthPx,
  activeColor = '#e8a317',
  onChangeColor,
  fillClosed = true,
  onChangeFillClosed,
  bridgeIslands = true,
  onChangeBridgeIslands,
  onCloseShape,
  onSmooth,
  strokeCount = 0,
}: FreehandDrawMenuProps) {
  const isPlasma = mode === 'plasma';

  return (
    <div className="rounded-lg border border-[#2a2a2e] bg-[#101014] p-2.5 space-y-2 text-xs shadow-md">
      {/* Top Bar: Tool Selector & Shape Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Draw Tools: Pen, Marker, Eraser, Line, Circle, Rectangle */}
        <div className="flex flex-wrap items-center gap-1">
          {/* Pen */}
          <button
            type="button"
            onClick={() => onChangeTool('pen')}
            title={isPlasma ? 'Pen: Fine continuous torch cut' : 'Pen: Fine freehand annotation'}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold cursor-pointer transition-colors ${
              activeTool === 'pen'
                ? isPlasma
                  ? 'bg-[#f59e0b] text-[#141210] font-bold shadow'
                  : 'bg-[#e8a317] text-[#141210] font-bold shadow'
                : 'bg-[#18181b] text-[#cfc9bf] border border-[#2a2a2e] hover:border-[#f59e0b]'
            }`}
          >
            {isPlasma ? <Flame className="w-3.5 h-3.5" aria-hidden="true" /> : <PenTool className="w-3.5 h-3.5" aria-hidden="true" />}
            Pen
          </button>

          {/* Marker */}
          <button
            type="button"
            onClick={() => onChangeTool('marker')}
            title={isPlasma ? 'Marker: Broad kerf torch cut swath' : 'Marker: Semi-transparent highlighter'}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold cursor-pointer transition-colors ${
              activeTool === 'marker'
                ? 'bg-[#fbbf24] text-[#141210] font-bold shadow'
                : 'bg-[#18181b] text-[#cfc9bf] border border-[#2a2a2e] hover:border-[#fbbf24]'
            }`}
          >
            <Highlighter className="w-3.5 h-3.5" aria-hidden="true" />
            Marker
          </button>

          {/* Eraser */}
          <button
            type="button"
            onClick={() => onChangeTool('eraser')}
            title={isPlasma ? 'Eraser: Restore solid steel plate' : 'Eraser: Remove strokes & annotations'}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold cursor-pointer transition-colors ${
              activeTool === 'eraser'
                ? 'bg-slate-300 text-slate-900 font-bold shadow'
                : 'bg-[#18181b] text-[#cfc9bf] border border-[#2a2a2e] hover:border-slate-400'
            }`}
          >
            <Eraser className="w-3.5 h-3.5" aria-hidden="true" />
            Eraser
          </button>

          <span className="w-px h-5 bg-[#2a2a2e] mx-0.5" />

          {/* Straight Line */}
          <button
            type="button"
            onClick={() => onChangeTool('line')}
            title="Straight line: drag from start to end"
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold cursor-pointer transition-colors ${
              activeTool === 'line'
                ? 'bg-[#38bdf8] text-[#081827] font-bold shadow'
                : 'bg-[#18181b] text-[#cfc9bf] border border-[#2a2a2e] hover:border-[#38bdf8]'
            }`}
          >
            <Minus className="w-3.5 h-3.5 rotate-45" aria-hidden="true" />
            Straight Line
          </button>

          {/* Circle */}
          <button
            type="button"
            onClick={() => onChangeTool('circle')}
            title="Circle: drag radius from center"
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold cursor-pointer transition-colors ${
              activeTool === 'circle'
                ? 'bg-[#38bdf8] text-[#081827] font-bold shadow'
                : 'bg-[#18181b] text-[#cfc9bf] border border-[#2a2a2e] hover:border-[#38bdf8]'
            }`}
          >
            <Circle className="w-3.5 h-3.5" aria-hidden="true" />
            Circle
          </button>

          {/* Rectangle */}
          <button
            type="button"
            onClick={() => onChangeTool('rectangle')}
            title="Rectangle: drag corner to corner"
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold cursor-pointer transition-colors ${
              activeTool === 'rectangle'
                ? 'bg-[#38bdf8] text-[#081827] font-bold shadow'
                : 'bg-[#18181b] text-[#cfc9bf] border border-[#2a2a2e] hover:border-[#38bdf8]'
            }`}
          >
            <Square className="w-3.5 h-3.5" aria-hidden="true" />
            Rectangle
          </button>
        </div>

        {/* Action Controls: Undo, Redo, Clear */}
        <div className="flex items-center gap-1">
          {onCloseShape && (
            <button
              type="button"
              onClick={onCloseShape}
              disabled={strokeCount === 0}
              title="Close shape: loops last stroke back to start point"
              className="px-2 py-1 rounded bg-[#201e18] hover:bg-[#2e2a20] text-[#e8a317] border border-[#c9883d]/50 text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Close Shape
            </button>
          )}

          {onSmooth && (
            <button
              type="button"
              onClick={onSmooth}
              disabled={strokeCount === 0}
              title="Smooth strokes with Laplacian curve smoothing"
              className="px-2 py-1 rounded bg-[#18181b] hover:bg-[#242428] text-[#cfc9bf] border border-[#2a2a2e] text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Smooth
            </button>
          )}

          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo last stroke or shape"
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#18181b] hover:bg-[#242428] text-[#cfc9bf] border border-[#2a2a2e] text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
            Undo
          </button>

          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title="Redo previous stroke or shape"
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#18181b] hover:bg-[#242428] text-[#cfc9bf] border border-[#2a2a2e] text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Redo2 className="w-3.5 h-3.5" aria-hidden="true" />
            Redo
          </button>

          <button
            type="button"
            onClick={onClear}
            disabled={strokeCount === 0}
            title="Clear all strokes"
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#18181b] hover:bg-[#242428] text-rose-300 border border-[#2a2a2e] text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            Clear
          </button>
        </div>
      </div>

      {/* Secondary Bar: Widths, Colors, Toggles */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1.5 border-t border-[#222226] text-[11px] text-[#cfc9bf]">
        {/* Stroke / Cut Width */}
        {isPlasma && onChangeStrokeWidthIn ? (
          <div className="flex items-center gap-1.5">
            <span className="text-[#8e98a5]">Cut Width:</span>
            {[
              { w: 0.125, label: '1/8" (3.2 mm)' },
              { w: 0.25, label: '1/4" (6.4 mm)' },
              { w: 0.5, label: '1/2" (12.7 mm)' },
              { w: 0.75, label: '3/4" (19 mm)' },
            ].map((cw) => (
              <button
                key={cw.w}
                type="button"
                onClick={() => onChangeStrokeWidthIn(cw.w)}
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono cursor-pointer ${
                  Math.abs(strokeWidthIn - cw.w) < 0.01
                    ? 'bg-[#c9883d] text-[#141210] font-bold'
                    : 'bg-[#18181b] text-[#cfc9bf] border border-[#2a2a2e]'
                }`}
              >
                {cw.label}
              </button>
            ))}
          </div>
        ) : onChangeStrokeWidthPx ? (
          <div className="flex items-center gap-1.5">
            <span className="text-[#8e98a5]">Pen Width:</span>
            {[
              { px: 2, label: 'Fine (2px)' },
              { px: 4, label: 'Medium (4px)' },
              { px: 8, label: 'Thick (8px)' },
            ].map((w) => (
              <button
                key={w.px}
                type="button"
                onClick={() => onChangeStrokeWidthPx(w.px)}
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono cursor-pointer ${
                  strokeWidthPx === w.px
                    ? 'bg-[#e8a317] text-[#141210] font-bold'
                    : 'bg-[#18181b] text-[#cfc9bf] border border-[#2a2a2e]'
                }`}
              >
                {w.label}
              </button>
            ))}
          </div>
        ) : null}

        {/* Blueprint Color Palette */}
        {!isPlasma && onChangeColor && (
          <div className="flex items-center gap-1.5">
            <span className="text-[#8e98a5]">Annotation Color:</span>
            <div className="flex items-center gap-1">
              {BLUEPRINT_PALETTE.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onChangeColor(c.id)}
                  title={c.name}
                  style={{ backgroundColor: c.id }}
                  className={`w-4 h-4 rounded-full border cursor-pointer transition-transform ${
                    activeColor === c.id
                      ? 'scale-125 border-white ring-2 ring-white/40'
                      : 'border-black/60 hover:scale-110'
                  }`}
                />
              ))}
            </div>
          </div>
        )}

        {/* Checkbox Options */}
        <div className="flex flex-wrap items-center gap-3">
          {onChangeFillClosed && (
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={fillClosed}
                onChange={(e) => onChangeFillClosed(e.target.checked)}
                className="w-3.5 h-3.5 accent-[#f59e0b]"
              />
              <span>Fill closed shapes (interior void)</span>
            </label>
          )}

          {isPlasma && onChangeBridgeIslands && (
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={bridgeIslands}
                onChange={(e) => onChangeBridgeIslands(e.target.checked)}
                className="w-3.5 h-3.5 accent-[#e8a317]"
              />
              <span>Stencil-bridge islands (ties cores to plate)</span>
            </label>
          )}
        </div>
      </div>
    </div>
  );
}
