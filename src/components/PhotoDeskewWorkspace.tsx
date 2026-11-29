import {
  ChangeEvent,
  PointerEvent as ReactPointerEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AlertTriangle,
  Check,
  FolderOpen,
  RotateCcw,
  Ruler,
  Scan,
  Undo2,
  Upload,
} from 'lucide-react';
import {
  Point2D,
  SCALE_PRESETS,
  buildCalibrationExport,
  distanceBetweenPoints,
  isConvexQuad,
  isHeicFile,
  photoWidthInches,
  pixelsPerInchFromScale,
  rectifyImage,
  spanPercentOfPhotoWidth,
} from '../utils/photoDeskew';
import { PhotoScaleCalibration, UploadedPhoto3D } from '../utils/photoRelief';

const DEFAULT_PINS: [Point2D, Point2D, Point2D, Point2D] = [
  { x: 0.14, y: 0.14 },
  { x: 0.86, y: 0.14 },
  { x: 0.86, y: 0.86 },
  { x: 0.14, y: 0.86 },
];

const PIN_LABELS = ['TL', 'TR', 'BR', 'BL'] as const;

interface PhotoDeskewWorkspaceProps {
  uploadedPhoto: UploadedPhoto3D | null;
  compact?: boolean;
  onUploadFile: (file: File | null | undefined) => void;
  onOpenPortfolioPicker: () => void;
  onUpdatePhoto: (updater: (prev: UploadedPhoto3D | null) => UploadedPhoto3D | null) => void;
  onApplyOpeningToStudio?: (widthFt: number, heightFt: number) => void;
  onStatusMessage?: (text: string, kind: 'ok' | 'warn') => void;
}

export function PhotoDeskewWorkspace({
  uploadedPhoto,
  compact = false,
  onUploadFile,
  onOpenPortfolioPicker,
  onUpdatePhoto,
  onApplyOpeningToStudio,
  onStatusMessage,
}: PhotoDeskewWorkspaceProps) {
  const srcCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const dstCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const sourceDataUrl =
    uploadedPhoto?.originalDataUrl || uploadedPhoto?.dataUrl || null;

  const [pins, setPins] = useState<[Point2D, Point2D, Point2D, Point2D]>(
    () => uploadedPhoto?.deskew?.pins || [...DEFAULT_PINS] as [Point2D, Point2D, Point2D, Point2D],
  );
  const [draggingIdx, setDraggingIdx] = useState<number>(-1);
  const [deskewBusy, setDeskewBusy] = useState(false);
  const [deskewError, setDeskewError] = useState<string>('');
  const [srcDimensions, setSrcDimensions] = useState<{ w: number; h: number }>({
    w: 800,
    h: 600,
  });

  // Rectified right-pane interactive calibration & opening measure
  const [dstMode, setDstMode] = useState<'idle' | 'calibrate' | 'measure'>('calibrate');
  const [dstPts, setDstPts] = useState<Point2D[]>([]);
  const [selectedPresetId, setSelectedPresetId] = useState<string>('ray-500mm');
  const [customLengthIn, setCustomLengthIn] = useState<string>('19.685');
  const [dstDimensions, setDstDimensions] = useState<{ w: number; h: number }>({
    w: 800,
    h: 600,
  });

  // Reset pins & per-photo calibration points cleanly when photo changes
  useEffect(() => {
    setDeskewError('');
    setDstPts([]);
    if (uploadedPhoto?.deskew?.pins) {
      setPins(uploadedPhoto.deskew.pins);
    } else {
      setPins([
        { x: 0.14, y: 0.14 },
        { x: 0.86, y: 0.14 },
        { x: 0.86, y: 0.86 },
        { x: 0.14, y: 0.86 },
      ]);
    }
  }, [sourceDataUrl]);

  // Draw left source canvas with 4 draggable corner pins
  useEffect(() => {
    const canvas = srcCanvasRef.current;
    if (!canvas || !sourceDataUrl) return;
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      const w = Math.max(1, img.naturalWidth || img.width);
      const h = Math.max(1, img.naturalHeight || img.height);
      setSrcDimensions({ w, h });
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, w, h);

      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = Math.max(2.5, w * 0.0045);
      ctx.beginPath();
      pins.forEach((p, idx) => {
        const px = p.x * w;
        const py = p.y * h;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.stroke();

      const pinRadius = Math.max(10, w * 0.017);
      pins.forEach((p, idx) => {
        const px = p.x * w;
        const py = p.y * h;
        ctx.fillStyle = idx === draggingIdx ? '#e8a317' : '#38bdf8';
        ctx.beginPath();
        ctx.arc(px, py, pinRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = Math.max(2, w * 0.003);
        ctx.stroke();

        ctx.fillStyle = '#0f172a';
        ctx.font = `bold ${Math.max(12, Math.round(w * 0.02))}px sans-serif`;
        ctx.fillText(PIN_LABELS[idx], px + pinRadius + 4, py + 5);
      });
    };
    img.src = sourceDataUrl;
    return () => {
      cancelled = true;
    };
  }, [sourceDataUrl, pins, draggingIdx]);

  // Draw right working / straightened canvas with calibration / measure overlays
  useEffect(() => {
    const canvas = dstCanvasRef.current;
    if (!canvas || !uploadedPhoto?.dataUrl || compact) return;
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      const w = Math.max(1, img.naturalWidth || img.width);
      const h = Math.max(1, img.naturalHeight || img.height);
      setDstDimensions({ w, h });
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, w, h);

      // Existing calibration line on this photo
      const cal = uploadedPhoto.calibration;
      if (cal) {
        const x1 = cal.x1 * w;
        const y1 = cal.y1 * h;
        const x2 = cal.x2 * w;
        const y2 = cal.y2 * h;
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = Math.max(2.5, w * 0.004);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        [
          [x1, y1],
          [x2, y2],
        ].forEach(([px, py]) => {
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.arc(px, py, Math.max(6, w * 0.01), 0, Math.PI * 2);
          ctx.fill();
        });
      }

      // Active in-progress tap point
      dstPts.forEach((pt) => {
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(pt.x * w, pt.y * h, Math.max(7, w * 0.012), 0, Math.PI * 2);
        ctx.fill();
      });
    };
    img.src = uploadedPhoto.dataUrl;
    return () => {
      cancelled = true;
    };
  }, [uploadedPhoto?.dataUrl, uploadedPhoto?.calibration, dstPts, compact]);

  const activePreset = useMemo(
    () => SCALE_PRESETS.find((p) => p.id === selectedPresetId) || null,
    [selectedPresetId],
  );

  const computedCalSummary = useMemo(() => {
    if (!uploadedPhoto?.calibration) return null;
    const cal = uploadedPhoto.calibration;
    const calIn = cal.unit === 'ft' ? cal.knownLength * 12 : cal.knownLength;
    const pA = { x: cal.x1 * dstDimensions.w, y: cal.y1 * dstDimensions.h };
    const pB = { x: cal.x2 * dstDimensions.w, y: cal.y2 * dstDimensions.h };
    const ppi = pixelsPerInchFromScale(pA, pB, calIn);
    const totalWIn = photoWidthInches(dstDimensions.w, ppi);
    return buildCalibrationExport({
      rectifiedWidthPx: dstDimensions.w,
      rectifiedHeightPx: dstDimensions.h,
      pixelsPerInch: ppi,
      knownLengthIn: calIn,
      presetUsedOrNull: cal.featureLabel || null,
    });
  }, [uploadedPhoto?.calibration, dstDimensions]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (isHeicFile(file)) {
      const msg = `"${file.name}" — This file type can't be shown or cut here — the app uses images for photos, STL/DXF for models, and exports DXF for the table.`;
      setDeskewError(msg);
      onStatusMessage?.(msg, 'warn');
      return;
    }
    const isImageLike =
      file.type.startsWith('image/') ||
      /\.(png|jpe?g|webp|gif|bmp|avif|svg)$/i.test(file.name);
    if (!isImageLike) {
      const msg = `"${file.name}" — This file type can't be shown or cut here — the app uses images for photos, STL/DXF for models, and exports DXF for the table.`;
      setDeskewError(msg);
      onStatusMessage?.(msg, 'warn');
      return;
    }
    setDeskewError('');
    onUploadFile(file);
  };

  const handleSrcPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = srcCanvasRef.current;
    if (!canvas || !sourceDataUrl) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;

    let bestIdx = -1;
    let bestDist = 0.09;
    pins.forEach((p, idx) => {
      const d = Math.hypot(p.x - nx, p.y - ny);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = idx;
      }
    });
    if (bestIdx >= 0) {
      e.currentTarget.setPointerCapture(e.pointerId);
      setDraggingIdx(bestIdx);
    }
  };

  const handleSrcPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (draggingIdx < 0) return;
    const canvas = srcCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = Math.min(0.99, Math.max(0.01, (e.clientX - rect.left) / rect.width));
    const ny = Math.min(0.99, Math.max(0.01, (e.clientY - rect.top) / rect.height));
    setPins((prev) => {
      const next = [...prev] as [Point2D, Point2D, Point2D, Point2D];
      next[draggingIdx] = { x: +nx.toFixed(4), y: +ny.toFixed(4) };
      return next;
    });
  };

  const handleSrcPointerUp = () => {
    setDraggingIdx(-1);
  };

  const handleStraightenPhoto = async () => {
    if (!uploadedPhoto || !sourceDataUrl) return;
    setDeskewError('');
    setDeskewBusy(true);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Could not load source photo for deskew.'));
        el.src = sourceDataUrl;
      });
      const w = Math.max(1, img.naturalWidth || img.width);
      const h = Math.max(1, img.naturalHeight || img.height);
      const pxQuad: [Point2D, Point2D, Point2D, Point2D] = [
        { x: pins[0].x * w, y: pins[0].y * h },
        { x: pins[1].x * w, y: pins[1].y * h },
        { x: pins[2].x * w, y: pins[2].y * h },
        { x: pins[3].x * w, y: pins[3].y * h },
      ];
      if (!isConvexQuad(pxQuad)) {
        throw new Error('The 4 corner pins are crossed or too close — spread TL, TR, BR, BL cleanly around the rectangle.');
      }

      const rectified = rectifyImage(img, pxQuad, {
        maxOutputDimension: 1600,
        preserveFullScene: true,
      });

      const outCanvas = document.createElement('canvas');
      outCanvas.width = rectified.width;
      outCanvas.height = rectified.height;
      const ctx = outCanvas.getContext('2d');
      if (!ctx) throw new Error('Browser could not create 2D output context.');
      ctx.putImageData(rectified.imageData, 0, 0);
      const rectifiedDataUrl = outCanvas.toDataURL('image/png');

      onUpdatePhoto((prev) =>
        prev
          ? {
              ...prev,
              originalDataUrl: prev.originalDataUrl || prev.dataUrl,
              dataUrl: rectifiedDataUrl,
              deskew: {
                pins,
                rectifiedWidthPx: rectified.width,
                rectifiedHeightPx: rectified.height,
              },
              // Per-photo semantics: new rectified image starts UNCALIBRATED
              dimensions: [],
              calibration: null,
            }
          : prev,
      );
      setDstPts([]);
      onStatusMessage?.(
        `Photo perspective flattened (${rectified.width}×${rectified.height}px). Photo is now uncalibrated — tap 2 points on the known reference length to calibrate scale.`,
        'ok',
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Perspective deskew failed.';
      setDeskewError(msg);
      onStatusMessage?.(msg, 'warn');
    } finally {
      setDeskewBusy(false);
    }
  };

  const handleUndoStraighten = () => {
    if (!uploadedPhoto?.originalDataUrl) return;
    const orig = uploadedPhoto.originalDataUrl;
    onUpdatePhoto((prev) =>
      prev
        ? {
            ...prev,
            dataUrl: orig,
            deskew: null,
            dimensions: [],
            calibration: null,
          }
        : prev,
    );
    setDstPts([]);
    onStatusMessage?.(
      'Restored original unwarped photo (calibration reset to Uncalibrated).',
      'ok',
    );
  };

  const handleDstPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (dstMode === 'idle' || !uploadedPhoto) return;
    const canvas = dstCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const nextPt: Point2D = { x: +nx.toFixed(4), y: +ny.toFixed(4) };

    if (dstPts.length === 0) {
      setDstPts([nextPt]);
      return;
    }

    const p1 = dstPts[0];
    const p2 = nextPt;
    if (distanceBetweenPoints(p1, p2) < 0.01) {
      setDeskewError('Tap a second point farther away from the first point.');
      return;
    }
    setDeskewError('');

    if (dstMode === 'calibrate') {
      const knownLenIn = parseFloat(customLengthIn);
      if (!Number.isFinite(knownLenIn) || knownLenIn <= 0) {
        setDeskewError('Enter a positive reference length in inches.');
        setDstPts([]);
        return;
      }
      const presetLabel = activePreset
        ? `${activePreset.shortLabel} (${activePreset.note})`
        : 'Custom length';
      const newCal: PhotoScaleCalibration = {
        x1: p1.x,
        y1: p1.y,
        x2: p2.x,
        y2: p2.y,
        knownLength: knownLenIn,
        unit: 'in',
        featureLabel: presetLabel,
      };
      onUpdatePhoto((prev) => (prev ? { ...prev, calibration: newCal } : prev));
      setDstPts([]);
      onStatusMessage?.(
        `Calibrated scale using "${presetLabel}" (${knownLenIn.toFixed(2)} in). Photo dimensions now reflect real inches.`,
        'ok',
      );
      return;
    }

    if (dstMode === 'measure') {
      const cal = uploadedPhoto.calibration;
      if (!cal) {
        const pct = spanPercentOfPhotoWidth(
          { x: p1.x * dstDimensions.w, y: p1.y * dstDimensions.h },
          { x: p2.x * dstDimensions.w, y: p2.y * dstDimensions.h },
          dstDimensions.w,
        );
        setDeskewError(
          `Photo is currently UNCALIBRATED (span = ${pct.toFixed(1)}% of photo width). Set two-point scale first before measuring opening feet.`,
        );
        setDstPts([]);
        return;
      }
      const calIn = cal.unit === 'ft' ? cal.knownLength * 12 : cal.knownLength;
      const ppi = pixelsPerInchFromScale(
        { x: cal.x1 * dstDimensions.w, y: cal.y1 * dstDimensions.h },
        { x: cal.x2 * dstDimensions.w, y: cal.y2 * dstDimensions.h },
        calIn,
      );
      if (!ppi) {
        setDstPts([]);
        return;
      }
      const spanWIn = Math.max(12, Math.abs(p2.x - p1.x) * dstDimensions.w / ppi);
      const spanHIn = Math.max(12, Math.abs(p2.y - p1.y) * dstDimensions.h / ppi);
      const wFt = +(spanWIn / 12).toFixed(2);
      const hFt = +(spanHIn / 12).toFixed(2);
      onApplyOpeningToStudio?.(wFt, hFt);
      setDstPts([]);
      onStatusMessage?.(
        `Applied measured opening (${wFt} ft W × ${hFt} ft H) from photo directly to the 3D studio.`,
        'ok',
      );
    }
  };

  if (compact) {
    // Compact pre-calibration bar shown right inside 2D Blueprint above 2-point calibration tools
    if (!uploadedPhoto) return null;
    return (
      <div className="bg-[#101c33] border border-[#38bdf8]/45 rounded-lg p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-display uppercase tracking-[0.08em] text-xs text-[#7dd3fc] m-0">
              Step 1 — Straighten Photo Perspective Before Calibration (4-Point Homography)
            </p>
            <p className="text-[11px] text-[#cbd5e1] m-0">
              Drag TL, TR, BR, BL pins onto any flat rectangle (gate frame, block wall, door), then click Straighten Photo. Any new photo starts UNCALIBRATED.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setPins([
                  { x: 0.14, y: 0.14 },
                  { x: 0.86, y: 0.14 },
                  { x: 0.86, y: 0.86 },
                  { x: 0.14, y: 0.86 },
                ])
              }
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#2a2a2e] bg-[#141416] text-xs text-[#cfc9bf] hover:text-[#f2efe8] cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              Reset pins
            </button>
            {uploadedPhoto.originalDataUrl && uploadedPhoto.deskew && (
              <button
                type="button"
                onClick={handleUndoStraighten}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#f59e0b]/60 bg-[#1a1409] text-xs text-[#fde68a] cursor-pointer"
              >
                <Undo2 className="w-3 h-3" aria-hidden="true" />
                Undo straighten
              </button>
            )}
            <button
              type="button"
              disabled={deskewBusy}
              onClick={() => void handleStraightenPhoto()}
              className="inline-flex items-center gap-1 px-3 py-1 rounded bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#0b1526] font-bold text-xs cursor-pointer disabled:opacity-50"
            >
              <Scan className="w-3.5 h-3.5" aria-hidden="true" />
              {deskewBusy ? 'Flattening…' : uploadedPhoto.deskew ? 'Re-straighten' : 'Straighten Photo'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[260px_1fr] gap-3 items-start">
          <canvas
            ref={srcCanvasRef}
            onPointerDown={handleSrcPointerDown}
            onPointerMove={handleSrcPointerMove}
            onPointerUp={handleSrcPointerUp}
            onPointerCancel={handleSrcPointerUp}
            aria-label="Original photo with 4 draggable perspective corner pins"
            className="w-full h-auto max-h-44 object-contain rounded border border-[#38bdf8]/40 bg-[#09090b] cursor-crosshair touch-none"
          />
          <div className="space-y-2 text-[11px] text-[#cbd5e1]">
            <p className="m-0">
              {uploadedPhoto.deskew ? (
                <span className="text-[#9ed69a] font-semibold">
                  Perspective straightened ({uploadedPhoto.deskew.rectifiedWidthPx}×
                  {uploadedPhoto.deskew.rectifiedHeightPx}px). Now set scale on the rectified canvas below.
                </span>
              ) : (
                <span>
                  Original perspective active ({srcDimensions.w}×{srcDimensions.h}px). Straighten angled site photos before tapping two-point calibration below.
                </span>
              )}
            </p>
            <div>
              <span className="block text-[10px] uppercase tracking-[0.06em] text-[#93c5fd] mb-1">
                Quick Calibration Presets (click &ldquo;Set scale&rdquo; below then apply):
              </span>
              <div className="flex flex-wrap gap-1.5">
                {SCALE_PRESETS.map((preset) => (
                  <span
                    key={preset.id}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] ${
                      preset.category === 'ray-default'
                        ? 'border-[#e8a317] bg-[#1c1a16] text-[#e8a317] font-semibold'
                        : 'border-white/15 bg-[#0a1830] text-[#cbd5e1]'
                    }`}
                  >
                    {preset.shortLabel} · <em>{preset.note}</em>
                  </span>
                ))}
              </div>
            </div>
            {deskewError && (
              <p className="text-[#fca5a5] m-0 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                {deskewError}
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-4 bg-[#141416] border border-[#c9883d]/45 rounded-xl p-4 sm:p-5 space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        onChange={handleFileChange}
        className="hidden"
      />

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2a2a2e] pb-3">
        <div>
          <h3 className="font-display uppercase tracking-[0.12em] text-base sm:text-lg text-[#e8a317] m-0">
            Photo Deskew &amp; Scale Calibrate
          </h3>
          <p className="text-xs text-[#cfc9bf] m-0 mt-0.5">
            Drag the 4 corner pins (TL, TR, BR, BL) onto any known rectangle in a site photo, run 4-point homography rectification, then calibrate with Ray&apos;s 500 mm default or standard sizes. Every new photo starts <strong>UNCALIBRATED</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#c9883d] hover:bg-[#e8a317] text-[#141210] font-bold text-xs cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            Upload from device
          </button>
          <button
            type="button"
            onClick={onOpenPortfolioPicker}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#c9883d]/70 bg-[#1c1a16] hover:border-[#e8a317] text-[#e8a317] font-semibold text-xs cursor-pointer"
          >
            <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
            Choose from my portfolio
          </button>
        </div>
      </div>

      {deskewError && !uploadedPhoto && (
        <div
          role="alert"
          className="rounded-lg border border-[#f59e0b]/60 bg-[#2a1808] px-3 py-2 text-xs text-[#fde68a] flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 text-[#f59e0b]" aria-hidden="true" />
          <span>{deskewError}</span>
        </div>
      )}

      {!uploadedPhoto ? (
        <div className="border-2 border-dashed border-[#2a2a2e] rounded-xl p-8 text-center space-y-2.5 bg-[#101012]">
          <p className="text-sm font-semibold text-[#f2efe8] m-0">
            No site photo loaded yet
          </p>
          <p className="text-xs text-[#a8a29a] m-0 max-w-lg mx-auto">
            Upload a photo from your phone/computer or choose a real work photo from Ray&apos;s Artist Portfolio to straighten perspective and calibrate real-world dimensions.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {/* Left pane: Source Photo + 4 Corner Pins */}
          <div className="bg-[#101012] border border-[#2a2a2e] rounded-lg p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#f2efe8]">
                1. Drag 4 Corner Pins (TL · TR · BR · BL) —{' '}
                <span className="text-[#a8a29a] font-normal">{uploadedPhoto.fileName}</span>
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setPins([
                      { x: 0.14, y: 0.14 },
                      { x: 0.86, y: 0.14 },
                      { x: 0.86, y: 0.86 },
                      { x: 0.14, y: 0.86 },
                    ])
                  }
                  className="px-2 py-1 rounded border border-[#2a2a2e] bg-[#18181b] text-[11px] text-[#cfc9bf] cursor-pointer"
                >
                  Reset pins
                </button>
                {uploadedPhoto.originalDataUrl && uploadedPhoto.deskew && (
                  <button
                    type="button"
                    onClick={handleUndoStraighten}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#f59e0b]/60 bg-[#1a1409] text-[11px] text-[#fde68a] cursor-pointer"
                  >
                    <Undo2 className="w-3 h-3" aria-hidden="true" />
                    Undo straighten
                  </button>
                )}
              </div>
            </div>

            <div className="w-full flex items-center justify-center bg-[#09090b] rounded border border-[#2a2a2e] p-1">
              <canvas
                ref={srcCanvasRef}
                onPointerDown={handleSrcPointerDown}
                onPointerMove={handleSrcPointerMove}
                onPointerUp={handleSrcPointerUp}
                onPointerCancel={handleSrcPointerUp}
                className="max-w-full max-h-[380px] w-auto h-auto object-contain cursor-crosshair touch-none"
              />
            </div>

            <button
              type="button"
              disabled={deskewBusy}
              onClick={() => void handleStraightenPhoto()}
              className="w-full py-2 px-4 rounded-lg bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#091526] font-bold text-xs cursor-pointer disabled:opacity-50"
            >
              {deskewBusy
                ? 'Running 4-Point Homography…'
                : uploadedPhoto.deskew
                  ? 'Re-Straighten Perspective & Update Workspace'
                  : 'Flatten & Straighten Perspective →'}
            </button>
          </div>

          {/* Right pane: Straightened Output + Scale Presets + Two-Point Calibration & Opening Measure */}
          <div className="bg-[#101012] border border-[#2a2a2e] rounded-lg p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#e8a317]">
                2. Two-Point Calibration &amp; Opening Measure
              </span>
              <span
                className={`text-[11px] px-2 py-0.5 rounded font-semibold ${
                  uploadedPhoto.calibration
                    ? 'bg-[#052e16] text-[#86efac] border border-[#166534]'
                    : 'bg-[#2a2010] text-[#fde68a] border border-[#f59e0b]/50'
                }`}
              >
                {uploadedPhoto.calibration && computedCalSummary?.pixelsPerInch
                  ? `Calibrated: ${computedCalSummary.pixelsPerInch.toFixed(1)} px/in`
                  : 'UNCALIBRATED'}
              </span>
            </div>

            {/* All 6 Scale Presets clearly labeled */}
            <div className="flex flex-wrap gap-1.5">
              {SCALE_PRESETS.map((preset) => {
                const active = selectedPresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setSelectedPresetId(preset.id);
                      setCustomLengthIn(preset.lengthIn.toFixed(3));
                    }}
                    className={`px-2 py-1 rounded border text-[11px] text-left cursor-pointer ${
                      active
                        ? 'border-[#e8a317] bg-[#242018] text-[#e8a317] font-semibold'
                        : 'border-[#2a2a2e] bg-[#18181b] text-[#cfc9bf] hover:border-[#c9883d]/60'
                    }`}
                  >
                    <span>{preset.shortLabel}</span>
                    <span className="block text-[9px] text-[#a8a29a]">
                      {preset.note}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <label className="inline-flex items-center gap-1.5 text-[#cfc9bf]">
                <span>Known Span (in):</span>
                <input
                  type="number"
                  min={0.5}
                  step="any"
                  value={customLengthIn}
                  onChange={(e) => {
                    setSelectedPresetId('');
                    setCustomLengthIn(e.target.value);
                  }}
                  className="w-24 px-2 py-1 rounded bg-[#18181b] border border-[#2a2a2e] text-white text-xs tabular-nums"
                />
              </label>

              <button
                type="button"
                onClick={() => {
                  setDstPts([]);
                  setDstMode('calibrate');
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-xs font-semibold cursor-pointer ${
                  dstMode === 'calibrate'
                    ? 'border-[#38bdf8] bg-[#38bdf8] text-[#091526]'
                    : 'border-[#2a2a2e] bg-[#18181b] text-[#7dd3fc]'
                }`}
              >
                <Ruler className="w-3.5 h-3.5" aria-hidden="true" />
                Tap 2 Scale Points
              </button>

              <button
                type="button"
                onClick={() => {
                  setDstPts([]);
                  setDstMode('measure');
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-xs font-semibold cursor-pointer ${
                  dstMode === 'measure'
                    ? 'border-[#e8a317] bg-[#e8a317] text-[#141210]'
                    : 'border-[#2a2a2e] bg-[#18181b] text-[#e8a317]'
                }`}
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                Measure Opening → 3D
              </button>
            </div>

            <div className="w-full flex items-center justify-center bg-[#09090b] rounded border border-[#2a2a2e] p-1">
              <canvas
                ref={dstCanvasRef}
                onPointerDown={handleDstPointerDown}
                className="max-w-full max-h-[340px] w-auto h-auto object-contain cursor-crosshair touch-manipulation"
              />
            </div>

            <p className="text-[11px] text-[#a8a29a] m-0">
              {dstMode === 'calibrate'
                ? dstPts.length === 1
                  ? 'Tap point 2 on the reference object to set pixels/inch.'
                  : 'Tap 2 endpoints on your known reference (e.g. Ray’s 500 mm default bar or 16 in block).'
                : dstMode === 'measure'
                  ? dstPts.length === 1
                    ? 'Tap opposite corner of the gate/railing opening.'
                    : 'Tap two opposite corners of the opening to send exact width × height straight to the 3D studio.'
                  : 'Choose a mode above.'}
            </p>

            {deskewError && (
              <p className="text-xs text-[#fca5a5] m-0 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                {deskewError}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
