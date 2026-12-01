import { useEffect, useRef, useState } from 'react';
import { Box, Camera, Download, Printer, X, CheckCircle2 } from 'lucide-react';
import { ConfiguratorState, PIECES } from '../types/configurator';
import { drawIsometricBlueprint } from '../utils/blueprintRenderer';
import { generateCanvasPdfBlob } from '../utils/cutShare';
import { PlasmaCutAnalysis } from '../utils/plasmaCutGeometry';
import {
  PlasmaPlateShape,
  PlasmaPlateShapeParams,
  getPlateContourNorm,
  formatShapeDimensions,
} from '../cad/plateShapes';

export interface IsometricDrawingModalProps {
  isOpen: boolean;
  onClose: () => void;
  config?: ConfiguratorState;
  plasmaProps?: {
    plateWidthIn: number;
    plateHeightIn: number;
    plateThicknessIn: number;
    plateShape?: PlasmaPlateShape;
    plateShapeParams?: PlasmaPlateShapeParams;
    plasmaAnalysis?: PlasmaCutAnalysis | null;
  } | null;
  title?: string;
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

export function IsometricDrawingModal({
  isOpen,
  onClose,
  config,
  plasmaProps,
  title = 'Isometric Technical Drawing',
}: IsometricDrawingModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [downloadNotice, setDownloadNotice] = useState<string>('');

  useEffect(() => {
    if (!isOpen || !canvasRef.current) return;
    const canvas = canvasRef.current;
    canvas.width = 1280;
    canvas.height = 800;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (plasmaProps) {
      // Draw 30° Isometric Projection of Plasma Cut Steel Plate
      const {
        plateWidthIn,
        plateHeightIn,
        plateThicknessIn,
        plateShape = 'rectangle',
        plateShapeParams,
        plasmaAnalysis,
      } = plasmaProps;
      const pwMm = (plateWidthIn * 25.4).toFixed(1);
      const phMm = (plateHeightIn * 25.4).toFixed(1);
      const ptMm = (plateThicknessIn * 25.4).toFixed(2);

      // Blueprint blue background
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Isometric 30° / 150° grid lines
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
      ctx.lineWidth = 1;
      for (let x = -canvas.height; x < canvas.width + canvas.height; x += 50) {
        // 30 degree lines
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + canvas.height * Math.tan((30 * Math.PI) / 180), canvas.height);
        ctx.stroke();

        // 150 degree lines
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x - canvas.height * Math.tan((30 * Math.PI) / 180), canvas.height);
        ctx.stroke();
      }

      // Border
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(20, 20, canvas.width - 40, canvas.height - 40);

      // Title & Subtitle
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 22px monospace';
      ctx.fillText("RAY'S IRONWORKS — 30° ISOMETRIC TECHNICAL PROJECTION", 40, 56);

      const shapeDesc = formatShapeDimensions(
        plateShapeParams || { widthIn: plateWidthIn, heightIn: plateHeightIn, shape: plateShape },
      );

      ctx.fillStyle = '#f59e0b';
      ctx.font = '13px sans-serif';
      ctx.fillText(
        `CNC Plasma Cut Steel Plate (${plateShape.toUpperCase()}) · ${shapeDesc} · Size: ${plateWidthIn}" × ${plateHeightIn}" × ${plateThicknessIn}" (${pwMm} × ${phMm} × ${ptMm} mm) · A36 Mild Steel`,
        40,
        80,
      );

      // 30° Isometric Plate Geometry
      // Isometric projection transforms:
      // X-axis (width) at +30°: cos(30°)*scale, sin(30°)*scale
      // Y-axis (height) straight up: 0, -scale
      // Z-axis (thickness) at +150°: -cos(30°)*scale, sin(30°)*scale
      const rad30 = (30 * Math.PI) / 180;
      const cos30 = Math.cos(rad30);
      const sin30 = Math.sin(rad30);

      const maxDim = Math.max(plateWidthIn, plateHeightIn * 1.4);
      const scale = Math.min(650 / maxDim, 22);

      const wIso = plateWidthIn * scale;
      const hIso = plateHeightIn * scale;
      const tIso = Math.max(12, plateThicknessIn * scale * 2.2);

      // Center origin of plate front face
      const ox = canvas.width / 2 - (wIso * cos30) / 2 + 40;
      const oy = canvas.height / 2 + (hIso * 0.4) - 20;

      // Front Face Corners:
      // P0 (bottom-left): ox, oy
      // P1 (bottom-right): ox + wIso * cos30, oy + wIso * sin30
      // P2 (top-right): P1.x, P1.y - hIso
      // P3 (top-left): P0.x, P0.y - hIso

      const p0 = [ox, oy];
      const p1 = [ox + wIso * cos30, oy + wIso * sin30];
      const p2 = [p1[0], p1[1] - hIso];
      const p3 = [p0[0], p0[1] - hIso];

      // Back Face (Extruded back along 150°):
      const dx = -tIso * cos30;
      const dy = tIso * sin30;
      const b3 = [p3[0] + dx, p3[1] + dy];

      const toIso = (nx: number, ny: number): [number, number] => [
        p3[0] + nx * (p2[0] - p3[0]),
        p3[1] + nx * (p2[1] - p3[1]) + ny * (p0[1] - p3[1]),
      ];
      const toIsoBack = (nx: number, ny: number): [number, number] => {
        const [ix, iy] = toIso(nx, ny);
        return [ix + dx, iy + dy];
      };

      const contour = getPlateContourNorm(
        plateShape,
        plateShapeParams || { widthIn: plateWidthIn, heightIn: plateHeightIn, shape: plateShape },
      );

      // Back Face
      ctx.fillStyle = '#0b0f19';
      ctx.beginPath();
      contour.forEach(([nx, ny], idx) => {
        const [bx, by] = toIsoBack(nx, ny);
        if (idx === 0) ctx.moveTo(bx, by);
        else ctx.lineTo(bx, by);
      });
      ctx.closePath();
      ctx.fill();

      // Extrusion Edge Faces
      for (let i = 0; i < contour.length; i++) {
        const nextIdx = (i + 1) % contour.length;
        const [nx1, ny1] = contour[i];
        const [nx2, ny2] = contour[nextIdx];
        const pA = toIso(nx1, ny1);
        const pB = toIso(nx2, ny2);
        const bA = toIsoBack(nx1, ny1);
        const bB = toIsoBack(nx2, ny2);

        // Visible rim facing top/left or right
        ctx.fillStyle = (i % 2 === 0) ? '#334155' : '#1e293b';
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pA[0], pA[1]);
        ctx.lineTo(pB[0], pB[1]);
        ctx.lineTo(bB[0], bB[1]);
        ctx.lineTo(bA[0], bA[1]);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Front Face (Main Plate)
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      contour.forEach(([nx, ny], idx) => {
        const [fx, fy] = toIso(nx, ny);
        if (idx === 0) ctx.moveTo(fx, fy);
        else ctx.lineTo(fx, fy);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cutout Loops on Front Face
      if (plasmaAnalysis?.loopsNorm && plasmaAnalysis.loopsNorm.length > 0) {
        ctx.fillStyle = '#0f172a'; // void cut hole
        ctx.strokeStyle = '#f59e0b'; // amber flame kerf outline
        ctx.lineWidth = 2;

        plasmaAnalysis.loopsNorm.forEach((loop) => {
          if (!loop || loop.length < 2) return;
          ctx.beginPath();
          loop.forEach(([nx, ny], idx) => {
            const [ix, iy] = toIso(nx, ny);
            if (idx === 0) ctx.moveTo(ix, iy);
            else ctx.lineTo(ix, iy);
          });
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        });
      }

      // Isometric Dimension Lines:
      // Width along bottom front:
      ctx.strokeStyle = '#e8a317';
      ctx.lineWidth = 1.8;
      const offY = 32;
      ctx.beginPath();
      ctx.moveTo(p0[0], p0[1] + offY);
      ctx.lineTo(p1[0], p1[1] + offY);
      ctx.moveTo(p0[0], p0[1] + 8);
      ctx.lineTo(p0[0], p0[1] + offY + 8);
      ctx.moveTo(p1[0], p1[1] + 8);
      ctx.lineTo(p1[0], p1[1] + offY + 8);
      ctx.stroke();

      ctx.fillStyle = '#fde68a';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      const midWx = (p0[0] + p1[0]) / 2;
      const midWy = (p0[1] + p1[1]) / 2 + offY - 6;
      ctx.save();
      ctx.translate(midWx, midWy);
      ctx.rotate(rad30);
      ctx.fillText(`WIDTH: ${plateWidthIn}" [${pwMm} mm]`, 0, 0);
      ctx.restore();

      // Height along right side:
      const offX = 32;
      ctx.beginPath();
      ctx.moveTo(p1[0] + offX, p1[1]);
      ctx.lineTo(p2[0] + offX, p2[1]);
      ctx.moveTo(p1[0] + 8, p1[1]);
      ctx.lineTo(p1[0] + offX + 8, p1[1]);
      ctx.moveTo(p2[0] + 8, p2[1]);
      ctx.lineTo(p2[0] + offX + 8, p2[1]);
      ctx.stroke();

      ctx.save();
      ctx.translate(p1[0] + offX + 16, (p1[1] + p2[1]) / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText(`HEIGHT: ${plateHeightIn}" [${phMm} mm]`, 0, 0);
      ctx.restore();

      // Thickness along top edge:
      ctx.strokeStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(p3[0], p3[1] - 20);
      ctx.lineTo(b3[0], b3[1] - 20);
      ctx.moveTo(p3[0], p3[1] - 6);
      ctx.lineTo(p3[0], p3[1] - 26);
      ctx.moveTo(b3[0], b3[1] - 6);
      ctx.lineTo(b3[0], b3[1] - 26);
      ctx.stroke();

      ctx.fillStyle = '#7dd3fc';
      ctx.textAlign = 'center';
      ctx.fillText(
        `THICKNESS: ${plateThicknessIn}" [${ptMm} mm]`,
        (p3[0] + b3[0]) / 2 - 10,
        (p3[1] + b3[1]) / 2 - 26,
      );

      // Title Block
      const tbx = canvas.width - 430;
      const tby = canvas.height - 230;
      ctx.fillStyle = '#09101d';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.8;
      ctx.fillRect(tbx, tby, 390, 190);
      ctx.strokeRect(tbx, tby, 390, 190);

      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText("TITLE BLOCK · CNC PLASMA SUBMITTAL", tbx + 14, tby + 24);

      ctx.font = '11px monospace';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText('DRAWING:', tbx + 14, tby + 48);
      ctx.fillText('PROJECTION:', tbx + 14, tby + 68);
      ctx.fillText('SHAPE:', tbx + 14, tby + 88);
      ctx.fillText('PLATE SIZE:', tbx + 14, tby + 108);
      ctx.fillText('STATUS:', tbx + 14, tby + 128);
      ctx.fillText('KERF / AMPS:', tbx + 14, tby + 148);

      ctx.fillStyle = '#FFFFFF';
      ctx.fillText('DWG-ISO-PL-01', tbx + 110, tby + 48);
      ctx.fillText('30° AXONOMETRIC ISOMETRIC', tbx + 110, tby + 68);
      ctx.fillStyle = '#fde68a';
      ctx.fillText(plateShape.toUpperCase(), tbx + 110, tby + 88);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(`${plateWidthIn}" × ${plateHeightIn}" × ${plateThicknessIn}"`, tbx + 110, tby + 108);
      ctx.fillStyle = '#86efac';
      ctx.fillText('SPECIFIED BY RAY', tbx + 110, tby + 128);
      ctx.fillStyle = '#fca5a5';
      ctx.fillText("NEEDING RAY'S MEASUREMENT", tbx + 110, tby + 148);

      // Trust notice footer
      ctx.fillStyle = '#64748b';
      ctx.font = '11px sans-serif';
      ctx.fillText(
        "30° AXONOMETRIC PROJECTION · DIMENSIONS AS LABELED · DO NOT SCALE DRAWING",
        40,
        canvas.height - 36,
      );
    } else if (config) {
      // Draw 30° Isometric Blueprint View of active configured ironwork piece
      drawIsometricBlueprint(canvas, config);
    }
  }, [isOpen, config, plasmaProps]);

  if (!isOpen) return null;

  const handleExportPng = () => {
    if (!canvasRef.current) return;
    canvasRef.current.toBlob((blob) => {
      if (blob) {
        const pieceName = plasmaProps ? 'plasma-plate' : config?.piece || 'ironwork';
        downloadBlob(blob, `rays-ironworks-${pieceName}-isometric.png`);
        setDownloadNotice('Isometric drawing saved as Still PNG.');
        setTimeout(() => setDownloadNotice(''), 3000);
      }
    }, 'image/png');
  };

  const handleExportPdf = () => {
    if (!canvasRef.current) return;
    const pieceName = plasmaProps ? 'plasma-plate' : config?.piece || 'ironwork';
    const blob = generateCanvasPdfBlob(
      canvasRef.current,
      `Ray's Ironworks — ${title}`,
    );
    downloadBlob(blob, `rays-ironworks-${pieceName}-isometric.pdf`);
    setDownloadNotice('Isometric drawing saved as high-resolution PDF.');
    setTimeout(() => setDownloadNotice(''), 3000);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="relative w-full max-w-5xl rounded-xl border border-[#38bdf8]/40 bg-[#0b0f19] text-[#f8fafc] shadow-2xl p-4 sm:p-6 space-y-3">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#1e293b] pb-3">
          <div className="flex items-center gap-2">
            <Box className="w-5 h-5 text-[#38bdf8]" aria-hidden="true" />
            <div>
              <h3 className="text-base sm:text-lg font-bold text-white m-0">
                {title} (30° Axonometric Projection)
              </h3>
              <p className="text-xs text-[#94a3b8] m-0">
                Shows the sheet&apos;s real dimensions (inches first, mm alongside), title block &amp; trust labels.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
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
              Export PDF
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#0284c7] hover:bg-[#0369a1] text-white text-xs font-bold cursor-pointer shadow"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              Print
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded text-slate-400 hover:text-white cursor-pointer hover:bg-slate-800"
              aria-label="Close isometric viewer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {downloadNotice && (
          <div className="p-2 rounded bg-emerald-950/80 border border-emerald-600 text-emerald-200 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
            {downloadNotice}
          </div>
        )}

        {/* Isometric Canvas */}
        <div className="rounded-lg border border-[#1e293b] bg-[#0c1220] p-2 flex items-center justify-center overflow-hidden">
          <canvas
            ref={canvasRef}
            className="w-full h-auto max-h-[65vh] rounded object-contain shadow-inner"
          />
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between text-xs text-[#94a3b8] pt-1">
          <span>
            30° Axonometric Engineering Projection · Dimensions sourced from live piece settings
          </span>
          <span className="text-[#fca5a5]">
            Kerf &amp; Nozzle Amps: NEEDING RAY&apos;S MEASUREMENT
          </span>
        </div>
      </div>
    </div>
  );
}
