/**
 * 画图工具目录：分组方式参考 TradingView 左侧工具栏。
 * name 即 KLineChart 的 overlay 名称；px 开头的是本项目自定义的 overlay（见 overlays.ts）。
 */
import { L } from './i18n';

const icons = import.meta.glob('../assets/img/tools/*.png', { eager: true, import: 'default' }) as Record<string, string>;

export function toolIcon(name: string): string {
  return icons[`../assets/img/tools/${name}.png`] ?? '';
}

export interface DrawingTool {
  name: string;
  label: string;
  /** 需要几次点击（用于提示） */
  hint: string;
  /** 画完后需要输入文字 */
  needsText?: boolean;
}

export interface ToolGroup {
  id: string;
  label: string;
  tools: DrawingTool[];
}

function tool(name: string, zhLabel: string, enLabel: string, zhHint: string, enHint: string, needsText?: boolean): DrawingTool {
  return {
    name,
    get label() { return L(zhLabel, enLabel); },
    get hint() { return L(zhHint, enHint); },
    ...(needsText ? { needsText: true } : {}),
  };
}

function group(id: string, zhLabel: string, enLabel: string, tools: DrawingTool[]): ToolGroup {
  return {
    id,
    get label() { return L(zhLabel, enLabel); },
    tools,
  };
}

export const TOOL_GROUPS: ToolGroup[] = [
  group('lines', '趋势线', 'Trend Lines', [
    tool('segment', '趋势线（线段）', 'Trend Line', '点击起点和终点', 'Click start and end points'),
    tool('rayLine', '射线', 'Ray', '点击起点和方向点', 'Click origin and direction'),
    tool('straightLine', '延长线', 'Extended Line', '点击两个点，向两端无限延长', 'Click two points to extend both ways'),
    tool('pxArrow', '箭头', 'Arrow', '点击起点和终点', 'Click start and end points'),
    tool('parallelStraightLine', '平行通道', 'Parallel Channel', '先画一条线，再点击确定通道宽度', 'Draw a line, then click to set channel width'),
    tool('priceChannelLine', '价格通道', 'Price Channel', '先画一条线，再点击确定通道宽度', 'Draw a line, then click to set channel width'),
  ]),
  group('hv', '水平/垂直线', 'Horizontal / Vertical', [
    tool('horizontalStraightLine', '水平线', 'Horizontal Line', '点击一个价格位置', 'Click a price level'),
    tool('horizontalRayLine', '水平射线', 'Horizontal Ray', '点击起点', 'Click origin'),
    tool('horizontalSegment', '水平线段', 'Horizontal Segment', '点击起点和终点', 'Click start and end points'),
    tool('priceLine', '价格线', 'Price Line', '点击一个价格位置，会标出价格', 'Click a price level to label it'),
    tool('verticalStraightLine', '垂直线', 'Vertical Line', '点击一个时间位置', 'Click a time position'),
    tool('verticalRayLine', '垂直射线', 'Vertical Ray', '点击起点和方向', 'Click origin and direction'),
    tool('verticalSegment', '垂直线段', 'Vertical Segment', '点击起点和终点', 'Click start and end points'),
  ]),
  group('fib', '斐波那契', 'Fibonacci', [
    tool('fibonacciLine', '斐波那契回撤', 'Fib Retracement', '从波段起点拖到终点', 'Click swing start and end'),
    tool('pxFibExtension', '斐波那契扩展', 'Fib Extension', '依次点击 A（起点）、B（高/低点）、C（回撤点）', 'Click A (start), B (high/low), C (retracement)'),
  ]),
  group('shapes', '形状', 'Shapes', [
    tool('pxRect', '矩形', 'Rectangle', '点击两个对角', 'Click two opposite corners'),
    tool('pxCircle', '圆', 'Circle', '点击圆心，再点击边缘', 'Click center, then edge'),
    tool('pxTriangle', '三角形', 'Triangle', '点击三个顶点', 'Click three vertices'),
    tool('pxParallelogram', '平行四边形', 'Parallelogram', '点击三个顶点', 'Click three vertices'),
    tool('brush', '画笔', 'Brush', '按住鼠标自由绘制', 'Hold and drag to draw freely'),
  ]),
  group('patterns', '形态', 'Patterns', [
    tool('pxABCD', 'ABCD 形态', 'ABCD Pattern', '依次点击 A、B、C、D', 'Click A, B, C, D in order'),
    tool('pxXABCD', 'XABCD 形态', 'XABCD Pattern', '依次点击 X、A、B、C、D', 'Click X, A, B, C, D in order'),
    tool('pxThreeWaves', '三浪（ABC 调整浪）', 'ABC Correction Wave', '依次点击 0、A、B、C', 'Click 0, A, B, C in order'),
    tool('pxFiveWaves', '五浪（推动浪）', 'Elliott Impulse Wave', '依次点击 0、1、2、3、4、5', 'Click 0, 1, 2, 3, 4, 5 in order'),
  ]),
  group('notes', '标注与测量', 'Annotations & Measure', [
    tool('pxText', '文字', 'Text', '点击位置后输入文字', 'Click to place text', true),
    tool('simpleAnnotation', '注释', 'Callout', '点击一根 K 线后输入文字', 'Click a bar to add a note', true),
    tool('simpleTag', '价格标签', 'Price Tag', '点击一个价格位置', 'Click a price level'),
    tool('pxMeasure', '测量（价格区间）', 'Price Range Measure', '点击起点和终点，显示涨跌幅和 K 线数', 'Click start and end to measure % change & bars'),
  ]),
];

export const ALL_TOOLS: DrawingTool[] = TOOL_GROUPS.flatMap((g) => g.tools);

export function findTool(name: string | null | undefined): DrawingTool | undefined {
  return ALL_TOOLS.find((t) => t.name === name);
}

export const DRAW_COLORS = ['#2f63b5', '#d1372b', '#1f8f4a', '#e08a1e', '#7a4aa0', '#4a230d', '#3fa3b8', '#c4552f', '#8a8a8a', '#000000'];
export const DRAW_WIDTHS = [1, 2, 3, 4];
export const FONT_SIZES = [12, 18, 24];

export type MagnetMode = 'normal' | 'weak_magnet' | 'strong_magnet';

// ---------- 画图样式（颜色 / 粗细 / 线型 / 填充 / 字号） ----------
export type LineStyleKind = 'solid' | 'dashed' | 'dotted';
export const LINE_STYLES: Array<{ value: LineStyleKind; readonly label: string }> = [
  { value: 'solid', get label() { return L('实线', 'Solid'); } },
  { value: 'dashed', get label() { return L('虚线', 'Dashed'); } },
  { value: 'dotted', get label() { return L('点线', 'Dotted'); } },
];

export interface DrawStyle {
  color: string;
  width: number;
  lineStyle: LineStyleKind;
  /** 形状类是否半透明填充 */
  fill: boolean;
  /** 文字类的字号 */
  fontSize: number;
}

export const DEFAULT_DRAW_STYLE: DrawStyle = { color: '#2f63b5', width: 1, lineStyle: 'solid', fill: true, fontSize: 12 };

/** 带填充区域的形状工具 */
export const FILL_TOOLS = new Set(['pxRect', 'pxCircle', 'pxTriangle', 'pxParallelogram', 'pxXABCD']);

const FONT = 'FusionPixel, monospace';

function hexToRgba(hex: string, a: number) {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(full, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

/** 虚线/点线的间隔随线宽缩放；数组长度固定为 2（KLineChart 的 merge 是按下标合并数组的） */
function dashOf(kind: LineStyleKind, width: number): number[] {
  if (kind === 'dotted') return [width, width + 2];
  return [width * 3 + 3, width * 2 + 2];
}

/** 把画图样式转换成 KLineChart 的 overlay styles */
export function drawingStyles(s: DrawStyle) {
  const lineType = s.lineStyle === 'solid' ? ('solid' as const) : ('dashed' as const);
  const dash = dashOf(s.lineStyle, s.width);
  const fillColor = s.fill ? hexToRgba(s.color, 0.16) : 'rgba(0, 0, 0, 0)';
  const shape = { color: fillColor, borderColor: s.color, borderSize: s.width, borderStyle: lineType, borderDashedValue: dash };
  return {
    line: { color: s.color, size: s.width, style: lineType, dashedValue: dash },
    polygon: shape,
    rect: shape,
    circle: shape,
    text: { color: s.color, family: FONT, size: s.fontSize },
  };
}

/** 从已有画图的 styles 反推出样式（兼容旧版本只存了颜色和粗细的数据） */
export function readDrawStyle(styles: unknown): DrawStyle {
  const st = (styles ?? {}) as {
    line?: { color?: string; size?: number; style?: string; dashedValue?: number[] };
    polygon?: { color?: string };
    text?: { size?: number };
  };
  const width = st.line?.size ?? DEFAULT_DRAW_STYLE.width;
  let lineStyle: LineStyleKind = 'solid';
  if (st.line?.style === 'dashed') {
    const d = st.line.dashedValue?.[0] ?? 4;
    lineStyle = d <= width ? 'dotted' : 'dashed';
  }
  const fillColor = st.polygon?.color;
  const fill = !fillColor || !/rgba\([^)]*,\s*0\)$/.test(fillColor.replace(/\s+/g, ' '));
  return {
    color: st.line?.color ?? DEFAULT_DRAW_STYLE.color,
    width,
    lineStyle,
    fill,
    fontSize: st.text?.size ?? DEFAULT_DRAW_STYLE.fontSize,
  };
}
