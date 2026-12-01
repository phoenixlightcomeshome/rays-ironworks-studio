import { useRef, useState } from 'react';
import {
  FileCode2,
  Camera,
  Download,
  Box,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  Flame,
} from 'lucide-react';
import { PlasmaCutAnalysis } from '../utils/plasmaCutGeometry';
import { generateCanvasPdfBlob } from '../utils/cutShare';
import {
  PlasmaPlateShape,
  PlasmaPlateShapeParams,
  getPlateSvgPath,
  tracePlateCanvasPath,
  formatShapeDimensions,
} from '../cad/plateShapes';

export interface PlasmaTechnicalDrawingSheetProps {
  plateWidthIn: number;
  plateHeightIn: number;
  plateThicknessIn: number;
  plateShape?: PlasmaPlateShape;
  plateShapeParams?: PlasmaPlateShapeParams;
  plasmaAnalysis?: PlasmaCutAnalysis | null;
  onClose?: () => void;
  onDownloadDxf?: () => void;
  onOpenIsometric?: () => void;
  jobName?: string;
  drawingNo?: string;
  revision?: string;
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

export function PlasmaTechnicalDrawingSheet({
  plateWidthIn,
  plateHeightIn,
  plateThicknessIn,
  plateShape = 'rectangle',
  plateShapeParams,
  plasmaAnalysis,
  onClose,
  onDownloadDxf,
  onOpenIsometric,
  jobName = "Ray's Ironworks Custom Plate",
  drawingNo = 'DWG-PL-001',
  revision = 'Rev A',
}: PlasmaTechnicalDrawingSheetProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [copiedStatus, setCopiedStatus] = useState<string>('');

  const shapeParams: PlasmaPlateShapeParams = plateShapeParams || {
    shape: plateShape,
    widthIn: plateWidthIn,
    heightIn: plateHeightIn,
  };
  const plateWidthMm = (plateWidthIn * 25.4).toFixed(1);
  const plateHeightMm = (plateHeightIn * 25.4).toFixed(1);
  const plateThicknessMm = (plateThicknessIn * 25.4).toFixed(2);
  const loopCount = plasmaAnalysis?.loopsNorm?.length || 0;
  const voidPercent = plasmaAnalysis?.openVoidPercent || 0;
  const islandCount = plasmaAnalysis?.islandCount || 0;
  const thinWebCount = plasmaAnalysis?.thinWebCount || 0;

  // Build high-resolution raster canvas for Still PNG and PDF export
  const renderExportCanvas = (): HTMLCanvasElement => {
    const canvas = document.createElement('canvas');
    canvas.width = 1600;
    canvas.height = 1100;
    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas;

    // Blueprint background
    ctx.fillStyle = '#0f172a'; // slate-900
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Grid lines
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 40; x < canvas.width; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }
    for (let y = 40; y < canvas.height; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }

    // Border
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(24, 24, canvas.width - 48, canvas.height - 48);

    // Title
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 24px monospace';
    ctx.fillText("RAY'S IRONWORKS — CNC PLASMA CUT PLATE TECHNICAL SUBMITTAL", 44, 60);

    ctx.fillStyle = '#f59e0b';
    ctx.font = '14px sans-serif';
    ctx.fillText(
      `Plate: ${plateWidthIn}" × ${plateHeightIn}" × ${plateThicknessIn}" (${plateWidthMm} × ${plateHeightMm} × ${plateThicknessMm} mm) · A36 Mild Steel`,
      44,
      86,
    );

    // Front View Box
    const fvx = 50;
    const fvy = 120;
    const fvw = 960;
    const fvh = 540;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(fvx, fvy, fvw, fvh);

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('VIEW 1: FRONT ELEVATION (PLATE FACE & CUTOUT APERTURES)', fvx + 14, fvy + 26);

    // Plate rectangle centered
    const aspect = plateWidthIn / Math.max(1, plateHeightIn);
    let pw = fvw - 160;
    let ph = pw / aspect;
    if (ph > fvh - 120) {
      ph = fvh - 120;
      pw = ph * aspect;
    }
    const px = fvx + (fvw - pw) / 2;
    const py = fvy + (fvh - ph) / 2 + 10;

    // Solid steel plate body with chosen shape
    const archHPx = (shapeParams.archHeightIn || plateHeightIn * 0.28) * (ph / plateHeightIn);
    ctx.fillStyle = '#1e293b';
    tracePlateCanvasPath(ctx, plateShape, px, py, pw, ph, archHPx);
    ctx.fill();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Draw Cut Loops inside plate
    if (plasmaAnalysis?.loopsNorm && plasmaAnalysis.loopsNorm.length > 0) {
      ctx.fillStyle = '#0f172a'; // void cut color
      ctx.strokeStyle = '#f59e0b'; // amber torch kerf cut line
      ctx.lineWidth = 1.8;

      plasmaAnalysis.loopsNorm.forEach((loop) => {
        if (!loop || loop.length < 2) return;
        ctx.beginPath();
        loop.forEach(([nx, ny], idx) => {
          const cx = px + nx * pw;
          const cy = py + ny * ph;
          if (idx === 0) ctx.moveTo(cx, cy);
          else ctx.lineTo(cx, cy);
        });
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      });
    } else {
      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'italic 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        `[Plasma Cutout Aperture: ${plasmaAnalysis?.label || 'Plate Stock'}]`,
        px + pw / 2,
        py + ph / 2,
      );
      ctx.textAlign = 'left';
    }

    // Dimension lines: Width
    ctx.strokeStyle = '#e8a317';
    ctx.lineWidth = 1.5;
    const dimY = py + ph + 34;
    ctx.beginPath();
    ctx.moveTo(px, dimY);
    ctx.lineTo(px + pw, dimY);
    ctx.moveTo(px, py + ph + 8);
    ctx.lineTo(px, dimY + 8);
    ctx.moveTo(px + pw, py + ph + 8);
    ctx.lineTo(px + pw, dimY + 8);
    ctx.stroke();

    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${plateWidthIn}" [${plateWidthMm} mm]`, px + pw / 2, dimY - 6);

    // Dimension lines: Height
    const dimX = px - 34;
    ctx.beginPath();
    ctx.moveTo(dimX, py);
    ctx.lineTo(dimX, py + ph);
    ctx.moveTo(px - 8, py);
    ctx.lineTo(dimX - 8, py);
    ctx.moveTo(px - 8, py + ph);
    ctx.lineTo(dimX - 8, py + ph);
    ctx.stroke();

    ctx.save();
    ctx.translate(dimX - 8, py + ph / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(`${plateHeightIn}" [${plateHeightMm} mm]`, 0, 0);
    ctx.restore();
    ctx.textAlign = 'left';

    // Top View (Plan View)
    const tvx = 1040;
    const tvy = 120;
    const tvw = 510;
    const tvh = 240;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(tvx, tvy, tvw, tvh);

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('VIEW 2: TOP PLAN VIEW (EDGE-ON THICKNESS)', tvx + 14, tvy + 24);

    const plateEdgeW = tvw - 80;
    const plateEdgeH = Math.max(8, Math.min(36, plateThicknessIn * 48));
    const edgeX = tvx + 40;
    const edgeY = tvy + (tvh - plateEdgeH) / 2;

    ctx.fillStyle = '#334155';
    ctx.fillRect(edgeX, edgeY, plateEdgeW, plateEdgeH);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(edgeX, edgeY, plateEdgeW, plateEdgeH);

    ctx.fillStyle = '#7dd3fc';
    ctx.font = '11px sans-serif';
    ctx.fillText(
      `THICKNESS T = ${plateThicknessIn}" [${plateThicknessMm} mm]`,
      edgeX + 10,
      edgeY - 10,
    );

    // Section A-A View
    const svx = 1040;
    const svy = 380;
    const svw = 510;
    const svh = 280;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(svx, svy, svw, svh);

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('VIEW 3: SECTION A-A (CROSS-SECTION THROUGH CUT)', svx + 14, svy + 24);

    // Section cut steel bars with cross-hatch
    const barW = 120;
    const barH = 40;
    const cutHoleW = 140;
    const secY = svy + 90;

    // Left solid steel bar
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(svx + 50, secY, barW, barH);
    ctx.strokeStyle = '#cbd5e1';
    ctx.strokeRect(svx + 50, secY, barW, barH);

    // Hatching left
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    for (let hx = 0; hx < barW + barH; hx += 10) {
      ctx.beginPath();
      ctx.moveTo(svx + 50 + hx, secY);
      ctx.lineTo(svx + 50 + hx - barH, secY + barH);
      ctx.stroke();
    }

    // Right solid steel bar
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(svx + 50 + barW + cutHoleW, secY, barW, barH);
    ctx.strokeStyle = '#cbd5e1';
    ctx.strokeRect(svx + 50 + barW + cutHoleW, secY, barW, barH);

    // Hatching right
    for (let hx = 0; hx < barW + barH; hx += 10) {
      ctx.beginPath();
      ctx.moveTo(svx + 50 + barW + cutHoleW + hx, secY);
      ctx.lineTo(svx + 50 + barW + cutHoleW + hx - barH, secY + barH);
      ctx.stroke();
    }

    // Void dimension
    ctx.fillStyle = '#f59e0b';
    ctx.font = '11px sans-serif';
    ctx.fillText(
      '← CUTOUT APERTURE VOID →',
      svx + 50 + barW + 10,
      secY + barH / 2 + 4,
    );

    // Cut-Edge Detail (Detail B - 4:1)
    const dvx = 50;
    const dvy = 680;
    const dvw = 960;
    const dvh = 240;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(dvx, dvy, dvw, dvh);

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('VIEW 4: DETAIL B — CUT-EDGE & KERF SPECIFICATION (4:1 ENLARGED)', dvx + 14, dvy + 24);

    const bullets = [
      '• Edge Condition: CNC plasma cut; ~1.5° kerf draft typical. Grind top/bottom dross flush before welding or finish.',
      "• Kerf Width: NEEDING RAY'S MEASUREMENT — measured with calipers on test torch cut coupon.",
      "• Min Web & Bridge Thickness: NEEDING RAY'S MEASUREMENT — ensure tabs prevent thermal blowout.",
      "• Pierce Point: Program lead-in radius in scrap void area, never on finished perimeter edge.",
      '• Heat-Affected Zone (HAZ): Depth ~0.020" to 0.035" on mild steel plate edge.',
    ];
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '12px sans-serif';
    bullets.forEach((b, i) => {
      ctx.fillText(b, dvx + 24, dvy + 56 + i * 26);
    });

    // Title Block Box Bottom Right
    const tbx = 1040;
    const tby = 680;
    const tbw = 510;
    const tbh = 370;

    ctx.fillStyle = '#0b1120';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.strokeRect(tbx, tby, tbw, tbh);

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText("RAY'S IRONWORKS · TITLE BLOCK", tbx + 16, tby + 28);

    const rows = [
      ['PROJECT:', jobName],
      ['DRAWING NO:', drawingNo],
      ['REVISION:', revision],
      ['PLATE SHAPE:', plateShape.toUpperCase()],
      ['MATERIAL:', 'A36 STRUCTURAL MILD STEEL'],
      ['PLATE SIZE:', `${plateWidthIn}" × ${plateHeightIn}" × ${plateThicknessIn}" (${plateThicknessMm} mm)`],
      ['DATE:', new Date().toISOString().slice(0, 10)],
      ['DRAWN BY:', 'Raymond Mroczkowski / Studio Next'],
      ['TRUST STATUS:', 'SPECIFIED BY RAY (SOURCED)'],
      ['KERF / AMPS:', "NEEDING RAY'S MEASUREMENT"],
    ];

    ctx.font = '11px monospace';
    rows.forEach(([k, v], i) => {
      const ry = tby + 58 + i * 26;
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(k, tbx + 16, ry);
      ctx.fillStyle = k.includes('KERF') ? '#fca5a5' : '#f8fafc';
      ctx.fillText(v, tbx + 150, ry);
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.beginPath();
      ctx.moveTo(tbx + 16, ry + 8);
      ctx.lineTo(tbx + tbw - 16, ry + 8);
      ctx.stroke();
    });

    // Notes at bottom left
    ctx.fillStyle = '#64748b';
    ctx.font = '11px sans-serif';
    ctx.fillText(
      "DO NOT SCALE DRAWING · ALL DIMENSIONS IN INCHES [MM] · CONFIRM FIELD APERTURE ON SITE BEFORE CUTTING",
      50,
      canvas.height - 36,
    );

    return canvas;
  };

  const handleExportPng = () => {
    const canvas = renderExportCanvas();
    canvas.toBlob((blob) => {
      if (blob) {
        downloadBlob(blob, `rays-ironworks-plasma-drawing-${plateWidthIn}x${plateHeightIn}.png`);
        setCopiedStatus('Exported Technical Drawing PNG');
        setTimeout(() => setCopiedStatus(''), 3000);
      }
    }, 'image/png');
  };

  const handleExportPdf = () => {
    const canvas = renderExportCanvas();
    const blob = generateCanvasPdfBlob(
      canvas,
      `Ray's Ironworks — Plasma Cut Plate ${plateWidthIn}" x ${plateHeightIn}" Technical Drawing`,
    );
    downloadBlob(blob, `rays-ironworks-plasma-drawing-${plateWidthIn}x${plateHeightIn}.pdf`);
    setCopiedStatus('Exported Technical Drawing PDF');
    setTimeout(() => setCopiedStatus(''), 3000);
  };

  return (
    <div className="rounded-xl border border-[#334155] bg-[#0b0f19] text-[#f8fafc] p-4 sm:p-6 space-y-4 shadow-2xl">
      {/* Top Action Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1e293b] pb-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#1e293b] hover:bg-[#334155] text-xs font-semibold text-[#cbd5e1] cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                Back to Plasma Editor
              </button>
            )}
            <h3 className="text-base sm:text-lg font-bold text-white m-0 flex items-center gap-2">
              <Flame className="w-5 h-5 text-[#f59e0b]" aria-hidden="true" />
              Plasma Cut Piece — Technical Drafting Sheet
            </h3>
          </div>
          <p className="text-xs text-[#94a3b8] m-0">
            Front elevation, top edge-on view, section A-A, cut-edge detail, title block &amp; trust labels.
          </p>
        </div>

        {/* Export and View Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {onOpenIsometric && (
            <button
              type="button"
              onClick={onOpenIsometric}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#0284c7] hover:bg-[#0369a1] text-white text-xs font-bold cursor-pointer shadow"
            >
              <Box className="w-3.5 h-3.5" aria-hidden="true" />
              Isometric View / Print
            </button>
          )}

          <button
            type="button"
            onClick={handleExportPng}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#1e293b] hover:bg-[#334155] text-white text-xs font-semibold cursor-pointer border border-[#475569]"
          >
            <Camera className="w-3.5 h-3.5" aria-hidden="true" />
            Still PNG
          </button>

          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#16a34a] hover:bg-[#15803d] text-white text-xs font-bold cursor-pointer shadow"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export PDF Sheet
          </button>

          {onDownloadDxf && (
            <button
              type="button"
              onClick={onDownloadDxf}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#d97706] hover:bg-[#b45309] text-white text-xs font-bold cursor-pointer shadow"
            >
              <FileCode2 className="w-3.5 h-3.5" aria-hidden="true" />
              Export DXF
            </button>
          )}
        </div>
      </div>

      {copiedStatus && (
        <div className="p-2 rounded bg-emerald-950/80 border border-emerald-600 text-emerald-200 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
          {copiedStatus}
        </div>
      )}

      {/* Trust Labels Banner */}
      <div className="rounded-lg border border-[#334155] bg-[#0f172a] p-3 space-y-1.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold text-[#f8fafc] uppercase tracking-wide">
            Drafting Trust Verification:
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-950/90 border border-emerald-600 text-emerald-200 font-semibold text-[11px]">
            <CheckCircle2 className="w-3 h-3 text-emerald-400" aria-hidden="true" />
            PLATE: {formatShapeDimensions(shapeParams)}
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-950/90 border border-sky-600 text-sky-200 font-semibold text-[11px]">
            THICKNESS: SOURCED STOCK GAUGE ({plateThicknessIn}&quot; · {plateThicknessMm} mm)
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] text-[#fca5a5] pt-1 border-t border-[#1e293b]">
          <div>Plasma Kerf Width: NEEDING RAY&apos;S MEASUREMENT</div>
          <div>Min Bridge / Web Width: NEEDING RAY&apos;S MEASUREMENT</div>
          <div>Torch Amps &amp; Travel Speed: NEEDING RAY&apos;S MEASUREMENT</div>
        </div>
      </div>

      {/* Sheet Visualization: 4 Orthographic Views */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.3fr_0.9fr] gap-4">
        {/* Left Column: Front Elevation View */}
        <div className="rounded-lg border border-[#334155] bg-[#070b14] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-bold text-xs uppercase tracking-wide text-[#38bdf8]">
              View 1: Front Elevation (Plate Face &amp; Cutout Loops)
            </span>
            <span className="text-[11px] text-[#94a3b8] font-mono">
              Scale: 1:1 to fit
            </span>
          </div>

          {/* SVG Plate Rendering */}
          <div className="relative rounded border border-[#1e293b] bg-[#0c1220] p-4 flex flex-col items-center justify-center min-h-[300px]">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${Math.max(400, Math.round(plateWidthIn * 12))} ${Math.max(260, Math.round(plateHeightIn * 12) + 60)}`}
              className="w-full h-auto max-h-[360px]"
            >
              <defs>
                <pattern id="gridPattern" width="20" height="20" patternUnits="userSpaceOnUse">
                  <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(56,189,248,0.06)" strokeWidth="1" />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#gridPattern)" />

              {/* Steel Plate Boundary */}
              {(() => {
                const svgW = Math.max(400, Math.round(plateWidthIn * 12));
                const svgH = Math.max(260, Math.round(plateHeightIn * 12) + 60);
                const margin = 40;
                const pw = svgW - margin * 2;
                const ph = svgH - margin * 2 - 30;
                const px = margin;
                const py = margin;

                return (
                  <g>
                    {/* Plate Body */}
                    <path
                      d={getPlateSvgPath(
                        plateShape,
                        px,
                        py,
                        pw,
                        ph,
                        ((plateShapeParams?.archHeightIn ?? 4) / Math.max(1, plateHeightIn)) * ph,
                        ((plateShapeParams?.cornerRadiusIn ?? 0.5) / Math.max(1, plateHeightIn)) * ph
                      )}
                      fill="#1e293b"
                      stroke="#f8fafc"
                      strokeWidth="2.5"
                    />

                    {/* Cutout Loops */}
                    {plasmaAnalysis?.loopsNorm && plasmaAnalysis.loopsNorm.length > 0 ? (
                      plasmaAnalysis.loopsNorm.map((loop, idx) => {
                        const pathD = loop
                          .map(([nx, ny], i) => `${i === 0 ? 'M' : 'L'} ${px + nx * pw} ${py + ny * ph}`)
                          .join(' ') + ' Z';
                        return (
                          <path
                            key={idx}
                            d={pathD}
                            fill="#0b0f19"
                            stroke="#f59e0b"
                            strokeWidth="2"
                          />
                        );
                      })
                    ) : (
                      <text
                        x={px + pw / 2}
                        y={py + ph / 2}
                        fill="#cbd5e1"
                        fontSize="14"
                        textAnchor="middle"
                        fontFamily="sans-serif"
                      >
                        [Cutout Aperture: {plasmaAnalysis?.label || 'Solid Plate'}]
                      </text>
                    )}

                    {/* Width Dimension */}
                    <line
                      x1={px}
                      y1={py + ph + 24}
                      x2={px + pw}
                      y2={py + ph + 24}
                      stroke="#e8a317"
                      strokeWidth="1.5"
                    />
                    <line x1={px} y1={py + ph + 8} x2={px} y2={py + ph + 32} stroke="#e8a317" strokeWidth="1" />
                    <line x1={px + pw} y1={py + ph + 8} x2={px + pw} y2={py + ph + 32} stroke="#e8a317" strokeWidth="1" />
                    <text
                      x={px + pw / 2}
                      y={py + ph + 20}
                      fill="#fde68a"
                      fontSize="11"
                      fontWeight="bold"
                      textAnchor="middle"
                    >
                      {plateWidthIn}&quot; [{plateWidthMm} mm]
                    </text>

                    {/* Height Dimension */}
                    <line
                      x1={px - 24}
                      y1={py}
                      x2={px - 24}
                      y2={py + ph}
                      stroke="#e8a317"
                      strokeWidth="1.5"
                    />
                    <line x1={px - 32} y1={py} x2={px - 8} y2={py} stroke="#e8a317" strokeWidth="1" />
                    <line x1={px - 32} y1={py + ph} x2={px - 8} y2={py + ph} stroke="#e8a317" strokeWidth="1" />
                    <text
                      x={px - 28}
                      y={py + ph / 2}
                      fill="#fde68a"
                      fontSize="11"
                      fontWeight="bold"
                      textAnchor="middle"
                      transform={`rotate(-90 ${px - 28} ${py + ph / 2})`}
                    >
                      {plateHeightIn}&quot; [{plateHeightMm} mm]
                    </text>
                  </g>
                );
              })()}
            </svg>
          </div>

          <div className="flex flex-wrap items-center justify-between text-[11px] text-[#94a3b8] px-1">
            <span>
              Cutout Void: <strong className="text-white">{voidPercent}% open</strong> · {loopCount} closed cut loop(s)
            </span>
            <span>
              Islands: <strong className={islandCount > 0 ? 'text-rose-400' : 'text-emerald-400'}>{islandCount}</strong> · Thin webs: <strong className={thinWebCount > 0 ? 'text-amber-400' : 'text-slate-300'}>{thinWebCount}</strong>
            </span>
          </div>
        </div>

        {/* Right Column: Top View, Section View & Title Block */}
        <div className="space-y-4">
          {/* View 2: Top Plan View (Thickness) */}
          <div className="rounded-lg border border-[#334155] bg-[#070b14] p-3 space-y-2">
            <span className="font-bold text-xs uppercase tracking-wide text-[#38bdf8] block">
              View 2: Top Plan View (Edge-On Thickness)
            </span>
            <div className="rounded border border-[#1e293b] bg-[#0c1220] p-3 flex flex-col items-center justify-center">
              <div className="w-full flex items-center justify-between text-[10px] text-[#7dd3fc] mb-1 font-mono">
                <span>Thickness T = {plateThicknessIn}&quot; [{plateThicknessMm} mm]</span>
                <span>Stock: A36 Plate</span>
              </div>
              <div className="w-full h-7 rounded border border-[#38bdf8] bg-[#1e293b] flex items-center justify-center text-[10px] text-white">
                Solid Edge Face · T = {plateThicknessIn}&quot; ({plateThicknessMm} mm)
              </div>
            </div>
          </div>

          {/* View 3: Section A-A View */}
          <div className="rounded-lg border border-[#334155] bg-[#070b14] p-3 space-y-2">
            <span className="font-bold text-xs uppercase tracking-wide text-[#38bdf8] block">
              View 3: Section A-A (Cutout Aperture Cross-Section)
            </span>
            <div className="rounded border border-[#1e293b] bg-[#0c1220] p-3 space-y-2">
              <div className="flex items-center gap-2">
                <div className="w-20 h-8 rounded border border-slate-500 bg-[#1e293b] flex items-center justify-center text-[10px] text-slate-300 font-mono">
                  STEEL
                </div>
                <div className="flex-1 h-8 rounded border border-dashed border-[#f59e0b] bg-[#0b0f19] flex items-center justify-center text-[10px] text-[#fde68a]">
                  ← VOID CUTOUT →
                </div>
                <div className="w-20 h-8 rounded border border-slate-500 bg-[#1e293b] flex items-center justify-center text-[10px] text-slate-300 font-mono">
                  STEEL
                </div>
              </div>
              <p className="text-[10px] text-[#94a3b8] m-0">
                1.5° kerf draft angle typical; de-burr bottom slag line before welding or finish coat.
              </p>
            </div>
          </div>

          {/* Title Block */}
          <div className="rounded-lg border-2 border-[#38bdf8] bg-[#070b14] p-3 space-y-2 text-xs">
            <div className="flex items-center justify-between border-b border-[#1e293b] pb-1.5">
              <strong className="text-[#38bdf8] uppercase tracking-wider text-xs">
                Title Block &amp; Shop Spec
              </strong>
              <span className="text-[10px] text-[#cbd5e1]">{drawingNo}</span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
              <div>
                <span className="text-[#64748b] block text-[9px]">PROJECT</span>
                <span className="text-white font-bold">{jobName}</span>
              </div>
              <div>
                <span className="text-[#64748b] block text-[9px]">REVISION</span>
                <span className="text-[#fde68a] font-bold">{revision}</span>
              </div>
              <div>
                <span className="text-[#64748b] block text-[9px]">PLATE SIZE</span>
                <span className="text-white">{plateWidthIn}&quot; × {plateHeightIn}&quot;</span>
              </div>
              <div>
                <span className="text-[#64748b] block text-[9px]">THICKNESS</span>
                <span className="text-[#38bdf8]">{plateThicknessIn}&quot; ({plateThicknessMm} mm)</span>
              </div>
              <div>
                <span className="text-[#64748b] block text-[9px]">FABRICATOR</span>
                <span className="text-white">Ray Mroczkowski</span>
              </div>
              <div>
                <span className="text-[#64748b] block text-[9px]">KERF / AMPS</span>
                <span className="text-[#fca5a5]">NEED RAY MEASURE</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
