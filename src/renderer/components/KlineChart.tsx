import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import {
  dispose,
  init,
  type Chart,
  type DeepPartial,
  type KLineData,
  type Overlay,
  type OverlayCreate,
  type OverlayStyle,
  type Styles,
} from 'klinecharts';
import type { Api } from '../lib/api';
import { erasableAt } from '../lib/eraser';
import { DEFAULT_DRAW_STYLE, drawingStyles, findTool, readDrawStyle, type DrawStyle, type MagnetMode } from '../lib/drawingTools';
import { L, isEn } from '../lib/i18n';
import { sfx } from '../lib/sound';
import { track } from '../lib/activity';
import { LINE_COLORS, lineColor, registerPixelIndicators, type ActiveIndicator, type IndicatorConfig } from '../lib/indicators';
import { ChartLegend } from './ChartLegend';
import { overlayPalette, registerPixelOverlays } from '../lib/overlays';
import { load, save } from '../lib/storage';
import type { Bar, KPeriod } from '../types';
import type { ChartColors } from './IntradayChart';

registerPixelOverlays();
registerPixelIndicators();

const FONT = 'FusionPixel, monospace';
const TEXT = '#5b3216';


/** 交易日 -> 时间戳（按北京时间零点），图表时区也设为北京时间，日期就不会错位 */
function toTimestamp(date: string) {
  const [y, m, d] = date.split('-').map(Number);
  return Date.UTC(y, m - 1, d) - 8 * 3600 * 1000;
}

const okPrice = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;

/**
 * 转成图表数据。价格 ≤0 一律视为缺失（数据源开盘时偶尔会给 0，画出来就是一根打到 0 的影线）：
 * 收盘价缺失的整根丢掉，开/高/低缺失用其余价格补齐。
 */
function toKData(bars: Bar[]): KLineData[] {
  const out: KLineData[] = [];
  for (const b of bars) {
    if (!okPrice(b.close)) continue;
    const close = b.close;
    const open = okPrice(b.open) ? b.open : close;
    const top = Math.max(open, close);
    const bottom = Math.min(open, close);
    out.push({
      timestamp: toTimestamp(b.date),
      open,
      high: okPrice(b.high) ? Math.max(b.high, top) : top,
      low: okPrice(b.low) ? Math.min(b.low, bottom) : bottom,
      close,
      volume: b.volume != null && b.volume >= 0 ? b.volume : 0,
    });
  }
  return out;
}

function line(color: string, size = 1) {
  return { style: 'solid' as const, smooth: false, size, dashedValue: [2, 2], color };
}

/** 用户对单个指标的设置 -> KLineChart 的创建参数 */
function indicatorOptions(ind: ActiveIndicator) {
  const custom = ind.colors?.length || (ind.width && ind.width !== 1);
  return {
    ...(ind.params ? { calcParams: ind.params } : {}),
    visible: !ind.hidden,
    ...(custom ? { styles: { lines: LINE_COLORS.map((_, i) => line(lineColor(ind, i), ind.width ?? 1)) } } : {}),
  };
}

function buildStyles(c: ChartColors): DeepPartial<Styles> {
  const text = { family: FONT, size: 12, color: TEXT, weight: 'normal' };
  const change = { upColor: c.up, downColor: c.down, noChangeColor: '#8a6a4a' };
  const crossText = { family: FONT, size: 12, color: '#fff7e0', backgroundColor: '#7a4320', borderColor: '#4a230d', borderRadius: 0 };
  return {
    grid: {
      horizontal: { color: c.grid, style: 'dashed', dashedValue: [2, 2] },
      vertical: { color: c.grid, style: 'dashed', dashedValue: [2, 2] },
    },
    candle: {
      type: 'candle_solid',
      bar: {
        ...change,
        compareRule: 'current_open',
        upBorderColor: c.up,
        downBorderColor: c.down,
        noChangeBorderColor: '#8a6a4a',
        upWickColor: c.up,
        downWickColor: c.down,
        noChangeWickColor: '#8a6a4a',
      },
      priceMark: {
        high: { color: TEXT, textFamily: FONT, textSize: 12 },
        low: { color: TEXT, textFamily: FONT, textSize: 12 },
        last: { ...change, text: { family: FONT, size: 12 } },
      },
      // 图例由 ChartLegend 用 HTML 画（可以点击改参数、颜色、收起），不用图表自带的
      tooltip: { showRule: 'none', title: { ...text, show: false }, legend: { ...text } },
    },
    indicator: {
      ohlc: change,
      bars: [{ ...change, style: 'fill', borderSize: 1, borderStyle: 'solid', borderDashedValue: [2, 2] }],
      lines: LINE_COLORS.map(line),
      circles: [{ ...change, style: 'fill', borderSize: 1, borderStyle: 'solid', borderDashedValue: [2, 2] }],
      lastValueMark: { show: false },
      tooltip: { showRule: 'none', title: { ...text }, legend: { ...text } },
    },
    xAxis: { axisLine: { color: c.grid }, tickLine: { color: c.grid }, tickText: { ...text } },
    yAxis: { axisLine: { color: c.grid }, tickLine: { color: c.grid }, tickText: { ...text } },
    separator: { color: '#c99d58', size: 2 },
    crosshair: {
      horizontal: { line: { color: '#8a5a32', style: 'dashed', dashedValue: [3, 3] }, text: crossText },
      vertical: { line: { color: '#8a5a32', style: 'dashed', dashedValue: [3, 3] }, text: crossText },
    },
    overlay: {
      point: {
        color: '#e08a1e',
        borderColor: 'rgba(74, 35, 13, 0.5)',
        borderSize: 1,
        radius: 4,
        activeColor: '#e08a1e',
        activeBorderColor: 'rgba(74, 35, 13, 0.4)',
        activeBorderSize: 3,
        activeRadius: 5,
      },
      ...drawingStyles(DEFAULT_DRAW_STYLE),
      text: {
        color: '#4a230d',
        family: FONT,
        size: 12,
        backgroundColor: 'transparent',
        borderSize: 0,
      },
    },
  };
}

// ---------- 画图持久化 ----------
interface SavedDrawing {
  name: string;
  points: Array<{ timestamp: number; value: number }>;
  extendData?: unknown;
  styles?: unknown;
}

const drawingsKey = (secid: string) => `drawings:${secid}`;

export interface KlineHandle {
  clearAll(): void;
  deleteSelected(): void;
  /** 取消选中当前画图（Esc） */
  deselect(): void;
  remove(id: string): void;
  setText(id: string, text: string): void;
  /** 修改某个画图的样式，返回修改后的完整样式 */
  setStyle(id: string, patch: Partial<DrawStyle>): DrawStyle | null;
  /** 取消正在进行中的绘制；返回是否真的取消了什么 */
  cancelDrawing(): boolean;
  drawingCount(): number;
}

/** 当前选中的画图（用于浮动样式栏） */
export interface SelectedDrawing {
  id: string;
  name: string;
  style: DrawStyle;
  text: string;
}

export interface DrawingProps {
  tool: string | null;
  magnet: MagnetMode;
  keepDrawing: boolean;
  /** 新画图使用的默认样式 */
  style: DrawStyle;
  locked: boolean;
  hidden: boolean;
  onToolDone: () => void;
  onSelect: (sel: SelectedDrawing | null) => void;
  onEditText: (id: string, text: string) => void;
  onCountChange: (n: number) => void;
}

export function KlineChart({
  api,
  secid,
  period,
  precision,
  colors,
  indicators,
  liveTick,
  drawing,
  onIndicatorsChange,
  onAddIndicator,
  ref,
}: {
  api: Api;
  secid: string;
  period: KPeriod;
  precision: number;
  colors: ChartColors;
  indicators: IndicatorConfig;
  onIndicatorsChange: (c: IndicatorConfig) => void;
  onAddIndicator: () => void;
  /** 每次变化时拉取最新一根 K 线并更新到图上（盘中实时） */
  liveTick: number;
  drawing: DrawingProps;
  ref?: Ref<KlineHandle>;
}) {
  const elRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<Chart | null>(null);
  const pushRef = useRef<((d: KLineData) => void) | null>(null);
  const reqRef = useRef({ secid, period });
  const drawRef = useRef(drawing);
  const drawingIdRef = useRef<string | null>(null);
  const selectedRef = useRef<string | null>(null);
  /** 切换股票/清空时会批量删除 overlay，这期间不要写存储 */
  const suspendSave = useRef(false);
  const [status, setStatus] = useState<'loading' | 'ok' | 'error' | 'empty'>('loading');
  const [error, setError] = useState('');
  const [erasing, setErasing] = useState(false);

  reqRef.current = { secid, period };
  drawRef.current = drawing;

  const finishedOverlays = () => {
    const chart = chartRef.current;
    if (!chart) return [] as Overlay[];
    return chart.getOverlays().filter((o) => o.currentStep === -1 && findTool(o.name));
  };

  const persist = () => {
    if (suspendSave.current) return;
    const list: SavedDrawing[] = finishedOverlays().map((o) => ({
      name: o.name,
      points: o.points
        .filter((p) => typeof p.timestamp === 'number' && typeof p.value === 'number')
        .map((p) => ({ timestamp: p.timestamp as number, value: p.value as number })),
      extendData: typeof o.extendData === 'string' ? o.extendData : undefined,
      styles: o.styles ?? undefined,
    }));
    save(drawingsKey(reqRef.current.secid), list);
    drawRef.current.onCountChange(list.length);
  };

  const describe = (o: Overlay): SelectedDrawing => ({
    id: o.id,
    name: o.name,
    style: readDrawStyle(o.styles),
    text: typeof o.extendData === 'string' ? o.extendData : '',
  });

  /** 所有画图对象共用的事件回调 */
  const events = (): Partial<OverlayCreate> => ({
    onDrawEnd: ({ overlay }) => {
      drawingIdRef.current = null;
      persist();
      track('draw');
      const d = drawRef.current;
      const tool = findTool(overlay.name);
      if (tool?.needsText) d.onEditText(overlay.id, '');
      if (d.keepDrawing && d.tool === overlay.name && !tool?.needsText) {
        // 保持绘图模式：画完一个接着画下一个
        setTimeout(() => startDrawing(overlay.name), 0);
      } else {
        d.onToolDone();
      }
    },
    onPressedMoveEnd: () => persist(),
    onRemoved: ({ overlay }) => {
      if (selectedRef.current === overlay.id) {
        selectedRef.current = null;
        drawRef.current.onSelect(null);
      }
      // onRemoved 在真正删除之前触发，延后再保存
      setTimeout(persist, 0);
    },
    onSelected: ({ overlay }) => {
      selectedRef.current = overlay.id;
      drawRef.current.onSelect(describe(overlay));
    },
    onDeselected: ({ overlay }) => {
      if (selectedRef.current === overlay.id) {
        selectedRef.current = null;
        drawRef.current.onSelect(null);
      }
    },
    onDoubleClick: ({ overlay }) => {
      if (findTool(overlay.name)?.needsText) {
        drawRef.current.onEditText(overlay.id, typeof overlay.extendData === 'string' ? overlay.extendData : '');
      }
    },
    onRightClick: (e) => {
      // KLineChart 默认右键删除画图，这里阻止掉：删除改用按住滚轮擦除 / Delete 键 / 样式栏的垃圾桶
      e.preventDefault?.();
    },
  });

  const cancelDrawing = () => {
    const chart = chartRef.current;
    const id = drawingIdRef.current;
    drawingIdRef.current = null;
    if (!chart || !id) return false;
    const o = chart.getOverlays({ id })[0];
    if (o && o.currentStep !== -1) {
      suspendSave.current = true;
      chart.removeOverlay({ id });
      suspendSave.current = false;
      return true;
    }
    return false;
  };

  const startDrawing = (name: string) => {
    const chart = chartRef.current;
    if (!chart) return;
    cancelDrawing();
    const d = drawRef.current;
    const id = chart.createOverlay({
      name,
      mode: d.magnet,
      visible: true,
      styles: drawingStyles(d.style),
      ...events(),
    });
    drawingIdRef.current = typeof id === 'string' ? id : null;
  };

  const restoreDrawings = (id: string) => {
    const chart = chartRef.current;
    if (!chart) return;
    suspendSave.current = true;
    chart.removeOverlay();
    suspendSave.current = false;
    drawingIdRef.current = null;
    const saved = load<SavedDrawing[]>(drawingsKey(id), []);
    const d = drawRef.current;
    for (const s of saved) {
      if (!findTool(s.name) || s.points.length === 0) continue;
      chart.createOverlay({
        name: s.name,
        points: s.points,
        extendData: s.extendData,
        styles: (s.styles as DeepPartial<OverlayStyle>) ?? drawingStyles(DEFAULT_DRAW_STYLE),
        mode: d.magnet,
        lock: d.locked,
        visible: !d.hidden,
        ...events(),
      });
    }
    d.onCountChange(saved.length);
    // 之前若正选着某个工具，恢复后继续进入绘制状态
    if (d.tool) startDrawing(d.tool);
  };

  useImperativeHandle(ref, () => ({
    clearAll() {
      const chart = chartRef.current;
      if (!chart) return;
      suspendSave.current = true;
      chart.removeOverlay();
      suspendSave.current = false;
      drawingIdRef.current = null;
      persist();
      if (drawRef.current.tool) startDrawing(drawRef.current.tool);
    },
    deleteSelected() {
      const id = selectedRef.current;
      if (id) chartRef.current?.removeOverlay({ id });
    },
    deselect() {
      // KLineChart 没有公开“取消选中”的接口，这里调用内部的 store；失败也至少收起样式栏
      try {
        const store = (chartRef.current as unknown as { getChartStore?: () => { setClickOverlayInfo?: (...a: unknown[]) => void } })
          ?.getChartStore?.();
        store?.setClickOverlayInfo?.(
          { paneId: '', overlay: null, figureType: 'none', figureIndex: -1, figure: null },
          () => {},
          () => {},
        );
      } catch {
        /* 忽略 */
      }
      if (selectedRef.current) {
        selectedRef.current = null;
        drawRef.current.onSelect(null);
      }
    },
    remove(id) {
      chartRef.current?.removeOverlay({ id });
    },
    setText(id, text) {
      chartRef.current?.overrideOverlay({ id, extendData: text });
      persist();
    },
    setStyle(id, patch) {
      const chart = chartRef.current;
      const o = chart?.getOverlays({ id })[0];
      if (!chart || !o) return null;
      const style = { ...readDrawStyle(o.styles), ...patch };
      chart.overrideOverlay({ id, styles: drawingStyles(style) });
      persist();
      return style;
    },
    cancelDrawing,
    drawingCount: () => finishedOverlays().length,
  }));

  // 创建图表（只创建一次）
  useEffect(() => {
    const el = elRef.current;
    if (!el) return;
    const chart = init(el, { locale: isEn() ? 'en-US' : 'zh-CN', timezone: 'Asia/Shanghai', styles: buildStyles(colors) });
    if (!chart) return;
    chartRef.current = chart;
    // 测试用：?debug 时把图表实例挂到 window 上，方便端到端测试检查画图状态
    if (new URLSearchParams(location.search).has('debug')) (window as unknown as { __chart: Chart }).__chart = chart;
    chart.setBarSpace(9);
    chart.setDataLoader({
      getBars: async ({ type, callback }) => {
        if (type !== 'init') {
          callback([], false);
          return;
        }
        const { secid: id, period: p } = reqRef.current;
        setStatus('loading');
        try {
          const r = await api.kline(id, p, 500);
          if (reqRef.current.secid !== id || reqRef.current.period !== p) return;
          const data = toKData(r.data.bars);
          callback(data, false);
          setStatus(data.length ? 'ok' : 'empty');
          setTimeout(() => setLegendTick((t) => t + 1), 0);
          // 数据就绪后恢复这只股票的画图
          setTimeout(() => restoreDrawings(id), 0);
        } catch (e) {
          callback([], false);
          setError(e instanceof Error ? e.message : String(e));
          setStatus('error');
        }
      },
      subscribeBar: ({ callback }) => {
        pushRef.current = callback;
      },
      unsubscribeBar: () => {
        pushRef.current = null;
      },
    });
    const ro = new ResizeObserver(() => {
      chart.resize();
      setLegendTick((t) => t + 1);
    });
    ro.observe(el);
    return () => {
      ro.disconnect();
      dispose(el);
      chartRef.current = null;
    };
    // api 变化（切换演示模式）时由父组件通过 key 重建
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    overlayPalette.up = colors.up;
    overlayPalette.down = colors.down;
    chartRef.current?.setStyles(buildStyles(colors));
  }, [colors]);

  // 切换股票或周期
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    chart.setSymbol({ ticker: secid, pricePrecision: precision, volumePrecision: 0 });
    chart.setPeriod({ type: period, span: 1 });
  }, [secid, period, precision]);

  // 指标：配置变化时整体重建（指标数量少，重建开销很小）
  const indicatorKey = JSON.stringify(indicators);
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    chart.removeIndicator();
    for (const ind of indicators.main) {
      chart.createIndicator({ name: ind.name, paneId: 'candle_pane', ...indicatorOptions(ind) }, true);
    }
    indicators.sub.forEach((ind, i) => {
      const paneId = `sub_${ind.name}`;
      chart.createIndicator({ name: ind.name, paneId, ...indicatorOptions(ind) });
      chart.setPaneOptions({ id: paneId, height: indicators.sub.length > 2 ? 64 : 80, minHeight: 36, order: 10 + i });
    });
    setLegendTick((t) => t + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [indicatorKey]);

  // 十字光标移动 / 数据变化时刷新图例
  const [legendTick, setLegendTick] = useState(0);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const onCross = (data?: unknown) => {
      const c = data as { dataIndex?: number; kLineData?: unknown } | undefined;
      setHoverIndex(c && c.kLineData && typeof c.dataIndex === 'number' ? c.dataIndex : null);
    };
    chart.subscribeAction('onCrosshairChange', onCross);
    const onLeave = () => setHoverIndex(null);
    const el = elRef.current;
    el?.addEventListener('mouseleave', onLeave);
    return () => {
      chart.unsubscribeAction('onCrosshairChange', onCross);
      el?.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  // 选择/取消画图工具
  useEffect(() => {
    if (drawing.tool) startDrawing(drawing.tool);
    else cancelDrawing();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawing.tool]);

  // 磁吸 / 锁定 / 隐藏 应用到所有画图
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    for (const o of chart.getOverlays()) {
      chart.overrideOverlay({ id: o.id, mode: drawing.magnet, lock: drawing.locked, visible: !drawing.hidden });
    }
  }, [drawing.magnet, drawing.locked, drawing.hidden]);

  // 橡皮擦：按住鼠标中键（滚轮）拖动，擦掉划过的画图；指标不是 overlay，不会被擦掉
  useEffect(() => {
    const el = elRef.current;
    if (!el) return;
    let last: { x: number; y: number } | null = null;
    let active = false;
    const local = (e: MouseEvent) => {
      const r = el.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const eraseAt = (p: { x: number; y: number }) => {
      const chart = chartRef.current;
      if (!chart) return;
      // 只擦已画完、可见、未锁定的画图
      const candidates = finishedOverlays().filter((o) => o.visible && !o.lock);
      const ids = erasableAt(chart, candidates, last, p);
      last = p;
      if (ids.length) {
        sfx.trash();
        for (const id of ids) chart.removeOverlay({ id });
      }
    };
    const onMove = (e: MouseEvent) => {
      if (!active) return;
      if ((e.buttons & 4) === 0) {
        stop();
        return;
      }
      eraseAt(local(e));
    };
    const stop = () => {
      if (!active) return;
      active = false;
      last = null;
      setErasing(false);
      window.removeEventListener('mousemove', onMove, true);
      window.removeEventListener('mouseup', onUp, true);
    };
    const onUp = (e: MouseEvent) => {
      if (e.button === 1) {
        e.preventDefault();
        stop();
      }
    };
    const onDown = (e: MouseEvent) => {
      if (e.button !== 1) return;
      // 阻止浏览器的中键自动滚动
      e.preventDefault();
      e.stopPropagation();
      active = true;
      last = null;
      setErasing(true);
      window.addEventListener('mousemove', onMove, true);
      window.addEventListener('mouseup', onUp, true);
      eraseAt(local(e));
    };
    const onAux = (e: MouseEvent) => {
      if (e.button === 1) e.preventDefault();
    };
    el.addEventListener('mousedown', onDown, true);
    el.addEventListener('auxclick', onAux);
    return () => {
      stop();
      el.removeEventListener('mousedown', onDown, true);
      el.removeEventListener('auxclick', onAux);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 盘中更新最后一根 K 线
  useEffect(() => {
    if (!liveTick || status !== 'ok') return;
    let cancelled = false;
    (async () => {
      try {
        const r = await api.kline(secid, period, 10);
        const last = toKData(r.data.bars).pop();
        if (cancelled || !last || !pushRef.current) return;
        // 比图上最后一根还旧的数据不推（数据源切换时偶尔会返回过期数据）
        const list = chartRef.current?.getDataList() ?? [];
        const tail = list[list.length - 1];
        if (tail && last.timestamp < tail.timestamp) return;
        pushRef.current(last);
        setLegendTick((t) => t + 1);
      } catch {
        /* 实时更新失败不打断显示，状态栏会提示连接问题 */
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveTick]);

  return (
    <div className={`kline ${drawing.tool ? 'is-drawing' : ''} ${erasing ? 'is-erasing' : ''}`}>
      <div className="kline-canvas" ref={elRef} />
      {status === 'ok' && chartRef.current && (
        <ChartLegend
          chart={chartRef.current}
          tick={legendTick}
          hoverIndex={hoverIndex}
          indicators={indicators}
          precision={precision}
          colors={colors}
          onChange={onIndicatorsChange}
          onAdd={onAddIndicator}
        />
      )}
      {status === 'loading' && <div className="chart-empty">{L('正在搬运 K 线……', 'Loading K-lines...')}</div>}
      {status === 'empty' && <div className="chart-empty">{L('暂无 K 线数据', 'No K-line data available')}</div>}
      {status === 'error' && (
        <div className="chart-empty">
          {L('K 线加载失败：', 'Failed to load K-lines: ')}
          {error}
        </div>
      )}
    </div>
  );
}
