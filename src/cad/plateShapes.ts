import * as THREE from 'three';

export type PlasmaPlateShape =
  | 'rectangle'
  | 'circle'
  | 'arch-top'
  | 'oval'
  | 'diamond'
  | 'hexagon'
  | 'triangle'
  | 'half-round'
  | 'custom';

export interface PlasmaPlateShapeParams {
  shape: PlasmaPlateShape;
  widthIn: number;
  heightIn: number;
  archHeightIn?: number;
  radiusIn?: number;
  cornerRadiusIn?: number;
}

export interface PlateShapeOption {
  id: PlasmaPlateShape;
  label: string;
  shortDesc: string;
  iconType: 'rect' | 'circle' | 'arch' | 'oval' | 'diamond' | 'hexagon' | 'triangle' | 'half-round' | 'custom';
  defaultArchRatio?: number;
}

export const PLASMA_PLATE_SHAPES: PlateShapeOption[] = [
  {
    id: 'rectangle',
    label: 'Rectangle',
    shortDesc: 'Standard structural plate / rectangular sign',
    iconType: 'rect',
  },
  {
    id: 'circle',
    label: 'Circle',
    shortDesc: 'Round disk, rosette or medallion blank',
    iconType: 'circle',
  },
  {
    id: 'arch-top',
    label: 'Arch-Top',
    shortDesc: 'Monument / tombstone / arched gate insert',
    iconType: 'arch',
    defaultArchRatio: 0.28,
  },
  {
    id: 'oval',
    label: 'Oval (Ellipse)',
    shortDesc: 'Architectural crest or elliptical medallion',
    iconType: 'oval',
  },
  {
    id: 'diamond',
    label: 'Diamond',
    shortDesc: '4-point rhombus / warning / lozenge plate',
    iconType: 'diamond',
  },
  {
    id: 'hexagon',
    label: 'Hexagon',
    shortDesc: '6-sided industrial bolt or honeycomb crest',
    iconType: 'hexagon',
  },
  {
    id: 'triangle',
    label: 'Triangle',
    shortDesc: 'Gusset plate, pediment or directional chevron',
    iconType: 'triangle',
  },
  {
    id: 'half-round',
    label: 'Half-Round',
    shortDesc: 'Semicircle fanlight, lunette or sunburst hood',
    iconType: 'half-round',
  },
  {
    id: 'custom',
    label: 'Custom Shape',
    shortDesc: 'Custom dimensions, arch rise & corner radius',
    iconType: 'custom',
  },
];

/**
 * Generates an SVG path 'd' string for the given shape within a box of (w, h)
 * centered at (x + w/2, y + h/2) or top-left (x, y).
 */
export function getPlateSvgPath(
  shape: PlasmaPlateShape,
  x: number,
  y: number,
  w: number,
  h: number,
  archHeight = 0,
  cornerRadius = 0,
): string {
  const right = x + w;
  const bottom = y + h;
  const cx = x + w / 2;
  const cy = y + h / 2;

  switch (shape) {
    case 'circle': {
      const r = Math.min(w, h) / 2;
      return `M ${cx - r} ${cy} A ${r} ${r} 0 1 0 ${cx + r} ${cy} A ${r} ${r} 0 1 0 ${cx - r} ${cy} Z`;
    }
    case 'arch-top': {
      const archH = Math.max(4, Math.min(h * 0.75, archHeight || h * 0.28));
      const shoulderY = y + archH;
      return `M ${x} ${bottom} L ${right} ${bottom} L ${right} ${shoulderY} C ${right} ${y - archH * 0.15}, ${x} ${y - archH * 0.15}, ${x} ${shoulderY} Z`;
    }
    case 'oval': {
      const rx = w / 2;
      const ry = h / 2;
      return `M ${x} ${cy} A ${rx} ${ry} 0 1 0 ${right} ${cy} A ${rx} ${ry} 0 1 0 ${x} ${cy} Z`;
    }
    case 'diamond': {
      return `M ${cx} ${y} L ${right} ${cy} L ${cx} ${bottom} L ${x} ${cy} Z`;
    }
    case 'hexagon': {
      const pts: Array<[number, number]> = [];
      for (let i = 0; i < 6; i++) {
        const ang = (i * Math.PI) / 3 - Math.PI / 6;
        pts.push([cx + (w / 2) * Math.cos(ang), cy + (h / 2) * Math.sin(ang)]);
      }
      return (
        pts.map(([px, py], i) => `${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`).join(' ') +
        ' Z'
      );
    }
    case 'triangle': {
      return `M ${x} ${bottom} L ${right} ${bottom} L ${cx} ${y} Z`;
    }
    case 'half-round': {
      const r = w / 2;
      return `M ${right} ${bottom} L ${x} ${bottom} A ${r} ${h} 0 0 1 ${right} ${bottom} Z`;
    }
    case 'custom': {
      if (cornerRadius > 0) {
        const cr = Math.min(cornerRadius, w / 4, h / 4);
        return `M ${x + cr} ${y} L ${right - cr} ${y} Q ${right} ${y} ${right} ${y + cr} L ${right} ${bottom - cr} Q ${right} ${bottom} ${right - cr} ${bottom} L ${x + cr} ${bottom} Q ${x} ${bottom} ${x} ${bottom - cr} L ${x} ${y + cr} Q ${x} ${y} ${x + cr} ${y} Z`;
      }
      return `M ${x} ${y} L ${right} ${y} L ${right} ${bottom} L ${x} ${bottom} Z`;
    }
    case 'rectangle':
    default: {
      return `M ${x} ${y} L ${right} ${y} L ${right} ${bottom} L ${x} ${bottom} Z`;
    }
  }
}

/**
 * Draws the shape on an HTML5 2D Canvas context.
 */
export function tracePlateCanvasPath(
  ctx: CanvasRenderingContext2D,
  shape: PlasmaPlateShape,
  x: number,
  y: number,
  w: number,
  h: number,
  archHeight = 0,
): void {
  const right = x + w;
  const bottom = y + h;
  const cx = x + w / 2;
  const cy = y + h / 2;

  ctx.beginPath();
  switch (shape) {
    case 'circle': {
      const r = Math.min(w, h) / 2;
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      break;
    }
    case 'arch-top': {
      const archH = Math.max(4, Math.min(h * 0.75, archHeight || h * 0.28));
      const shoulderY = y + archH;
      ctx.moveTo(x, bottom);
      ctx.lineTo(right, bottom);
      ctx.lineTo(right, shoulderY);
      ctx.bezierCurveTo(right, y - archH * 0.15, x, y - archH * 0.15, x, shoulderY);
      ctx.closePath();
      break;
    }
    case 'oval': {
      ctx.ellipse(cx, cy, w / 2, h / 2, 0, 0, Math.PI * 2);
      break;
    }
    case 'diamond': {
      ctx.moveTo(cx, y);
      ctx.lineTo(right, cy);
      ctx.lineTo(cx, bottom);
      ctx.lineTo(x, cy);
      ctx.closePath();
      break;
    }
    case 'hexagon': {
      for (let i = 0; i < 6; i++) {
        const ang = (i * Math.PI) / 3 - Math.PI / 6;
        const px = cx + (w / 2) * Math.cos(ang);
        const py = cy + (h / 2) * Math.sin(ang);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      break;
    }
    case 'triangle': {
      ctx.moveTo(x, bottom);
      ctx.lineTo(right, bottom);
      ctx.lineTo(cx, y);
      ctx.closePath();
      break;
    }
    case 'half-round': {
      ctx.moveTo(right, bottom);
      ctx.lineTo(x, bottom);
      ctx.ellipse(cx, bottom, w / 2, h, 0, Math.PI, 0, false);
      ctx.closePath();
      break;
    }
    case 'custom':
    case 'rectangle':
    default: {
      ctx.rect(x, y, w, h);
      break;
    }
  }
}

/**
 * Builds a genuine Three.js CCW Shape for the given plate geometry in feet units.
 * Centered around (0, 0).
 */
export function buildThreePlateShape(
  shape: PlasmaPlateShape,
  wFt: number,
  hFt: number,
  archHeightFt = 0,
  cornerRadiusFt = 0,
): THREE.Shape {
  const s = new THREE.Shape();
  const halfW = wFt / 2;
  const halfH = hFt / 2;

  switch (shape) {
    case 'circle': {
      const r = Math.min(halfW, halfH);
      // Three.js absarc CCW
      s.absarc(0, 0, r, 0, Math.PI * 2, false);
      break;
    }
    case 'arch-top': {
      const archRise = Math.max(0.08, Math.min(hFt * 0.7, archHeightFt || hFt * 0.28));
      const shoulderY = halfH - archRise;

      s.moveTo(-halfW, -halfH);
      s.lineTo(halfW, -halfH);
      s.lineTo(halfW, shoulderY);

      // Arc over crown: smooth bezier curve from right shoulder to left shoulder
      s.bezierCurveTo(
        halfW,
        halfH + archRise * 0.1,
        -halfW,
        halfH + archRise * 0.1,
        -halfW,
        shoulderY,
      );
      s.lineTo(-halfW, -halfH);
      s.closePath();
      break;
    }
    case 'oval': {
      s.absellipse(0, 0, halfW, halfH, 0, Math.PI * 2, false, 0);
      break;
    }
    case 'diamond': {
      s.moveTo(0, -halfH);
      s.lineTo(halfW, 0);
      s.lineTo(0, halfH);
      s.lineTo(-halfW, 0);
      s.closePath();
      break;
    }
    case 'hexagon': {
      for (let i = 0; i < 6; i++) {
        const ang = (i * Math.PI) / 3 - Math.PI / 6;
        const vx = halfW * Math.cos(ang);
        const vy = halfH * Math.sin(ang);
        if (i === 0) s.moveTo(vx, vy);
        else s.lineTo(vx, vy);
      }
      s.closePath();
      break;
    }
    case 'triangle': {
      s.moveTo(-halfW, -halfH);
      s.lineTo(halfW, -halfH);
      s.lineTo(0, halfH);
      s.closePath();
      break;
    }
    case 'half-round': {
      s.moveTo(halfW, -halfH);
      s.lineTo(-halfW, -halfH);
      s.absellipse(0, -halfH, halfW, hFt, 0, Math.PI, true, 0);
      s.closePath();
      break;
    }
    case 'custom': {
      if (cornerRadiusFt > 0) {
        const cr = Math.min(cornerRadiusFt, halfW * 0.45, halfH * 0.45);
        s.moveTo(-halfW + cr, -halfH);
        s.lineTo(halfW - cr, -halfH);
        s.quadraticCurveTo(halfW, -halfH, halfW, -halfH + cr);
        s.lineTo(halfW, halfH - cr);
        s.quadraticCurveTo(halfW, halfH, halfW - cr, halfH);
        s.lineTo(-halfW + cr, halfH);
        s.quadraticCurveTo(-halfW, halfH, -halfW, halfH - cr);
        s.lineTo(-halfW, -halfH + cr);
        s.quadraticCurveTo(-halfW, -halfH, -halfW + cr, -halfH);
        s.closePath();
        break;
      }
      s.moveTo(-halfW, -halfH);
      s.lineTo(halfW, -halfH);
      s.lineTo(halfW, halfH);
      s.lineTo(-halfW, halfH);
      s.closePath();
      break;
    }
    case 'rectangle':
    default: {
      s.moveTo(-halfW, -halfH);
      s.lineTo(halfW, -halfH);
      s.lineTo(halfW, halfH);
      s.lineTo(-halfW, halfH);
      s.closePath();
      break;
    }
  }

  return s;
}

/**
 * Returns formatted dimensions string with inches first and mm alongside,
 * tailored to each shape.
 */
export function formatShapeDimensions(params: PlasmaPlateShapeParams): string {
  const { shape, widthIn, heightIn, archHeightIn } = params;
  const wMm = (widthIn * 25.4).toFixed(1);
  const hMm = (heightIn * 25.4).toFixed(1);

  switch (shape) {
    case 'circle': {
      return `Circle: ${widthIn}" Ø (${wMm} mm) · Radius ${(widthIn / 2).toFixed(2)}"`;
    }
    case 'arch-top': {
      const archRise = (archHeightIn || heightIn * 0.28).toFixed(2);
      const archMm = ((archHeightIn || heightIn * 0.28) * 25.4).toFixed(1);
      return `Arch-Top: ${widthIn}" W × ${heightIn}" H (${wMm} × ${hMm} mm) · Crown Rise: ${archRise}" (${archMm} mm)`;
    }
    case 'oval': {
      return `Oval: ${widthIn}" Major × ${heightIn}" Minor (${wMm} × ${hMm} mm)`;
    }
    case 'diamond': {
      return `Diamond: ${widthIn}" Corner Span × ${heightIn}" Height (${wMm} × ${hMm} mm)`;
    }
    case 'hexagon': {
      return `Hexagon: ${widthIn}" W × ${heightIn}" H (${wMm} × ${hMm} mm)`;
    }
    case 'triangle': {
      return `Triangle: ${widthIn}" Base × ${heightIn}" Height (${wMm} × ${hMm} mm)`;
    }
    case 'half-round': {
      return `Half-Round: ${widthIn}" Base Diameter × ${heightIn}" Rise (${wMm} × ${hMm} mm)`;
    }
    case 'custom': {
      return `Custom: ${widthIn}" W × ${heightIn}" H (${wMm} × ${hMm} mm)`;
    }
    case 'rectangle':
    default: {
      return `Rectangle: ${widthIn}" W × ${heightIn}" H (${wMm} × ${hMm} mm)`;
    }
  }
}

/**
 * Returns normalized [nx, ny] (0..1) boundary vertices for the shape.
 * Used for drawing, isometric affine projection, and DXF contours.
 */
export function getPlateContourNorm(
  shape: PlasmaPlateShape,
  archRatio: number | PlasmaPlateShapeParams = 0.28,
): Array<[number, number]> {
  const ratio =
    typeof archRatio === 'number'
      ? archRatio
      : archRatio?.archHeightIn && archRatio?.heightIn
        ? Math.min(0.8, Math.max(0.1, archRatio.archHeightIn / archRatio.heightIn))
        : 0.28;

  switch (shape) {
    case 'circle': {
      const pts: Array<[number, number]> = [];
      const n = 48;
      for (let i = 0; i < n; i++) {
        const theta = (i / n) * Math.PI * 2;
        pts.push([
          +(0.5 + 0.5 * Math.cos(theta)).toFixed(4),
          +(0.5 + 0.5 * Math.sin(theta)).toFixed(4),
        ]);
      }
      return pts;
    }
    case 'oval': {
      const pts: Array<[number, number]> = [];
      const n = 48;
      for (let i = 0; i < n; i++) {
        const theta = (i / n) * Math.PI * 2;
        pts.push([
          +(0.5 + 0.5 * Math.cos(theta)).toFixed(4),
          +(0.5 + 0.5 * Math.sin(theta)).toFixed(4),
        ]);
      }
      return pts;
    }
    case 'arch-top': {
      const pts: Array<[number, number]> = [
        [0, 1],
        [1, 1],
        [1, Math.max(0.1, Math.min(0.8, ratio))],
      ];
      const shoulderY = Math.max(0.1, Math.min(0.8, ratio));
      const arcN = 24;
      for (let i = 0; i <= arcN; i++) {
        const t = i / arcN; // 0 (right) to 1 (left)
        const ang = t * Math.PI;
        const ax = 0.5 + 0.5 * Math.cos(ang);
        const ay = shoulderY * (1 - Math.sin(ang));
        pts.push([+ax.toFixed(4), +Math.max(0, ay).toFixed(4)]);
      }
      pts.push([0, shoulderY]);
      return pts;
    }
    case 'diamond': {
      return [
        [0.5, 0],
        [1, 0.5],
        [0.5, 1],
        [0, 0.5],
      ];
    }
    case 'hexagon': {
      const pts: Array<[number, number]> = [];
      for (let i = 0; i < 6; i++) {
        const ang = (i * Math.PI) / 3 - Math.PI / 6;
        pts.push([
          +(0.5 + 0.5 * Math.cos(ang)).toFixed(4),
          +(0.5 + 0.5 * Math.sin(ang)).toFixed(4),
        ]);
      }
      return pts;
    }
    case 'triangle': {
      return [
        [0, 1],
        [1, 1],
        [0.5, 0],
      ];
    }
    case 'half-round': {
      const pts: Array<[number, number]> = [[1, 1], [0, 1]];
      const n = 32;
      for (let i = 0; i <= n; i++) {
        const ang = Math.PI - (i / n) * Math.PI;
        const hx = 0.5 + 0.5 * Math.cos(ang);
        const hy = 1 - Math.sin(ang);
        pts.push([+hx.toFixed(4), +Math.max(0, hy).toFixed(4)]);
      }
      return pts;
    }
    case 'custom':
    case 'rectangle':
    default: {
      return [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ];
    }
  }
}
