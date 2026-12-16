import { useCallback, useEffect, useRef, useState } from 'react';
import type { Api } from '../lib/api';
import { DEFAULT_DRAW_STYLE, findTool, toolIcon, type DrawStyle } from '../lib/drawingTools';
import { dirClass, fmtChange, fmtPct, fmtPrice } from '../lib/format';
import { L, stockName } from '../lib/i18n';
import { DEFAULT_INDICATORS, indicatorMeta, type IndicatorConfig } from '../lib/indicators';
import { MARKET_NAMES, STATE_LABELS, marketState, quoteClock } from '../lib/marketClock';
import { sfx } from '../lib/sound';
import { useStored } from '../lib/storage';
import type { KPeriod, Quote, Trends, WatchItem } from '../types';
import { DrawingStyleBar, DrawingToolbar, FavoritesBar, TextPrompt, type ToolbarState } from './DrawingToolbar';
import { IndicatorDialog } from './IndicatorDialog';
import { ExchangeBadge } from './ExchangeBadge';
import { IntradayChart, type ChartColors } from './IntradayChart';
import { KlineChart, type KlineHandle, type SelectedDrawing } from './KlineChart';
import { Empty, Panel, PixelButton, Tabs } from './ui';

type View = 'intraday' | KPeriod;

const DEFAULT_TOOLBAR: Omit<ToolbarState, 'tool' | 'locked' | 'hidden'> = {
  favorites: ['segment', 'horizontalStraightLine', 'fibonacciLine', 'pxRect', 'pxMeasure'],
  groupCurrent: {},
  magnet: 'normal',
  keepDrawing: false,
  color: '#2f63b5',
  width: 1,
  lineStyle: 'solid',
  showFavBar: true,
};

function ToolImg({ name }: { name: string }) {
  return <img className="px-icon" src={toolIcon(name)} width={16} height={16} alt="" draggable={false} />;
}

export function ChartPanel({
  api,
  item,
  quote,
  colors,
  tick,
  focus,
  onToggleFocus,
  watch,
  onSelect,
}: {
  api: Api;
  item: WatchItem | null;
  quote: Quote | null;
  colors: ChartColors;
  /** 每次行情刷新 +1，用于联动刷新图表 */
  tick: number;
  focus: boolean;
  onToggleFocus: () => void;
  watch: WatchItem[];
  onSelect: (secid: string) => void;
}) {
  const [view, setView] = useStored<View>('chartView', 'intraday');
  const [indicators, setIndicators] = useStored<IndicatorConfig>('indicators', DEFAULT_INDICATORS);
  const [tb, setTb] = useStored('drawToolbar', DEFAULT_TOOLBAR);
  // 默认放在价格图右上角、图例下方（可拖动，位置会记住）
  const [favPos, setFavPos] = useStored('favBarPos', { x: Math.max(300, window.innerWidth - 520), y: 200 });
  const [tool, setTool] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [count, setCount] = useState(0);
  const [prompt, setPrompt] = useState<{ id: string; text: string; isNew: boolean } | null>(null);
  const [selected, setSelected] = useState<SelectedDrawing | null>(null);
  // 截图/调试用：?open=indicators 启动即打开指标面板
  const [showIndicators, setShowIndicators] = useState(() => new URLSearchParams(location.search).get('open') === 'indicators');
  const klineRef = useRef<KlineHandle>(null);
  const areaRef = useRef<HTMLDivElement>(null);

  const [trends, setTrends] = useState<Trends | null>(null);
  const [trendErr, setTrendErr] = useState('');
  const secid = item?.secid ?? null;
  const trading = item ? marketState(item.market) === 'open' : false;
  const isK = view !== 'intraday';
  const toolbar: ToolbarState = { ...DEFAULT_TOOLBAR, ...tb, tool, locked, hidden };
  const newStyle: DrawStyle = { ...DEFAULT_DRAW_STYLE, color: toolbar.color, width: toolbar.width, lineStyle: toolbar.lineStyle };

  // 切换股票/周期或离开 K 线时，选中的画图已不存在
  useEffect(() => setSelected(null), [secid, view]);

  // 切换股票时清空旧分时，避免短暂显示上一只股票
  useEffect(() => {
    setTrends(null);
    setTrendErr('');
    setPrompt(null);
  }, [secid]);

  // 分时：切换时立即加载；盘中跟随行情刷新（主进程有 4 秒缓存）
  useEffect(() => {
    if (!secid || view !== 'intraday') return;
    if (trends && trends.secid === secid && !trading) return;
    let cancelled = false;
    api
      .trends(secid)
      .then((r) => {
        if (!cancelled) {
          setTrends(r.data);
          setTrendErr('');
        }
      })
      .catch((e) => {
        if (!cancelled) setTrendErr(e instanceof Error ? e.message : String(e));
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secid, view, api, trading ? tick : 0]);

  // 离开 K 线时退出画图
  useEffect(() => {
    if (!isK) setTool(null);
  }, [isK]);

  /** 关闭文字输入框；新建的文字没有输入内容就取消时，删掉这个空标注 */
  const cancelPrompt = useCallback(() => {
    if (prompt?.isNew) klineRef.current?.remove(prompt.id);
    setPrompt(null);
  }, [prompt]);

  const pickTool = useCallback(
    (name: string | null, groupId?: string) => {
      setTool(name);
      if (name && groupId) setTb((s) => ({ ...DEFAULT_TOOLBAR, ...s, groupCurrent: { ...s.groupCurrent, [groupId]: name } }));
    },
    [setTb],
  );

  // 快捷键：Esc 退出画图 / 退出专注；Delete 删除选中的画图；F 切换专注
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (document.querySelector('.modal-mask')) return;
      if (e.key === 'Escape') {
        if (prompt) cancelPrompt();
        else if (klineRef.current?.clearMeasure()) {
          /* 先清掉 Shift 临时测量 */
        }
        else if (tool) setTool(null);
        else if (selected) klineRef.current?.deselect();
        else if (focus) onToggleFocus();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && isK) {
        klineRef.current?.deleteSelected();
      } else if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        onToggleFocus();
      }
    };
    // 捕获阶段监听：图表获得焦点时 KLineChart 会自己处理按键并阻止冒泡
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [prompt, tool, selected, focus, onToggleFocus, isK, cancelPrompt]);

  if (!item) {
    return (
      <Panel className="chart">
        <Empty>{L('添加一只自选股，这里就会出现它的走势图', 'Add a stock to your watchlist to see its chart here')}</Empty>
      </Panel>
    );
  }

  const q = quote;
  const itemName = stockName(item.secid, item.name, q);
  const state = marketState(item.market);
  const activeTool = findTool(tool);
  const indCount = indicators.main.length + indicators.sub.length;

  return (
    <Panel className="chart">
      <div className="chart-head">
        <div className="chart-title">
          {focus && watch.length > 1 ? (
            <select
              className="focus-switch inset"
              value={item.secid}
              title={L('切换股票（也可以用 ↑ ↓ 键）', 'Switch stock (or use ↑ / ↓)')}
              onChange={(e) => {
                sfx.select();
                onSelect(e.target.value);
              }}
            >
              {watch.map((w) => (
                <option key={w.secid} value={w.secid}>
                  {stockName(w.secid, w.name)} {w.market === 'CRYPTO' ? w.secid.split(':')[1].toUpperCase() : w.code}
                </option>
              ))}
              {!watch.some((w) => w.secid === item.secid) && <option value={item.secid}>{itemName}</option>}
            </select>
          ) : (
            <span className="name">{itemName}</span>
          )}
          <span className="code">{item.market === 'CRYPTO' ? <ExchangeBadge secid={item.secid} /> : item.code}</span>
          <span
            className={`state state-${state}`}
            title={item.market === 'CRYPTO' ? L('现货全天交易，分时图按 UTC 划日', '24/7 spot trading; intraday chart uses UTC') : L(
              '按交易时段和已知的休市日推算；A 股、港股的农历节日安排以交易所公告为准',
              'Based on trading sessions and known exchange holidays; lunar holidays for CN/HK follow official notices',
            )}
          >
            {MARKET_NAMES[item.market]} · {item.market === 'CRYPTO' ? '24/7' : STATE_LABELS[state]}
          </span>
        </div>
        <div className={`chart-price ${dirClass(q?.pct)}`}>
          <span className="big">{fmtPrice(q?.price ?? q?.preClose, q?.precision)}</span>
          <span>{fmtChange(q?.change, q?.precision)}</span>
          <span>{fmtPct(q?.pct)}</span>
        </div>
        {(() => {
          const qc = quoteClock(item.market, q?.time);
          return (
            <div className={`chart-time ${qc.lagging ? 'is-lagging' : ''}`} title={qc.title}>
              {qc.text}
            </div>
          );
        })()}
      </div>
      <div className="chart-toolbar">
        <Tabs<View>
          value={view}
          onChange={setView}
          options={[
            { value: 'intraday', label: L('分时', '1D') },
            { value: 'day', label: L('日K', 'Day') },
            { value: 'week', label: L('周K', 'Week') },
            { value: 'month', label: L('月K', 'Month') },
          ]}
        />
        {isK && (
          <PixelButton
            small
            variant="paper"
            className="ind-btn"
            title={L(
              `已添加：${[...indicators.main, ...indicators.sub].map((i) => indicatorMeta(i.name)?.name ?? i.name).join('、') || '无'}`,
              `Active: ${[...indicators.main, ...indicators.sub].map((i) => indicatorMeta(i.name)?.name ?? i.name).join(', ') || 'None'}`,
            )}
            onClick={() => setShowIndicators(true)}
          >
            <ToolImg name="indicator" /> {L('指标', 'Indicators')}
            {indCount ? ` · ${indCount}` : ''}
          </PixelButton>
        )}
        {isK && activeTool && (
          <span className="draw-hint">
            <ToolImg name={activeTool.name} /> {activeTool.label}
            {L('：', ': ')}
            {activeTool.hint} · {L('Esc 取消', 'Esc to cancel')}
          </span>
        )}
        {isK && !activeTool && (
          <span className="muted kline-hint">
            {L(
              '前复权 · 滚轮缩放 · 拖动平移 · Shift+单击测量 · 单击画图调样式 · 按住滚轮擦除画图',
              'Adj · Scroll zoom · Drag pan · Shift+click to measure · Click drawing to style · Hold middle-click to erase',
            )}
          </span>
        )}
        <PixelButton
          small
          variant={focus ? 'orange' : 'paper'}
          className="focus-btn"
          title={focus ? L('退出专注看盘（Esc / F）', 'Exit focus mode (Esc / F)') : L('专注看盘：图表铺满窗口（F）', 'Focus mode: fullscreen chart (F)')}
          onClick={onToggleFocus}
        >
          <ToolImg name={focus ? 'unfocus' : 'focus'} /> {focus ? L('退出专注', 'Exit Focus') : L('专注看盘', 'Focus')}
        </PixelButton>
      </div>
      <div className={`chart-main ${isK ? 'has-toolbar' : ''}`}>
        {isK && (
          <DrawingToolbar
            state={toolbar}
            count={count}
            onPick={pickTool}
            onToggleFav={(name) =>
              setTb((s) => {
                const cur = { ...DEFAULT_TOOLBAR, ...s };
                const favorites = cur.favorites.includes(name) ? cur.favorites.filter((f) => f !== name) : [...cur.favorites, name];
                return { ...cur, favorites, showFavBar: favorites.length > 0 ? true : cur.showFavBar };
              })
            }
            onChange={(patch) => {
              if ('locked' in patch) setLocked(!!patch.locked);
              if ('hidden' in patch) setHidden(!!patch.hidden);
              const { locked: _l, hidden: _h, tool: _t, ...rest } = patch;
              if (Object.keys(rest).length) setTb((s) => ({ ...DEFAULT_TOOLBAR, ...s, ...rest }));
            }}
            onClear={() => {
              if (window.confirm(L(`删除 ${itemName} 上的全部 ${count} 个画图？`, `Delete all ${count} drawings on ${itemName}?`))) {
                klineRef.current?.clearAll();
              }
            }}
          />
        )}
        <div className="chart-area inset" ref={areaRef}>
          {view === 'intraday' ? (
            trendErr && !trends ? (
              <div className="chart-empty">
                {L('分时加载失败：', 'Failed to load intraday data: ')}
                {trendErr}
              </div>
            ) : (
              <IntradayChart data={trends && trends.secid === secid ? trends : null} colors={colors} />
            )
          ) : (
            <KlineChart
              ref={klineRef}
              api={api}
              secid={item.secid}
              period={view}
              precision={q?.precision ?? 2}
              colors={colors}
              indicators={indicators}
              liveTick={trading ? tick : 0}
              onIndicatorsChange={setIndicators}
              onAddIndicator={() => setShowIndicators(true)}
              drawing={{
                tool,
                magnet: toolbar.magnet,
                keepDrawing: toolbar.keepDrawing,
                style: newStyle,
                locked,
                hidden,
                onToolDone: () => setTool(null),
                onSelect: setSelected,
                onEditText: (id, text) => setPrompt({ id, text, isNew: text === '' }),
                onCountChange: setCount,
              }}
            />
          )}
          {isK && selected && !prompt && !hidden && (
            <DrawingStyleBar
              key={selected.id}
              sel={selected}
              avoidToken={`${favPos.x},${favPos.y},${focus},${toolbar.showFavBar}`}
              onChange={(patch) => {
                const style = klineRef.current?.setStyle(selected.id, patch);
                if (style) setSelected({ ...selected, style });
              }}
              onEditText={() => setPrompt({ id: selected.id, text: selected.text, isNew: false })}
              onDelete={() => klineRef.current?.remove(selected.id)}
            />
          )}
          {prompt && (
            <TextPrompt
              key={prompt.id}
              initial={prompt.text}
              onSubmit={(text) => {
                if (text) klineRef.current?.setText(prompt.id, text);
                else if (prompt.isNew) klineRef.current?.remove(prompt.id);
                if (text && selected?.id === prompt.id) setSelected({ ...selected, text });
                setPrompt(null);
              }}
              onCancel={cancelPrompt}
            />
          )}
        </div>
      </div>
      {isK && toolbar.showFavBar && (
        <FavoritesBar
          favorites={toolbar.favorites}
          tool={tool}
          pos={favPos}
          boundsRef={focus ? null : areaRef}
          onMove={setFavPos}
          onPick={(name) => setTool(name)}
          onClose={() => setTb((s) => ({ ...DEFAULT_TOOLBAR, ...s, showFavBar: false }))}
        />
      )}
      {showIndicators && (
        <IndicatorDialog
          config={indicators}
          onChange={(c) => {
            setIndicators(c);
          }}
          onClose={() => setShowIndicators(false)}
        />
      )}
    </Panel>
  );
}
