/**
 * 自定义画图工具（KLineChart overlay）。
 * 参考 TradingView 的常用画图工具，用 KLineChart 的 overlay 模板实现：
 * 箭头、矩形、圆、三角形、平行四边形、斐波那契回撤（覆盖内置）、斐波那契扩展、测量、文字、ABCD、XABCD、三浪、五浪。
 */
import { registerOverlay, type Chart, type Coordinate, type OverlayFigure, type OverlayTemplate } from 'klinecharts';
import { L } from './i18n';

const FONT = 'FusionPixel, monospace';

/** 涨跌颜色由 KlineChart 在主题变化时更新 */
export const overlayPalette = { up: '#d1372b', down: '#1f8f4a' };

function precisionOf(chart: Chart) {
  return chart.getSymbol()?.pricePrecision ?? 2;
}

function labelStyle(color: string, bg = 'rgba(255, 244, 214, 0.92)') {
  return {
    color,
    size: 12,
    family: FONT,
    weight: 'normal',
    style: 'stroke_fill',
    backgroundColor: bg,
    borderColor: color,
    borderSize: 1,
    borderRadius: 0,
    paddingLeft: 3,
    paddingRight: 3,
    paddingTop: 2,
    paddingBottom: 1,
  };
}

function overlayColor(o: { styles: unknown }, fallback = '#2f63b5'): string {
  const s = o.styles as { line?: { color?: string } } | null;
  return s?.line?.color ?? fallback;
}

function overlayFontSize(o: { styles: unknown }, fallback = 12): number {
  const s = o.styles as { text?: { size?: number } } | null;
  return s?.text?.size ?? fallback;
}

/** 折线 + 顶点字母标签，用于波浪/谐波形态 */
function waveFigures(coordinates: Coordinate[], labels: string[], color: string): OverlayFigure[] {
  const figs: OverlayFigure[] = [];
  if (coordinates.length > 1) figs.push({ type: 'line', attrs: { coordinates } });
  coordinates.forEach((c, i) => {
    const prev = coordinates[i - 1] ?? coordinates[i + 1];
    const next = coordinates[i + 1] ?? coordinates[i - 1];
    // 比相邻点高（y 更小）就把标签放在上方
    const isHigh = !prev || !next ? true : c.y <= (prev.y + next.y) / 2;
    figs.push({
      type: 'text',
      ignoreEvent: true,
      attrs: { x: c.x, y: isHigh ? c.y - 6 : c.y + 6, text: labels[i] ?? '', align: 'center', baseline: isHigh ? 'bottom' : 'top' },
      styles: labelStyle(color),
    });
  });
  return figs;
}

const templates: OverlayTemplate[] = [
  {
    name: 'pxArrow',
    totalStep: 3,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    createPointFigures: ({ coordinates, overlay }) => {
      if (coordinates.length < 2) return [];
      const [a, b] = coordinates;
      const angle = Math.atan2(b.y - a.y, b.x - a.x);
      const len = 12;
      const head = [
        b,
        { x: b.x - len * Math.cos(angle - Math.PI / 7), y: b.y - len * Math.sin(angle - Math.PI / 7) },
        { x: b.x - len * Math.cos(angle + Math.PI / 7), y: b.y - len * Math.sin(angle + Math.PI / 7) },
      ];
      const color = overlayColor(overlay);
      return [
        { type: 'line', attrs: { coordinates: [a, b] } },
        { type: 'polygon', attrs: { coordinates: head }, styles: { style: 'fill', color } },
      ];
    },
  },
  {
    name: 'pxRect',
    totalStep: 3,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    createPointFigures: ({ coordinates }) => {
      if (coordinates.length < 2) return [];
      const [a, b] = coordinates;
      return [
        {
          type: 'polygon',
          attrs: { coordinates: [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }] },
          styles: { style: 'stroke_fill' },
        },
      ];
    },
  },
  {
    name: 'pxCircle',
    totalStep: 3,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    createPointFigures: ({ coordinates }) => {
      if (coordinates.length < 2) return [];
      const [c, e] = coordinates;
      const r = Math.hypot(e.x - c.x, e.y - c.y);
      return [{ type: 'circle', attrs: { x: c.x, y: c.y, r }, styles: { style: 'stroke_fill' } }];
    },
  },
  {
    name: 'pxTriangle',
    totalStep: 4,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    createPointFigures: ({ coordinates }) => {
      if (coordinates.length < 2) return [];
      if (coordinates.length === 2) return [{ type: 'line', attrs: { coordinates } }];
      return [{ type: 'polygon', attrs: { coordinates }, styles: { style: 'stroke_fill' } }];
    },
  },
  {
    name: 'pxParallelogram',
    totalStep: 4,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    createPointFigures: ({ coordinates }) => {
      if (coordinates.length < 2) return [];
      if (coordinates.length === 2) return [{ type: 'line', attrs: { coordinates } }];
      const [a, b, c] = coordinates;
      const d = { x: a.x + c.x - b.x, y: a.y + c.y - b.y };
      return [{ type: 'polygon', attrs: { coordinates: [a, b, c, d] }, styles: { style: 'stroke_fill' } }];
    },
  },
  {
    // 覆盖 KLineChart 内置的 fibonacciLine：内置版本横跨整个画布宽度，改为仅在两点水平区间内绘制，拖动两端点可自由调整区间
    name: 'fibonacciLine',
    totalStep: 3,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    createPointFigures: ({ chart, coordinates, overlay, yAxis }) => {
      const pts = overlay.points;
      if (coordinates.length < 2 || typeof pts[0]?.value !== 'number' || typeof pts[1]?.value !== 'number') return [];
      let precision = 0;
      if (yAxis?.isInCandle() ?? true) {
        precision = precisionOf(chart);
      } else {
        for (const ind of chart.getIndicators({ paneId: overlay.paneId })) {
          precision = Math.max(precision, ind.precision);
        }
      }
      const [a, b] = coordinates;
      const startX = Math.min(a.x, b.x);
      const endX = Math.max(a.x, b.x);
      const yDif = a.y - b.y;
      const v0 = pts[0].value;
      const v1 = pts[1].value;
      const valueDif = v0 - v1;
      const color = overlayColor(overlay);
      const percents = [1, 0.786, 0.618, 0.5, 0.382, 0.236, 0];
      const lines: Array<{ coordinates: Coordinate[] }> = [];
      const texts: Array<{ x: number; y: number; text: string; align: 'left'; baseline: 'bottom' }> = [];
      for (const percent of percents) {
        const y = b.y + yDif * percent;
        const raw = (v1 + valueDif * percent).toFixed(precision);
        const value = chart.getDecimalFold().format(chart.getThousandsSeparator().format(raw));
        lines.push({ coordinates: [{ x: startX, y }, { x: endX, y }] });
        texts.push({
          x: startX + 2,
          y,
          text: `${value} (${(percent * 100).toFixed(1)}%)`,
          align: 'left',
          baseline: 'bottom',
        });
      }
      return [
        { type: 'line', attrs: { coordinates: [a, b] }, styles: { style: 'dashed', size: 1, dashedValue: [4, 3] } },
        { type: 'line', attrs: lines },
        {
          type: 'text',
          ignoreEvent: true,
          attrs: texts,
          styles: {
            color,
            size: 12,
            family: FONT,
            backgroundColor: 'transparent',
            borderSize: 0,
            paddingLeft: 0,
            paddingRight: 0,
            paddingTop: 0,
            paddingBottom: 0,
          },
        },
      ];
    },
  },
  {
    name: 'pxFibExtension',
    totalStep: 4,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    createPointFigures: ({ chart, coordinates, overlay, bounding, yAxis }) => {
      const figs: OverlayFigure[] = [];
      if (coordinates.length > 1) {
        figs.push({ type: 'line', attrs: { coordinates }, styles: { style: 'dashed', dashedValue: [4, 3] } });
      }
      const pts = overlay.points;
      if (coordinates.length === 3 && yAxis && pts.every((p) => typeof p.value === 'number')) {
        const [a, b, c] = pts.map((p) => p.value as number);
        const p = precisionOf(chart);
        const levels = [0, 0.382, 0.618, 1, 1.272, 1.618, 2, 2.618];
        const color = overlayColor(overlay);
        const startX = coordinates[2].x;
        for (const lv of levels) {
          const v = c + (b - a) * lv;
          const y = yAxis.convertToPixel(v);
          figs.push({ type: 'line', attrs: { coordinates: [{ x: startX, y }, { x: bounding.width, y }] } });
          figs.push({
            type: 'text',
            ignoreEvent: true,
            attrs: { x: startX + 2, y, text: `${lv} (${v.toFixed(p)})`, baseline: 'bottom' },
            styles: { color, size: 12, family: FONT, backgroundColor: 'transparent', borderSize: 0, paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 0 },
          });
        }
      }
      return figs;
    },
  },
  {
    name: 'pxMeasure',
    totalStep: 3,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    createPointFigures: ({ chart, coordinates, overlay }) => {
      if (coordinates.length < 2) return [];
      const [a, b] = coordinates;
      const [p0, p1] = overlay.points;
      const v0 = p0?.value;
      const v1 = p1?.value;
      if (typeof v0 !== 'number' || typeof v1 !== 'number') return [];
      const up = v1 >= v0;
      const color = up ? overlayPalette.up : overlayPalette.down;
      const fill = up ? 'rgba(209, 55, 43, 0.14)' : 'rgba(31, 143, 74, 0.14)';
      const p = precisionOf(chart);
      const diff = v1 - v0;
      const pct = v0 !== 0 ? (diff / v0) * 100 : 0;
      const bars = typeof p0.dataIndex === 'number' && typeof p1.dataIndex === 'number' ? Math.abs(p1.dataIndex - p0.dataIndex) : null;
      const midX = (a.x + b.x) / 2;
      const text = L(
        `${diff >= 0 ? '+' : ''}${diff.toFixed(p)}（${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%）${bars !== null ? ` · ${bars} 根K线` : ''}`,
        `${diff >= 0 ? '+' : ''}${diff.toFixed(p)} (${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%)${bars !== null ? ` · ${bars} bars` : ''}`,
      );
      return [
        {
          type: 'polygon',
          attrs: { coordinates: [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }] },
          styles: { style: 'fill', color: fill },
        },
        { type: 'line', attrs: { coordinates: [{ x: midX, y: a.y }, { x: midX, y: b.y }] }, styles: { color } },
        {
          type: 'text',
          ignoreEvent: true,
          attrs: { x: midX, y: up ? Math.min(a.y, b.y) - 4 : Math.max(a.y, b.y) + 4, text, align: 'center', baseline: up ? 'bottom' : 'top' },
          styles: labelStyle(color),
        },
      ];
    },
  },
  {
    name: 'pxText',
    totalStep: 2,
    needDefaultPointFigure: false,
    needDefaultXAxisFigure: false,
    needDefaultYAxisFigure: false,
    createPointFigures: ({ coordinates, overlay }) => {
      if (coordinates.length < 1) return [];
      const text = typeof overlay.extendData === 'string' && overlay.extendData ? overlay.extendData : L('双击编辑文字', 'Double-click to edit');
      const color = overlayColor(overlay, '#4a230d');
      return [
        {
          type: 'text',
          attrs: { x: coordinates[0].x, y: coordinates[0].y, text, baseline: 'middle' },
          styles: { ...labelStyle(color), size: overlayFontSize(overlay) },
        },
      ];
    },
  },
  {
    name: 'pxABCD',
    totalStep: 5,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    createPointFigures: ({ coordinates, overlay }) => waveFigures(coordinates, ['A', 'B', 'C', 'D'], overlayColor(overlay)),
  },
  {
    name: 'pxXABCD',
    totalStep: 6,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    createPointFigures: ({ coordinates, overlay }) => {
      const color = overlayColor(overlay);
      const figs: OverlayFigure[] = [];
      // XAB 与 BCD 两个三角形填色，方便看出谐波形态
      if (coordinates.length >= 3) {
        figs.push({ type: 'polygon', attrs: { coordinates: coordinates.slice(0, 3) }, styles: { style: 'fill' } });
      }
      if (coordinates.length >= 5) {
        figs.push({ type: 'polygon', attrs: { coordinates: coordinates.slice(2, 5) }, styles: { style: 'fill' } });
        figs.push({
          type: 'line',
          attrs: { coordinates: [coordinates[1], coordinates[3]] },
          styles: { style: 'dashed', dashedValue: [4, 3] },
        });
      }
      return [...figs, ...waveFigures(coordinates, ['X', 'A', 'B', 'C', 'D'], color)];
    },
  },
  {
    name: 'pxThreeWaves',
    totalStep: 5,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    createPointFigures: ({ coordinates, overlay }) => waveFigures(coordinates, ['0', 'A', 'B', 'C'], overlayColor(overlay)),
  },
  {
    name: 'pxFiveWaves',
    totalStep: 7,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    createPointFigures: ({ coordinates, overlay }) =>
      waveFigures(coordinates, ['0', '1', '2', '3', '4', '5'], overlayColor(overlay)),
  },
];

let registered = false;
export function registerPixelOverlays() {
  if (registered) return;
  registered = true;
  for (const t of templates) registerOverlay(t);
}
