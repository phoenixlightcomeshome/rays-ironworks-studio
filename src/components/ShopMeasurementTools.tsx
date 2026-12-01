import { useState, useId } from 'react';
import {
  Ruler,
  Maximize2,
  Compass,
  Crosshair,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Check,
} from 'lucide-react';

export type MeasurementToolType = 'tape' | 'calipers' | 'angle' | 'level' | null;

export type MeasurementTrustStatus =
  | 'SPECIFIED BY RAY'
  | 'MEASURED ON BENCH'
  | 'MEASURED ON SITE'
  | 'SOURCED STOCK GAUGE'
  | "NEEDING RAY'S MEASUREMENT";

export interface ShopMeasurementToolsProps {
  currentWidthIn?: number;
  currentHeightIn?: number;
  currentDepthIn?: number;
  currentThicknessIn?: number;
  onApplyWidthIn?: (widthIn: number) => void;
  onApplyHeightIn?: (heightIn: number) => void;
  onApplyThicknessIn?: (thicknessIn: number) => void;
  sectionTitle?: string;
  defaultTool?: MeasurementToolType;
  compact?: boolean;
}

const STOCK_THICKNESS_PRESETS: Array<{
  value: number;
  fraction: string;
  gaugeName: string;
  mm: number;
}> = [
  { value: 0.125, fraction: '1/8"', gaugeName: '11 Gauge', mm: 3.18 },
  { value: 0.1875, fraction: '3/16"', gaugeName: '7 Gauge', mm: 4.76 },
  { value: 0.25, fraction: '1/4"', gaugeName: '1/4" Plate', mm: 6.35 },
  { value: 0.375, fraction: '3/8"', gaugeName: '3/8" Plate', mm: 9.53 },
  { value: 0.5, fraction: '1/2"', gaugeName: '1/2" Plate', mm: 12.7 },
  { value: 0.75, fraction: '3/4"', gaugeName: '3/4" Plate', mm: 19.05 },
  { value: 1.0, fraction: '1"', gaugeName: '1" Plate', mm: 25.4 },
  { value: 1.5, fraction: '1-1/2"', gaugeName: '1-1/2" Tube/Post', mm: 38.1 },
  { value: 2.0, fraction: '2"', gaugeName: '2" Square Tube', mm: 50.8 },
];

const STANDARD_IRON_ANGLES: Array<{
  degrees: number;
  label: string;
  useCase: string;
}> = [
  { degrees: 90.0, label: '90.0°', useCase: 'Square / Plumb Frame' },
  { degrees: 45.0, label: '45.0°', useCase: 'Miter Joint' },
  { degrees: 34.0, label: '34.0°', useCase: 'Standard Stair Handrail' },
  { degrees: 30.0, label: '30.0°', useCase: 'Cross-Brace' },
  { degrees: 60.0, label: '60.0°', useCase: 'Truss Web' },
  { degrees: 4.8, label: '4.8° (1:12)', useCase: 'ADA Ramp Slope' },
];

export function ShopMeasurementTools({
  currentWidthIn = 24,
  currentHeightIn = 12,
  currentDepthIn = 1,
  currentThicknessIn = 0.25,
  onApplyWidthIn,
  onApplyHeightIn,
  onApplyThicknessIn,
  sectionTitle = 'Shop Precision Tools',
  defaultTool = null,
  compact = false,
}: ShopMeasurementToolsProps) {
  const [activeTool, setActiveTool] = useState<MeasurementToolType>(defaultTool);
  const baseId = useId();

  // Tape Measure state
  const [tapeInches, setTapeInches] = useState<number>(currentWidthIn);
  const [tapeTrust, setTapeTrust] =
    useState<MeasurementTrustStatus>('SPECIFIED BY RAY');

  // Calipers state
  const [caliperInches, setCaliperInches] = useState<number>(currentThicknessIn);
  const [caliperTrust, setCaliperTrust] =
    useState<MeasurementTrustStatus>('SOURCED STOCK GAUGE');

  // Angle Finder state
  const [angleDegrees, setAngleDegrees] = useState<number>(90.0);
  const [angleTrust, setAngleTrust] =
    useState<MeasurementTrustStatus>('SPECIFIED BY RAY');

  // Level state
  const [levelDegrees, setLevelDegrees] = useState<number>(0.0);
  const [levelMode, setLevelMode] = useState<'horizontal' | 'vertical'>('horizontal');

  // Tape helpers (reduce fractions to lowest terms)
  const tapeMm = (tapeInches * 25.4).toFixed(1);
  const rawWhole = Math.floor(tapeInches);
  const fracRemainder = tapeInches - rawWhole;
  const rawSixteenths = Math.round(fracRemainder * 16);
  const wholeInches = rawSixteenths >= 16 ? rawWhole + 1 : rawWhole;
  const remSixteenths = rawSixteenths >= 16 ? 0 : rawSixteenths;
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const fracDiv = remSixteenths > 0 ? gcd(remSixteenths, 16) : 1;
  const reducedFrac =
    remSixteenths > 0 ? `${remSixteenths / fracDiv}/${16 / fracDiv}` : '';

  // Caliper helpers
  const caliperMm = (caliperInches * 25.4).toFixed(2);
  const caliperThousandths = caliperInches.toFixed(3);

  // Angle helpers (avoid tan(90°) overflow)
  const complementaryAngle = Math.abs(90.0 - angleDegrees).toFixed(1);
  const radians = (angleDegrees * Math.PI) / 180;
  const isVerticalAngle = Math.abs(angleDegrees - 90) < 0.05 || Math.abs(Math.cos(radians)) < 1e-4;
  const slopePitchText = isVerticalAngle
    ? 'Vertical'
    : `${Math.abs(Math.tan(radians) * 12).toFixed(2)}" : 12"`;

  // Level helpers
  const isLevel = Math.abs(levelDegrees) < 0.1;
  const levelPitchInFt = Math.abs(Math.tan((levelDegrees * Math.PI) / 180) * 12).toFixed(3);
  // Bubble offset for visualization (-40px to +40px)
  const bubbleOffset = Math.max(-42, Math.min(42, levelDegrees * 14));

  return (
    <div className="rounded-lg border border-[#333a44] bg-[#101318] text-[#e2ded5] shadow-lg overflow-hidden text-xs">
      {/* Header & Tool Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#222830] bg-[#141820] px-3 py-2">
        <div className="flex items-center gap-2">
          <span className="font-display uppercase tracking-wider text-[11px] font-bold text-[#e8a317]">
            {sectionTitle}
          </span>
          <span className="text-[10px] text-[#8e98a5] hidden sm:inline">
            Field-accurate · inches first, mm alongside
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setActiveTool(activeTool === 'tape' ? null : 'tape')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold transition-colors cursor-pointer ${
              activeTool === 'tape'
                ? 'bg-[#e8a317] text-[#121316] font-bold shadow'
                : 'bg-[#1b2028] text-[#c7cbd2] hover:bg-[#252c38] border border-[#2d3542]'
            }`}
          >
            <Ruler className="w-3.5 h-3.5" aria-hidden="true" />
            Tape Measure
          </button>

          <button
            type="button"
            onClick={() => setActiveTool(activeTool === 'calipers' ? null : 'calipers')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold transition-colors cursor-pointer ${
              activeTool === 'calipers'
                ? 'bg-[#38bdf8] text-[#081827] font-bold shadow'
                : 'bg-[#1b2028] text-[#c7cbd2] hover:bg-[#252c38] border border-[#2d3542]'
            }`}
          >
            <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
            Calipers
          </button>

          <button
            type="button"
            onClick={() => setActiveTool(activeTool === 'angle' ? null : 'angle')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold transition-colors cursor-pointer ${
              activeTool === 'angle'
                ? 'bg-[#f59e0b] text-[#141210] font-bold shadow'
                : 'bg-[#1b2028] text-[#c7cbd2] hover:bg-[#252c38] border border-[#2d3542]'
            }`}
          >
            <Compass className="w-3.5 h-3.5" aria-hidden="true" />
            Angle Finder
          </button>

          <button
            type="button"
            onClick={() => setActiveTool(activeTool === 'level' ? null : 'level')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold transition-colors cursor-pointer ${
              activeTool === 'level'
                ? 'bg-[#10b981] text-[#06241a] font-bold shadow'
                : 'bg-[#1b2028] text-[#c7cbd2] hover:bg-[#252c38] border border-[#2d3542]'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
            Spirit Level
          </button>
        </div>
      </div>

      {/* Active Tool Panel */}
      {activeTool === 'tape' && (
        <div className="p-3 space-y-2.5 bg-[#0e1116] border-b border-[#222830]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-white flex items-center gap-1.5 text-xs">
              <Ruler className="w-4 h-4 text-[#e8a317]" aria-hidden="true" />
              Shop &amp; Field Tape Measure (Length &amp; Span)
            </span>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#291f0c] text-[#fde68a] border border-[#e8a317]/50">
              {tapeTrust}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[1.2fr_1fr] gap-3 items-center">
            {/* Direct numeric inputs */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <label className="flex-1">
                  <span className="text-[10px] text-[#a0aab8] block">Inches (decimal):</span>
                  <div className="relative mt-0.5">
                    <input
                      type="number"
                      step={0.125}
                      min={0.5}
                      max={600}
                      value={tapeInches}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        if (!isNaN(val) && val > 0) setTapeInches(val);
                      }}
                      className="w-full px-2.5 py-1.5 pr-8 rounded bg-[#161a22] border border-[#303744] text-white font-mono text-sm focus:border-[#e8a317] focus:outline-none"
                    />
                    <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-[#889] pointer-events-none">
                      in
                    </span>
                  </div>
                </label>

                <label className="w-28">
                  <span className="text-[10px] text-[#a0aab8] block">Metric (mm):</span>
                  <div className="relative mt-0.5">
                    <input
                      type="number"
                      step={1}
                      min={10}
                      max={15240}
                      value={Math.round(tapeInches * 25.4)}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        if (!isNaN(val) && val > 0) setTapeInches(+(val / 25.4).toFixed(2));
                      }}
                      className="w-full px-2.5 py-1.5 pr-8 rounded bg-[#161a22] border border-[#303744] text-[#7dd3fc] font-mono text-sm focus:border-[#e8a317] focus:outline-none"
                    />
                    <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-[#889] pointer-events-none">
                      mm
                    </span>
                  </div>
                </label>
              </div>

              {/* Fractional readout bar */}
              <div className="flex items-center justify-between text-[11px] px-2 py-1 rounded bg-[#161a22] border border-[#222830]">
                <span className="text-[#9aa]">Fractional Readout:</span>
                <span className="font-mono text-white font-bold">
                  {reducedFrac
                    ? wholeInches > 0
                      ? `${wholeInches} ${reducedFrac}"`
                      : `${reducedFrac}"`
                    : `${wholeInches}"`}{' '}
                  (≈ {tapeMm} mm)
                </span>
              </div>
            </div>

            {/* Quick apply buttons to active piece / plate */}
            <div className="flex flex-col gap-1.5 justify-center">
              <span className="text-[10px] text-[#8e98a5]">Apply measured length:</span>
              <div className="flex flex-wrap gap-1.5">
                {onApplyWidthIn && (
                  <button
                    type="button"
                    onClick={() => {
                      onApplyWidthIn(tapeInches);
                      setTapeTrust('SPECIFIED BY RAY');
                    }}
                    className="px-2 py-1 rounded bg-[#1c222c] hover:bg-[#283240] text-[#e8a317] border border-[#e8a317]/50 text-xs font-semibold cursor-pointer"
                  >
                    Set Width ({tapeInches}&quot;)
                  </button>
                )}
                {onApplyHeightIn && (
                  <button
                    type="button"
                    onClick={() => {
                      onApplyHeightIn(tapeInches);
                      setTapeTrust('SPECIFIED BY RAY');
                    }}
                    className="px-2 py-1 rounded bg-[#1c222c] hover:bg-[#283240] text-[#e8a317] border border-[#e8a317]/50 text-xs font-semibold cursor-pointer"
                  >
                    Set Height ({tapeInches}&quot;)
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setTapeTrust('MEASURED ON SITE')}
                  className="px-2 py-1 rounded bg-[#18201a] hover:bg-[#223026] text-emerald-300 border border-emerald-600/50 text-xs font-semibold cursor-pointer"
                >
                  Mark Measured
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Calipers Panel */}
      {activeTool === 'calipers' && (
        <div className="p-3 space-y-2.5 bg-[#0e1116] border-b border-[#222830]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-white flex items-center gap-1.5 text-xs">
              <Maximize2 className="w-4 h-4 text-[#38bdf8]" aria-hidden="true" />
              Digital Calipers (Stock Thickness, Web Width &amp; Clearance)
            </span>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#0d2238] text-[#7dd3fc] border border-[#38bdf8]/50">
              {caliperTrust}
            </span>
          </div>

          {/* Caliper LCD simulation display */}
          <div className="rounded border border-[#1e3a5f] bg-[#091522] p-2.5 flex flex-wrap items-center justify-between gap-3 shadow-inner">
            <div className="flex items-baseline gap-2 font-mono">
              <span className="text-2xl font-black text-[#38bdf8] tracking-wider">
                {caliperThousandths}
              </span>
              <span className="text-xs text-[#7dd3fc]">in</span>
              <span className="text-slate-500">|</span>
              <span className="text-lg font-bold text-white tracking-wide">
                {caliperMm}
              </span>
              <span className="text-xs text-slate-400">mm</span>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="number"
                step={0.015625}
                min={0.02}
                max={6}
                value={caliperInches}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  if (!isNaN(val) && val > 0) setCaliperInches(val);
                }}
                className="w-24 px-2 py-1 rounded bg-[#122438] border border-[#2b4c74] text-white font-mono text-xs focus:outline-none"
              />
              {onApplyThicknessIn && (
                <button
                  type="button"
                  onClick={() => {
                    onApplyThicknessIn(caliperInches);
                    setCaliperTrust('MEASURED ON BENCH');
                  }}
                  className="px-2.5 py-1 rounded bg-[#38bdf8] text-[#081827] font-bold text-xs cursor-pointer shadow hover:bg-[#7dd3fc]"
                >
                  Apply Thickness
                </button>
              )}
            </div>
          </div>

          {/* Standard Plate/Stock Gauge Quick Selectors */}
          <div className="space-y-1">
            <span className="text-[10px] text-[#8e98a5] block">
              Standard Steel Plate &amp; Tube Stock Presets:
            </span>
            <div className="flex flex-wrap gap-1">
              {STOCK_THICKNESS_PRESETS.map((p) => {
                const isSelected = Math.abs(p.value - caliperInches) < 0.005;
                return (
                  <button
                    key={p.value}
                    type="button"
                    onClick={() => {
                      setCaliperInches(p.value);
                      setCaliperTrust('SOURCED STOCK GAUGE');
                      onApplyThicknessIn?.(p.value);
                    }}
                    className={`px-2 py-0.5 rounded text-[11px] font-mono cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[#38bdf8] text-[#081827] font-bold'
                        : 'bg-[#161a22] text-[#c7cbd2] border border-[#2d3542] hover:border-[#38bdf8]'
                    }`}
                  >
                    {p.fraction} ({p.mm} mm)
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Angle Finder Panel */}
      {activeTool === 'angle' && (
        <div className="p-3 space-y-2.5 bg-[#0e1116] border-b border-[#222830]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-white flex items-center gap-1.5 text-xs">
              <Compass className="w-4 h-4 text-[#f59e0b]" aria-hidden="true" />
              Digital Angle Finder &amp; Pitch Calculator
            </span>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#2a1d08] text-[#fde68a] border border-[#f59e0b]/50">
              {angleTrust}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[1.1fr_1fr] gap-3 items-center">
            {/* Digital angle readout */}
            <div className="flex items-baseline gap-3 p-2 rounded bg-[#161a22] border border-[#2d3542] font-mono">
              <div>
                <span className="text-2xl font-black text-[#f59e0b]">
                  {angleDegrees.toFixed(1)}°
                </span>
                <span className="text-[10px] text-[#8e98a5] ml-1">PRIMARY</span>
              </div>
              <div className="text-[11px] text-[#cfc9bf] space-y-0.5">
                <div>Complementary: <strong className="text-white">{complementaryAngle}°</strong></div>
                <div>Slope Pitch: <strong className="text-[#fde68a]">{slopePitchText}</strong></div>
              </div>
            </div>

            {/* Angle input slider */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#8e98a5]">Dial Angle:</span>
                <input
                  type="number"
                  step={0.5}
                  min={0}
                  max={180}
                  value={angleDegrees}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    if (!isNaN(val)) setAngleDegrees(Math.max(0, Math.min(180, val)));
                  }}
                  className="w-16 px-1.5 py-0.5 rounded bg-[#101318] border border-[#333a44] text-white text-right font-mono"
                />
              </div>
              <input
                type="range"
                min={0}
                max={180}
                step={0.5}
                value={angleDegrees}
                onChange={(e) => setAngleDegrees(+e.target.value)}
                className="w-full accent-[#f59e0b] cursor-pointer"
              />
            </div>
          </div>

          {/* Standard ironwork angle quick-picks */}
          <div className="flex flex-wrap gap-1 pt-1">
            {STANDARD_IRON_ANGLES.map((a) => (
              <button
                key={a.degrees}
                type="button"
                onClick={() => {
                  setAngleDegrees(a.degrees);
                  setAngleTrust('SPECIFIED BY RAY');
                }}
                className={`px-2 py-0.5 rounded text-[11px] cursor-pointer ${
                  Math.abs(a.degrees - angleDegrees) < 0.2
                    ? 'bg-[#f59e0b] text-[#141210] font-bold'
                    : 'bg-[#181c24] text-[#cfc9bf] border border-[#2d3542] hover:border-[#f59e0b]'
                }`}
                title={a.useCase}
              >
                {a.label} — {a.useCase}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Spirit Level Panel */}
      {activeTool === 'level' && (
        <div className="p-3 space-y-2.5 bg-[#0e1116] border-b border-[#222830]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-white flex items-center gap-1.5 text-xs">
              <Crosshair className="w-4 h-4 text-[#10b981]" aria-hidden="true" />
              Digital Spirit Level &amp; Plumb Inclinometer
            </span>
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                isLevel
                  ? 'bg-emerald-950/80 text-emerald-300 border-emerald-600'
                  : 'bg-amber-950/80 text-amber-300 border-amber-600'
              }`}
            >
              {isLevel
                ? levelMode === 'horizontal'
                  ? 'TRUE LEVEL (0.0°)'
                  : 'TRUE PLUMB (90.0°)'
                : `${Math.abs(levelDegrees).toFixed(1)}° OFF ${levelMode === 'horizontal' ? 'LEVEL' : 'PLUMB'}`}
            </span>
          </div>

          {/* Simulated spirit level vial */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-[#8e98a5]">
              <span>Mode:</span>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setLevelMode('horizontal');
                    setLevelDegrees(0.0);
                  }}
                  className={`px-2 py-0.5 rounded text-[10px] font-semibold cursor-pointer ${
                    levelMode === 'horizontal'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-[#1b2028] text-[#c7cbd2]'
                  }`}
                >
                  Horizontal Level
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLevelMode('vertical');
                    setLevelDegrees(0.0);
                  }}
                  className={`px-2 py-0.5 rounded text-[10px] font-semibold cursor-pointer ${
                    levelMode === 'vertical'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-[#1b2028] text-[#c7cbd2]'
                  }`}
                >
                  Vertical Plumb
                </button>
              </div>
            </div>

            {/* Visual Level Tube */}
            <div className="relative h-10 rounded-full border-2 border-[#166534] bg-[#052e16] flex items-center justify-center overflow-hidden shadow-inner">
              {/* Center target crosshair lines */}
              <div className="absolute left-1/2 -translate-x-1/2 w-6 h-full border-x-2 border-emerald-400/80 bg-emerald-500/10 pointer-events-none" />

              {/* Liquid fluid & animated bubble */}
              <div
                style={{ transform: `translateX(${bubbleOffset}px)` }}
                className="w-7 h-7 rounded-full bg-gradient-to-br from-emerald-200 via-emerald-400 to-emerald-500 border border-white/60 shadow-lg transition-transform duration-75 flex items-center justify-center"
              >
                <div className="w-2 h-2 rounded-full bg-white/70" />
              </div>
            </div>

            {/* Readout and nudge slider */}
            <div className="flex items-center justify-between gap-3 text-[11px]">
              <span className="font-mono text-emerald-300 font-bold">
                Pitch: {levelPitchInFt}&quot; / ft slope
              </span>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-[#8e98a5]">Simulate Tilt:</span>
                <input
                  type="range"
                  min={-3}
                  max={3}
                  step={0.1}
                  value={levelDegrees}
                  onChange={(e) => setLevelDegrees(+e.target.value)}
                  className="w-24 accent-emerald-500 cursor-pointer"
                />
                <button
                  type="button"
                  onClick={() => setLevelDegrees(0.0)}
                  className="px-1.5 py-0.5 rounded bg-[#1b2028] hover:bg-[#252c38] text-[10px] text-white"
                >
                  Zero
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Persistent Dimensions Bar with inches first, mm alongside, and trust status */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-2 bg-[#12161e] text-[11px]">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1">
            <span className="text-[#8e98a5]">Width:</span>
            <strong className="text-white font-mono">{currentWidthIn}&quot;</strong>
            <span className="text-[10px] text-[#8e98a5]">
              ({(currentWidthIn * 25.4).toFixed(1)} mm)
            </span>
          </div>

          <div className="flex items-center gap-1">
            <span className="text-[#8e98a5]">Height:</span>
            <strong className="text-white font-mono">{currentHeightIn}&quot;</strong>
            <span className="text-[10px] text-[#8e98a5]">
              ({(currentHeightIn * 25.4).toFixed(1)} mm)
            </span>
          </div>

          <div className="flex items-center gap-1">
            <span className="text-[#8e98a5]">Thickness:</span>
            <strong className="text-[#38bdf8] font-mono">{currentThicknessIn}&quot;</strong>
            <span className="text-[10px] text-[#8e98a5]">
              ({(currentThicknessIn * 25.4).toFixed(2)} mm)
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-950/80 text-emerald-300 border border-emerald-700/60">
            <CheckCircle2 className="w-3 h-3 text-emerald-400" aria-hidden="true" />
            DIMENSIONS SOURCED / SPECIFIED BY RAY
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-950/80 text-amber-300 border border-amber-700/60">
            <AlertTriangle className="w-3 h-3 text-amber-400" aria-hidden="true" />
            KERF: NEEDING RAY&apos;S MEASUREMENT
          </span>
        </div>
      </div>
    </div>
  );
}
