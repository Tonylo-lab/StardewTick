/**
 * 橡皮擦命中检测：判断鼠标位置是否碰到某个画图对象。
 * 按住鼠标中键（滚轮）拖动时使用。只处理画图 overlay，指标不是 overlay，天然不会被擦掉。
 * 几何形状与 KLineChart 内置 overlay / overlays.ts 里自定义 overlay 的绘制方式保持一致。
 */
import type { Chart, Overlay } from 'klinecharts';
import { L } from './i18n';

interface Pt {
  x: number;
  y: number;
}

/** 命中容差（像素） */
const TOL = 6;

function distToSegment(p: Pt, a: Pt, b: Pt) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function nearPolyline(p: Pt, pts: Pt[], tol = TOL) {
  if (pts.length === 1) return Math.hypot(p.x - pts[0].x, p.y - pts[0].y) <= tol;
  for (let i = 1; i < pts.length; i++) if (distToSegment(p, pts[i - 1], pts[i]) <= tol) return true;
  return false;
}

/** 点到「经过 a、方向 a→b 的无限直线」的有符号距离 */
function signedDist(p: Pt, a: Pt, b: Pt) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  return ((p.x - a.x) * dy - (p.y - a.y) * dx) / len;
}

function insidePolygon(p: Pt, pts: Pt[]) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i];
    const b = pts[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

function inBox(p: Pt, x0: number, y0: number, x1: number, y1: number, pad = 0) {
  return p.x >= Math.min(x0, x1) - pad && p.x <= Math.max(x0, x1) + pad && p.y >= Math.min(y0, y1) - pad && p.y <= Math.max(y0, y1) + pad;
}

let measureCtx: CanvasRenderingContext2D | null = null;
function textWidth(text: string, size: number) {
  measureCtx ??= document.createElement('canvas').getContext('2d');
  if (!measureCtx) return text.length * size;
  measureCtx.font = `${size}px FusionPixel, monospace`;
  return measureCtx.measureText(text).width;
}

/** p 为相对 overlay 所在窗格主图区的坐标；w/h 为主图区宽高 */
function hit(o: Overlay, c: Pt[], p: Pt, w: number, h: number): boolean {
  if (c.length === 0) return false;
  const [a, b] = c;
  const st = o.styles as { text?: { size?: number } } | null;
  const fontSize = st?.text?.size ?? 12;
  switch (o.name) {
    case 'segment':
    case 'pxArrow':
    case 'brush':
    case 'pxABCD':
    case 'pxThreeWaves':
    case 'pxFiveWaves':
      return nearPolyline(p, c);
    case 'horizontalSegment':
    case 'verticalSegment':
      return nearPolyline(p, c.slice(0, 2));
    case 'straightLine':
      return !!b && Math.abs(signedDist(p, a, b)) <= TOL;
    case 'rayLine': {
      if (!b) return false;
      // 沿 a→b 方向延长到足够远
      const k = (w + h) * 4 / (Math.hypot(b.x - a.x, b.y - a.y) || 1);
      return distToSegment(p, a, { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }) <= TOL;
    }
    case 'parallelStraightLine':
    case 'priceChannelLine': {
      if (!b) return false;
      const d = signedDist(p, a, b);
      const offsets = [0];
      if (c[2]) {
        const off = signedDist(c[2], a, b);
        offsets.push(off);
        if (o.name === 'priceChannelLine') offsets.push(-off);
      }
      return offsets.some((off) => Math.abs(d - off) <= TOL);
    }
    case 'horizontalStraightLine':
    case 'simpleTag':
      return Math.abs(p.y - a.y) <= TOL;
    case 'horizontalRayLine': {
      const endX = b && a.x < b.x ? w : 0;
      return distToSegment(p, a, { x: endX, y: a.y }) <= TOL;
    }
    case 'priceLine':
      return distToSegment(p, a, { x: w, y: a.y }) <= TOL || inBox(p, a.x, a.y - fontSize - 2, a.x + 70, a.y);
    case 'verticalStraightLine':
      return Math.abs(p.x - a.x) <= TOL;
    case 'verticalRayLine': {
      const endY = b && a.y < b.y ? h : 0;
      return distToSegment(p, a, { x: a.x, y: endY }) <= TOL;
    }
    case 'fibonacciLine': {
      if (!b) return false;
      if (distToSegment(p, a, b) <= TOL) return true;
      const startX = Math.min(a.x, b.x);
      const endX = Math.max(a.x, b.x);
      if (p.x < startX - TOL || p.x > endX + TOL) return false;
      const levels = [1, 0.786, 0.618, 0.5, 0.382, 0.236, 0];
      return levels.some((lv) => Math.abs(p.y - (b.y + (a.y - b.y) * lv)) <= TOL);
    }
    case 'pxFibExtension': {
      if (nearPolyline(p, c)) return true;
      if (c.length < 3) return false;
      const levels = [0, 0.382, 0.618, 1, 1.272, 1.618, 2, 2.618];
      return p.x >= c[2].x - TOL && levels.some((lv) => Math.abs(p.y - (c[2].y + (b.y - a.y) * lv)) <= TOL);
    }
    case 'pxRect':
    case 'pxMeasure':
      return !!b && inBox(p, a.x, a.y, b.x, b.y, TOL);
    case 'pxCircle':
      return !!b && Math.hypot(p.x - a.x, p.y - a.y) <= Math.hypot(b.x - a.x, b.y - a.y) + TOL;
    case 'pxTriangle':
      return c.length >= 3 ? insidePolygon(p, c) || nearPolyline(p, [...c, c[0]]) : nearPolyline(p, c);
    case 'pxParallelogram': {
      if (c.length < 3) return nearPolyline(p, c);
      const [pa, pb, pc] = c;
      const poly = [pa, pb, pc, { x: pa.x + pc.x - pb.x, y: pa.y + pc.y - pb.y }];
      return insidePolygon(p, poly) || nearPolyline(p, [...poly, pa]);
    }
    case 'pxXABCD':
      return nearPolyline(p, c) || (c.length >= 3 && insidePolygon(p, c.slice(0, 3))) || (c.length >= 5 && insidePolygon(p, c.slice(2, 5)));
    case 'pxText': {
      const text = typeof o.extendData === 'string' && o.extendData ? o.extendData : L('双击编辑文字', 'Double-click to edit');
      const tw = textWidth(text, fontSize);
      return inBox(p, a.x - 2, a.y - fontSize / 2 - 4, a.x + tw + 8, a.y + fontSize / 2 + 4, 2);
    }
    case 'simpleAnnotation': {
      const text = typeof o.extendData === 'string' ? o.extendData : '';
      const tw = textWidth(text, fontSize);
      const top = a.y - 61;
      return distToSegment(p, { x: a.x, y: a.y - 6 }, { x: a.x, y: top }) <= TOL || inBox(p, a.x - tw / 2, top - fontSize - 4, a.x + tw / 2, top, 3);
    }
    default:
      return nearPolyline(p, c);
  }
}

/**
 * 找出被 (x, y)（相对图表根节点）擦到的画图 id。
 * from 为上一次鼠标位置，会沿途采样，快速划过也不会漏掉细线。
 */
export function erasableAt(chart: Chart, overlays: Overlay[], from: Pt | null, to: Pt): string[] {
  const samples: Pt[] = [];
  if (from) {
    const n = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 3));
    for (let i = 1; i <= n; i++) samples.push({ x: from.x + ((to.x - from.x) * i) / n, y: from.y + ((to.y - from.y) * i) / n });
  } else {
    samples.push(to);
  }
  const ids: string[] = [];
  for (const o of overlays) {
    // 窗格的 top 相对图表根节点；主图区的 left/width 用于排除右侧 Y 轴
    const pane = chart.getSize(o.paneId, 'root');
    const main = chart.getSize(o.paneId, 'main');
    if (!pane || !main) continue;
    const bound = { left: main.left, top: pane.top, width: main.width, height: pane.height };
    const coords = chart.convertToPixel(o.points, { paneId: o.paneId }) as Array<Partial<Pt>>;
    const c = coords.filter((q): q is Pt => typeof q.x === 'number' && typeof q.y === 'number');
    if (c.length === 0) continue;
    const hitAny = samples.some((s) => {
      const p = { x: s.x - bound.left, y: s.y - bound.top };
      if (p.x < 0 || p.y < 0 || p.x > bound.width || p.y > bound.height) return false;
      return hit(o, c, p, bound.width, bound.height);
    });
    if (hitAny) ids.push(o.id);
  }
  return ids;
}
