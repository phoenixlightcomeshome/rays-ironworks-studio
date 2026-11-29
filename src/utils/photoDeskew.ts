/**
 * Portable 4-point perspective deskew (homography) and per-photo scale math
 * for Ray's Ironworks Design Studio.
 *
 * Pure TypeScript + HTML5 Canvas ImageData math — no UI or framework imports.
 * Browser-only, zero network calls.
 */

export interface Point2D {
  x: number;
  y: number;
}

/** 3x3 row-major matrix stored as 9 numbers. */
export type Matrix3x3 = [
  number, number, number,
  number, number, number,
  number, number, number,
];

export interface ScalePreset {
  id: string;
  label: string;
  shortLabel: string;
  lengthIn: number;
  lengthMm: number;
  category: 'ray-default' | 'standard';
  note: string;
}

export interface RectifyOptions {
  /** Maximum width or height in pixels for the rectified output canvas. Default 1800. */
  maxOutputDimension?: number;
  /** Whether to expand output bounds to keep the surrounding photo scene. Default true. */
  preserveFullScene?: boolean;
}

export interface RectifyResult {
  imageData: ImageData;
  width: number;
  height: number;
  /** Homography mapping original image coordinates -> rectified output canvas coordinates. */
  homographyToRectified: Matrix3x3;
  /** The 4 corner pins mapped into the rectified output canvas coordinates. */
  rectifiedQuad: [Point2D, Point2D, Point2D, Point2D];
}

export interface CalibrationExport {
  rectifiedWidthPx: number;
  rectifiedHeightPx: number;
  pixelsPerInch: number | null;
  knownLengthIn: number | null;
  presetUsedOrNull: string | null;
}

export const MM_PER_INCH = 25.4;

/**
 * Calibration presets:
 * - Ray's 500 mm default is explicitly labeled as Ray's calibration default.
 * - All other presets are standard real-world sizes, labeled as standard sizes.
 */
export const SCALE_PRESETS: readonly ScalePreset[] = [
  {
    id: 'ray-500mm',
    label: "Ray's 500 mm (19.685 in)",
    shortLabel: "Ray's 500 mm",
    lengthIn: 500 / MM_PER_INCH,
    lengthMm: 500,
    category: 'ray-default',
    note: "Ray's calibration default",
  },
  {
    id: 'paper-long-11',
    label: '8.5 × 11 in sheet of paper — 11 in edge (279.4 mm)',
    shortLabel: '11 in (Paper long)',
    lengthIn: 11,
    lengthMm: 279.4,
    category: 'standard',
    note: 'Standard size',
  },
  {
    id: 'paper-short-8.5',
    label: '8.5 × 11 in sheet of paper — 8.5 in edge (215.9 mm)',
    shortLabel: '8.5 in (Paper short)',
    lengthIn: 8.5,
    lengthMm: 215.9,
    category: 'standard',
    note: 'Standard size',
  },
  {
    id: 'cinder-block-16',
    label: '16 in cinder block (406.4 mm)',
    shortLabel: '16 in cinder block',
    lengthIn: 16,
    lengthMm: 406.4,
    category: 'standard',
    note: 'Standard size',
  },
  {
    id: 'brick-8',
    label: '8 in brick (203.2 mm)',
    shortLabel: '8 in brick',
    lengthIn: 8,
    lengthMm: 203.2,
    category: 'standard',
    note: 'Standard size',
  },
  {
    id: 'walk-door-36',
    label: '36 in walk door (914.4 mm)',
    shortLabel: '36 in walk door',
    lengthIn: 36,
    lengthMm: 914.4,
    category: 'standard',
    note: 'Standard size',
  },
] as const;

export function inchesToMm(inches: number): number {
  return inches * MM_PER_INCH;
}

export function mmToInches(mm: number): number {
  return mm / MM_PER_INCH;
}

export function distanceBetweenPoints(a: Point2D, b: Point2D): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/**
 * Checks if a file is an Apple HEIC/HEIF image that standard browsers cannot decode natively.
 */
export function isHeicFile(file: { name: string; type: string }): boolean {
  const mime = (file.type || '').toLowerCase();
  if (mime === 'image/heic' || mime === 'image/heif' || mime === 'image/heic-sequence' || mime === 'image/heif-sequence') {
    return true;
  }
  const lowerName = (file.name || '').toLowerCase();
  return lowerName.endsWith('.heic') || lowerName.endsWith('.heif');
}

/**
 * Validates that 4 ordered points [TL, TR, BR, BL] form a non-degenerate convex quadrilateral.
 */
export function isConvexQuad(quad: readonly [Point2D, Point2D, Point2D, Point2D]): boolean {
  let sign = 0;
  for (let i = 0; i < 4; i++) {
    const p0 = quad[i];
    const p1 = quad[(i + 1) % 4];
    const p2 = quad[(i + 2) % 4];
    const dx1 = p1.x - p0.x;
    const dy1 = p1.y - p0.y;
    const dx2 = p2.x - p1.x;
    const dy2 = p2.y - p1.y;
    const cross = dx1 * dy2 - dy1 * dx2;
    if (Math.abs(cross) < 1e-3) {
      return false;
    }
    const currentSign = cross > 0 ? 1 : -1;
    if (sign === 0) {
      sign = currentSign;
    } else if (sign !== currentSign) {
      return false;
    }
  }
  return true;
}

/**
 * Solves an 8x8 linear system A * x = b using Gaussian elimination with partial pivoting.
 */
function solveLinearSystem8(A: number[][], b: number[]): number[] {
  const n = 8;
  const M = A.map((row, idx) => [...row, b[idx]]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxVal = Math.abs(M[col][col]);
    for (let row = col + 1; row < n; row++) {
      const val = Math.abs(M[row][col]);
      if (val > maxVal) {
        maxVal = val;
        pivotRow = row;
      }
    }

    if (maxVal < 1e-12) {
      throw new Error('Corner pins are collinear or degenerate; spread the 4 pins across a rectangle.');
    }

    if (pivotRow !== col) {
      const tmp = M[col];
      M[col] = M[pivotRow];
      M[pivotRow] = tmp;
    }

    const pivot = M[col][col];
    for (let j = col; j <= n; j++) {
      M[col][j] /= pivot;
    }

    for (let row = 0; row < n; row++) {
      if (row === col) continue;
      const factor = M[row][col];
      if (Math.abs(factor) < 1e-15) continue;
      for (let j = col; j <= n; j++) {
        M[row][j] -= factor * M[col][j];
      }
    }
  }

  return M.map((row) => row[n]);
}

/**
 * Computes a 3x3 projective homography H mapping 4 source points -> 4 destination points.
 * Uses normalized DLT-style direct 8-DOF solution with h[8] = 1.
 */
export function computeHomography(
  src: readonly [Point2D, Point2D, Point2D, Point2D],
  dst: readonly [Point2D, Point2D, Point2D, Point2D],
): Matrix3x3 {
  if (!isConvexQuad(src)) {
    throw new Error('The 4 source pins must form a non-crossed quadrilateral.');
  }

  const A: number[][] = [];
  const b: number[] = [];

  for (let i = 0; i < 4; i++) {
    const sx = src[i].x;
    const sy = src[i].y;
    const dx = dst[i].x;
    const dy = dst[i].y;

    A.push([sx, sy, 1, 0, 0, 0, -dx * sx, -dx * sy]);
    b.push(dx);

    A.push([0, 0, 0, sx, sy, 1, -dy * sx, -dy * sy]);
    b.push(dy);
  }

  const h = solveLinearSystem8(A, b);
  return [h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], 1];
}

/**
 * Inverts a 3x3 matrix. Throws if singular.
 */
export function invertMatrix3x3(m: Matrix3x3): Matrix3x3 {
  const [a, b, c, d, e, f, g, h, i] = m;
  const A = e * i - f * h;
  const B = -(d * i - f * g);
  const C = d * h - e * g;
  const D = -(b * i - c * h);
  const E = a * i - c * g;
  const F = -(a * h - b * g);
  const G = b * f - c * e;
  const H = -(a * f - c * d);
  const I = a * e - b * d;

  const det = a * A + b * B + c * C;
  if (Math.abs(det) < 1e-12) {
    throw new Error('Homography matrix is singular and cannot be inverted.');
  }

  const invDet = 1 / det;
  return [
    A * invDet, D * invDet, G * invDet,
    B * invDet, E * invDet, H * invDet,
    C * invDet, F * invDet, I * invDet,
  ];
}

/**
 * Multiplies two 3x3 row-major matrices (a * b).
 */
export function multiplyMatrix3x3(a: Matrix3x3, b: Matrix3x3): Matrix3x3 {
  return [
    a[0] * b[0] + a[1] * b[3] + a[2] * b[6],
    a[0] * b[1] + a[1] * b[4] + a[2] * b[7],
    a[0] * b[2] + a[1] * b[5] + a[2] * b[8],

    a[3] * b[0] + a[4] * b[3] + a[5] * b[6],
    a[3] * b[1] + a[4] * b[4] + a[5] * b[7],
    a[3] * b[2] + a[4] * b[5] + a[5] * b[8],

    a[6] * b[0] + a[7] * b[3] + a[8] * b[6],
    a[6] * b[1] + a[7] * b[4] + a[8] * b[7],
    a[6] * b[2] + a[7] * b[5] + a[8] * b[8],
  ];
}

/**
 * Applies a 3x3 projective homography to a 2D point.
 */
export function applyHomography(H: Matrix3x3, p: Point2D): { x: number; y: number; w: number } {
  const denom = H[6] * p.x + H[7] * p.y + H[8];
  return {
    x: (H[0] * p.x + H[1] * p.y + H[2]) / denom,
    y: (H[3] * p.x + H[4] * p.y + H[5]) / denom,
    w: denom,
  };
}

/**
 * Estimates the natural width and height of the target rectangle defined by
 * [TL, TR, BR, BL] using Zhang's planar rectangle aspect recovery when perspective
 * cues exist, falling back smoothly to edge-length averages.
 */
export function estimateTargetRectSize(
  srcQuad: readonly [Point2D, Point2D, Point2D, Point2D],
  imageWidth: number,
  imageHeight: number,
): { width: number; height: number } {
  const [tl, tr, br, bl] = srcQuad;
  const avgW = (distanceBetweenPoints(tl, tr) + distanceBetweenPoints(bl, br)) / 2;
  const avgH = (distanceBetweenPoints(tl, bl) + distanceBetweenPoints(tr, br)) / 2;

  const fallbackAspect = avgW / Math.max(1, avgH);

  // Center coordinates around principal point (center of image)
  const cx = imageWidth / 2;
  const cy = imageHeight / 2;
  const centeredSrc: [Point2D, Point2D, Point2D, Point2D] = [
    { x: tl.x - cx, y: tl.y - cy },
    { x: tr.x - cx, y: tr.y - cy },
    { x: br.x - cx, y: br.y - cy },
    { x: bl.x - cx, y: bl.y - cy },
  ];
  const unitDst: [Point2D, Point2D, Point2D, Point2D] = [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 1, y: 1 },
    { x: 0, y: 1 },
  ];

  let aspect = fallbackAspect;
  try {
    const HunitToImg = computeHomography(unitDst, centeredSrc);
    const h11 = HunitToImg[0];
    const h21 = HunitToImg[3];
    const h31 = HunitToImg[6];
    const h12 = HunitToImg[1];
    const h22 = HunitToImg[4];
    const h32 = HunitToImg[7];

    const maxDim = Math.max(imageWidth, imageHeight);
    let fSq = (0.9 * maxDim) ** 2;

    if (Math.abs(h31 * h32) > 1e-6) {
      const candidateFSq = -(h11 * h12 + h21 * h22) / (h31 * h32);
      if (candidateFSq > (0.35 * maxDim) ** 2 && candidateFSq < (4.0 * maxDim) ** 2) {
        fSq = candidateFSq;
      }
    }

    const norm1Sq = (h11 * h11 + h21 * h21) / fSq + h31 * h31;
    const norm2Sq = (h12 * h12 + h22 * h22) / fSq + h32 * h32;
    if (norm1Sq > 0 && norm2Sq > 0) {
      const estimated = Math.sqrt(norm1Sq / norm2Sq);
      // Guard against extreme pin configurations
      const minRatio = fallbackAspect * 0.45;
      const maxRatio = fallbackAspect * 2.25;
      aspect = Math.min(maxRatio, Math.max(minRatio, estimated));
    }
  } catch {
    aspect = fallbackAspect;
  }

  // Keep output scale aligned with the source pixel density
  const area = Math.max(1, avgW * avgH);
  const width = Math.max(16, Math.round(Math.sqrt(area * aspect)));
  const height = Math.max(16, Math.round(Math.sqrt(area / aspect)));
  return { width, height };
}

/**
 * Performs a true 4-point perspective warp (homography) on source ImageData
 * using inverse mapping and bilinear interpolation.
 */
export function rectifyImageData(
  source: ImageData,
  srcQuad: readonly [Point2D, Point2D, Point2D, Point2D],
  options: RectifyOptions = {},
): RectifyResult {
  if (!isConvexQuad(srcQuad)) {
    throw new Error('Corner pins must form a valid non-crossed rectangle before straightening.');
  }

  const maxOutputDimension = options.maxOutputDimension ?? 1800;
  const preserveFullScene = options.preserveFullScene ?? true;

  const { width: rectW, height: rectH } = estimateTargetRectSize(
    srcQuad,
    source.width,
    source.height,
  );

  const targetRect: [Point2D, Point2D, Point2D, Point2D] = [
    { x: 0, y: 0 },
    { x: rectW, y: 0 },
    { x: rectW, y: rectH },
    { x: 0, y: rectH },
  ];

  const H = computeHomography(srcQuad, targetRect);

  // Determine bounding box in rectified space
  let minX = 0;
  let minY = 0;
  let maxX = rectW;
  let maxY = rectH;

  if (preserveFullScene) {
    // Sample perimeter of source image to keep surrounding scene without shooting past horizon
    const samples: Point2D[] = [];
    const steps = 16;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      samples.push({ x: t * source.width, y: 0 });
      samples.push({ x: source.width, y: t * source.height });
      samples.push({ x: t * source.width, y: source.height });
      samples.push({ x: 0, y: t * source.height });
    }

    const marginClampX = rectW * 1.4;
    const marginClampY = rectH * 1.4;

    for (const pt of samples) {
      const mapped = applyHomography(H, pt);
      // Only include points cleanly in front of the camera plane
      if (mapped.w > 0.15) {
        const clampedX = Math.max(-marginClampX, Math.min(rectW + marginClampX, mapped.x));
        const clampedY = Math.max(-marginClampY, Math.min(rectH + marginClampY, mapped.y));
        minX = Math.min(minX, clampedX);
        minY = Math.min(minY, clampedY);
        maxX = Math.max(maxX, clampedX);
        maxY = Math.max(maxY, clampedY);
      }
    }
  }

  const rawOutW = Math.max(1, maxX - minX);
  const rawOutH = Math.max(1, maxY - minY);
  const scale = Math.min(1, maxOutputDimension / Math.max(rawOutW, rawOutH));

  const outW = Math.max(1, Math.round(rawOutW * scale));
  const outH = Math.max(1, Math.round(rawOutH * scale));

  // Shift and scale rectified coords so (minX, minY) -> (0, 0) in output canvas
  const viewportTransform: Matrix3x3 = [
    scale, 0, -minX * scale,
    0, scale, -minY * scale,
    0, 0, 1,
  ];

  const HFinal = multiplyMatrix3x3(viewportTransform, H);
  const HInv = invertMatrix3x3(HFinal);

  const outData = new Uint8ClampedArray(outW * outH * 4);
  const srcData = source.data;
  const srcW = source.width;
  const srcH = source.height;

  const h0 = HInv[0], h1 = HInv[1], h2 = HInv[2];
  const h3 = HInv[3], h4 = HInv[4], h5 = HInv[5];
  const h6 = HInv[6], h7 = HInv[7], h8 = HInv[8];

  for (let y = 0; y < outH; y++) {
    const rowBaseU = h1 * y + h2;
    const rowBaseV = h4 * y + h5;
    const rowBaseW = h7 * y + h8;
    const outRowOffset = y * outW * 4;

    for (let x = 0; x < outW; x++) {
      const w = h6 * x + rowBaseW;
      if (Math.abs(w) < 1e-7) continue;

      const invW = 1 / w;
      const sx = (h0 * x + rowBaseU) * invW;
      const sy = (h3 * x + rowBaseV) * invW;

      if (sx < 0 || sy < 0 || sx >= srcW - 1 || sy >= srcH - 1) {
        continue;
      }

      const x0 = sx | 0;
      const y0 = sy | 0;
      const fx = sx - x0;
      const fy = sy - y0;
      const oneMinusFx = 1 - fx;
      const oneMinusFy = 1 - fy;

      const w00 = oneMinusFx * oneMinusFy;
      const w10 = fx * oneMinusFy;
      const w01 = oneMinusFx * fy;
      const w11 = fx * fy;

      const idx00 = (y0 * srcW + x0) * 4;
      const idx10 = idx00 + 4;
      const idx01 = idx00 + srcW * 4;
      const idx11 = idx01 + 4;

      const outIdx = outRowOffset + x * 4;
      outData[outIdx] =
        srcData[idx00] * w00 +
        srcData[idx10] * w10 +
        srcData[idx01] * w01 +
        srcData[idx11] * w11;
      outData[outIdx + 1] =
        srcData[idx00 + 1] * w00 +
        srcData[idx10 + 1] * w10 +
        srcData[idx01 + 1] * w01 +
        srcData[idx11 + 1] * w11;
      outData[outIdx + 2] =
        srcData[idx00 + 2] * w00 +
        srcData[idx10 + 2] * w10 +
        srcData[idx01 + 2] * w01 +
        srcData[idx11 + 2] * w11;
      outData[outIdx + 3] =
        srcData[idx00 + 3] * w00 +
        srcData[idx10 + 3] * w10 +
        srcData[idx01 + 3] * w01 +
        srcData[idx11 + 3] * w11;
    }
  }

  const imageData = new ImageData(outData, outW, outH);

  const rectifiedQuad: [Point2D, Point2D, Point2D, Point2D] = [
    { x: (0 - minX) * scale, y: (0 - minY) * scale },
    { x: (rectW - minX) * scale, y: (0 - minY) * scale },
    { x: (rectW - minX) * scale, y: (rectH - minY) * scale },
    { x: (0 - minX) * scale, y: (rectH - minY) * scale },
  ];

  return {
    imageData,
    width: outW,
    height: outH,
    homographyToRectified: HFinal,
    rectifiedQuad,
  };
}

/**
 * Convenience wrapper that reads an HTMLImageElement onto an offscreen canvas
 * and runs 4-point perspective rectification.
 */
export function rectifyImage(
  image: HTMLImageElement,
  srcQuad: readonly [Point2D, Point2D, Point2D, Point2D],
  options: RectifyOptions = {},
): RectifyResult {
  const srcW = image.naturalWidth || image.width;
  const srcH = image.naturalHeight || image.height;
  if (srcW <= 0 || srcH <= 0) {
    throw new Error('Image has invalid dimensions.');
  }

  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = srcW;
  srcCanvas.height = srcH;
  const ctx = srcCanvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser could not create a 2D canvas context.');
  }

  ctx.drawImage(image, 0, 0, srcW, srcH);
  const srcImageData = ctx.getImageData(0, 0, srcW, srcH);
  return rectifyImageData(srcImageData, srcQuad, options);
}

/**
 * Computes pixels per inch from two tapped points on the rectified photo
 * and a known real-world length in inches.
 */
export function pixelsPerInchFromScale(
  pointA: Point2D,
  pointB: Point2D,
  knownLengthIn: number,
): number | null {
  if (!Number.isFinite(knownLengthIn) || knownLengthIn <= 0) {
    return null;
  }
  const pixelDist = distanceBetweenPoints(pointA, pointB);
  if (!Number.isFinite(pixelDist) || pixelDist < 1) {
    return null;
  }
  return pixelDist / knownLengthIn;
}

/**
 * Computes the photo's real-world width in inches from pixel width and scale.
 */
export function photoWidthInches(
  rectifiedWidthPx: number,
  pixelsPerInch: number | null,
): number | null {
  if (!pixelsPerInch || !Number.isFinite(pixelsPerInch) || pixelsPerInch <= 0) {
    return null;
  }
  return rectifiedWidthPx / pixelsPerInch;
}

/**
 * Computes what percentage of the photo's width a two-point span covers.
 * Used while the photo is still uncalibrated.
 */
export function spanPercentOfPhotoWidth(
  pointA: Point2D,
  pointB: Point2D,
  photoWidthPx: number,
): number {
  if (photoWidthPx <= 0) return 0;
  return (distanceBetweenPoints(pointA, pointB) / photoWidthPx) * 100;
}

/**
 * Builds the standardized calibration JSON payload for Ray's Ironworks Design Studio.
 */
export function buildCalibrationExport(params: {
  rectifiedWidthPx: number;
  rectifiedHeightPx: number;
  pixelsPerInch: number | null;
  knownLengthIn: number | null;
  presetUsedOrNull: string | null;
}): CalibrationExport {
  return {
    rectifiedWidthPx: params.rectifiedWidthPx,
    rectifiedHeightPx: params.rectifiedHeightPx,
    pixelsPerInch: params.pixelsPerInch !== null ? Number(params.pixelsPerInch.toFixed(4)) : null,
    knownLengthIn: params.knownLengthIn !== null ? Number(params.knownLengthIn.toFixed(4)) : null,
    presetUsedOrNull: params.presetUsedOrNull,
  };
}
