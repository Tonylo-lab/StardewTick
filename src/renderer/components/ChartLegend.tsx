/**
 * K 线图例：替代图表自带的文字图例。
 * - 显示十字光标所在那根 K 线的开高低收和各指标数值；
 * - 点指标名字直接改参数、每条线的颜色和粗细，也能隐藏或删除，不用再打开「指标」面板；
 * - 可以整体收起，只留一排指标名字，不挡盘面。
 */
import { useEffect, useRef, useState } from 'react';
import type { Chart, Indicator } from 'klinecharts';
import { fmtBig } from '../lib/format';
import { L } from '../lib/i18n';
import { LINE_COLORS, indicatorMeta, lineColor, type ActiveIndicator, type IndicatorConfig } from '../lib/indicators';
import { localTime } from '../lib/marketClock';
import { sfx } from '../lib/sound';
import { useStored } from '../lib/storage';
import type { ChartColors } from './IntradayChart';
import { ParamEditor } from './IndicatorDialog';

type Pane = 'main' | 'sub';

interface Editing {
  pane: Pane;
  name: string;
  x: number;
  y: number;
}

const paneIdOf = (pane: Pane, name: string) => (pane === 'main' ? 'candle_pane' : `sub_${name}`);

function fmtNum(v: unknown, digits: number, big: boolean) {
  if (typeof v !== 'number' || !Number.isFinite(v)) return '--';
  if (big) return fmtBig(v);
  return v.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: false });
}

export function ChartLegend({
  chart,
  tick,
  hoverIndex,
  indicators,
  precision,
  colors,
  onChange,
  onAdd,
}: {
  chart: Chart;
  /** 数据、指标、尺寸变化时 +1 */
  tick: number;
  hoverIndex: number | null;
  indicators: IndicatorConfig;
  precision: number;
  colors: ChartColors;
  onChange: (c: IndicatorConfig) => void;
  onAdd: () => void;
}) {
  const [collapsed, setCollapsed] = useStored<boolean>('legendCollapsed', false);
  const [editing, setEditing] = useState<Editing | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  void tick;

  // 指标被删掉后关掉编辑框
  useEffect(() => {
    if (editing && !indicators[editing.pane].some((i) => i.name === editing.name)) setEditing(null);
  }, [indicators, editing]);

  const data = chart.getDataList();
  if (!data.length) return null;
  const idx = hoverIndex !== null && hoverIndex >= 0 && hoverIndex < data.length ? hoverIndex : data.length - 1;
  const k = data[idx];
  const prev = data[idx - 1];
  const chg = prev ? ((k.close - prev.close) / prev.close) * 100 : null;
  const dirColor = (v: number) => (v > 0 ? colors.up : v < 0 ? colors.down : 'var(--ink-2)');

  const update = (pane: Pane, name: string, patch: Partial<ActiveIndicator> | null) => {
    onChange({
      ...indicators,
      [pane]: patch === null ? indicators[pane].filter((i) => i.name !== name) : indicators[pane].map((i) => (i.name === name ? { ...i, ...patch } : i)),
    });
  };

  const openEditor = (e: React.MouseEvent, pane: Pane, name: string) => {
    e.stopPropagation();
    sfx.select();
    const root = rootRef.current?.getBoundingClientRect();
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    if (editing?.name === name && editing.pane === pane) {
      setEditing(null);
      return;
    }
    setEditing({ pane, name, x: r.left - (root?.left ?? 0), y: r.bottom - (root?.top ?? 0) + 4 });
  };

  const chartInd = (pane: Pane, name: string): Indicator | undefined => chart.getIndicators({ paneId: paneIdOf(pane, name), name })[0];

  /** 一行指标：名字（可点）+ 数值 + 显隐/删除 */
  const row = (pane: Pane, cfg: ActiveIndicator) => {
    const ind = chartInd(pane, cfg.name);
    const meta = indicatorMeta(cfg.name);
    const params = cfg.params ?? meta?.defaults ?? [];
    const label = `${ind?.shortName ?? cfg.name}${params.length ? `(${params.join(',')})` : ''}`;
    const values: Array<{ title: string; text: string; color: string }> = [];
    if (ind && !collapsed && !cfg.hidden) {
      const res = (ind.result?.[idx] ?? {}) as Record<string, unknown>;
      const digits = ind.series === 'price' ? precision : ind.precision;
      let li = 0;
      for (const f of ind.figures) {
        if (!f.title) continue;
        const v = res[f.key];
        let color = 'var(--ink-2)';
        if (f.type === 'line') color = lineColor(cfg, li++);
        else if (f.type === 'bar') color = typeof v === 'number' ? (ind.name === 'VOL' ? (k.close >= k.open ? colors.up : colors.down) : dirColor(v)) : color;
        values.push({ title: f.title.replace(/:\s*$/, ''), text: fmtNum(v, digits, ind.shouldFormatBigNumber), color });
      }
    }
    const active = editing?.pane === pane && editing.name === cfg.name;
    const removeLabel = L(`移除 ${cfg.name} 指标`, `Remove ${cfg.name} indicator`);
    return (
      <div key={`${pane}-${cfg.name}`} className={`lg-row ${cfg.hidden ? 'is-hidden' : ''}`}>
        <span className="lg-controls">
          <button
            type="button"
            className={`lg-name ${active ? 'is-active' : ''}`}
            title={L('点击修改参数、颜色', 'Click to edit parameters & colors')}
            onClick={(e) => openEditor(e, pane, cfg.name)}
          >
            {label}
          </button>
          <button
            type="button"
            className="lg-action lg-remove"
            title={removeLabel}
            aria-label={removeLabel}
            onClick={(e) => {
              e.stopPropagation();
              sfx.trash();
              update(pane, cfg.name, null);
            }}
          >
            ×
          </button>
          {!collapsed && (
            <button
              type="button"
              className="lg-action"
              title={cfg.hidden ? L('显示', 'Show') : L('隐藏', 'Hide')}
              onClick={(e) => {
                e.stopPropagation();
                sfx.click();
                update(pane, cfg.name, { hidden: !cfg.hidden });
              }}
            >
              {cfg.hidden ? '◌' : '◉'}
            </button>
          )}
        </span>
        {values.map((v) => (
          <span key={v.title} className="lg-val">
            <span style={{ color: v.color }}>{v.title}</span> {v.text}
          </span>
        ))}
      </div>
    );
  };

  const date = localTime('A', k.timestamp).date;
  const subTops = indicators.sub.map((cfg) => ({ cfg, top: chart.getSize(paneIdOf('sub', cfg.name))?.top ?? null }));

  return (
    <div className={`chart-legend ${collapsed ? 'is-collapsed' : ''}`} ref={rootRef} onMouseDown={(e) => e.target === e.currentTarget && setEditing(null)}>
      <div className="lg-pane" style={{ top: 2 }}>
        <div className="lg-row lg-candle">
          <button
            type="button"
            className="lg-toggle"
            title={collapsed ? L('展开图例', 'Expand legend') : L('收起图例（只留指标名字）', 'Collapse legend (names only)')}
            onClick={() => {
              sfx.click();
              setCollapsed(!collapsed);
              setEditing(null);
            }}
          >
            {collapsed ? '▸' : '▾'}
          </button>
          {!collapsed && (
            <>
              <span className="lg-val">{date}</span>
              <span className="lg-val">
                {L('开', 'O')} <b style={{ color: dirColor(k.open - (prev?.close ?? k.open)) }}>{fmtNum(k.open, precision, false)}</b>
              </span>
              <span className="lg-val">
                {L('高', 'H')} <b style={{ color: dirColor(k.high - (prev?.close ?? k.high)) }}>{fmtNum(k.high, precision, false)}</b>
              </span>
              <span className="lg-val">
                {L('低', 'L')} <b style={{ color: dirColor(k.low - (prev?.close ?? k.low)) }}>{fmtNum(k.low, precision, false)}</b>
              </span>
              <span className="lg-val">
                {L('收', 'C')} <b style={{ color: dirColor(k.close - (prev?.close ?? k.close)) }}>{fmtNum(k.close, precision, false)}</b>
              </span>
              {chg !== null && (
                <span className="lg-val">
                  {L('幅', 'Chg')} <b style={{ color: dirColor(chg) }}>{`${chg > 0 ? '+' : ''}${chg.toFixed(2)}%`}</b>
                </span>
              )}
              <span className="lg-val">
                {L('量', 'V')} {fmtBig(k.volume ?? 0)}
              </span>
            </>
          )}
          {collapsed && indicators.main.map((cfg) => row('main', cfg))}
          {collapsed && (
            <button type="button" className="lg-add" title={L('添加指标', 'Add indicator')} onClick={onAdd}>
              ＋
            </button>
          )}
        </div>
        {!collapsed && indicators.main.map((cfg) => row('main', cfg))}
        {!collapsed && (
          <div className="lg-row">
            <button type="button" className="lg-add" title={L('添加指标', 'Add indicator')} onClick={onAdd}>
              {L('＋ 指标', '+ Indicator')}
            </button>
          </div>
        )}
      </div>
      {subTops.map(({ cfg, top }) =>
        top === null ? null : (
          <div key={cfg.name} className="lg-pane" style={{ top: top + 2 }}>
            {row('sub', cfg)}
          </div>
        ),
      )}
      {editing && (
        <IndicatorEditor
          key={`${editing.pane}-${editing.name}`}
          pane={editing.pane}
          cfg={indicators[editing.pane].find((i) => i.name === editing.name)}
          ind={chartInd(editing.pane, editing.name)}
          x={editing.x}
          y={editing.y}
          onPatch={(p) => update(editing.pane, editing.name, p)}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

const WIDTHS = [1, 2, 3];

function IndicatorEditor({
  pane,
  cfg,
  ind,
  x,
  y,
  onPatch,
  onClose,
}: {
  pane: Pane;
  cfg: ActiveIndicator | undefined;
  ind: Indicator | undefined;
  x: number;
  y: number;
  onPatch: (p: Partial<ActiveIndicator> | null) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: x, top: y });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    const onDown = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      if (ref.current && !ref.current.contains(t) && !t.closest('.lg-name')) onClose();
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('mousedown', onDown, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('mousedown', onDown, true);
    };
  }, [onClose]);

  // 不要超出图表区域
  useEffect(() => {
    const el = ref.current;
    const parent = el?.parentElement;
    if (!el || !parent) return;
    const maxLeft = parent.clientWidth - el.offsetWidth - 4;
    const maxTop = parent.clientHeight - el.offsetHeight - 4;
    setPos({ left: Math.max(4, Math.min(x, maxLeft)), top: Math.max(4, Math.min(y, maxTop)) });
  }, [x, y]);

  if (!cfg) return null;
  const meta = indicatorMeta(cfg.name);
  const lines = (ind?.figures ?? []).filter((f) => f.type === 'line');
  const setColor = (i: number, color: string) => {
    const next = lines.map((_, k) => lineColor(cfg, k));
    next[i] = color;
    onPatch({ colors: next });
  };

  return (
    <div className="lg-editor" ref={ref} style={pos} onMouseDown={(e) => e.stopPropagation()}>
      <div className="lg-editor-head">
        <b>{cfg.name}</b> <span className="muted">{meta?.cn}</span>
        <span className={`ind-pane ind-pane-${pane}`}>{pane === 'main' ? L('主图', 'Main') : L('副图', 'Sub')}</span>
        <button type="button" className="lg-editor-close" title={L('关闭（Esc）', 'Close (Esc)')} onClick={onClose}>
          ×
        </button>
      </div>
      {meta && meta.defaults.length > 0 && (
        <div className="lg-editor-sec">
          <div className="lg-editor-label">{L('参数', 'Parameters')}</div>
          <ParamEditor meta={meta} params={cfg.params} onChange={(p) => onPatch({ params: p })} />
        </div>
      )}
      {lines.length > 0 && (
        <div className="lg-editor-sec">
          <div className="lg-editor-label">{L('线条颜色', 'Line Colors')}</div>
          {lines.map((f, i) => (
            <div key={f.key} className="lg-color-row">
              <span className="lg-color-name">{(f.title ?? f.key).replace(/:\s*$/, '')}</span>
              {LINE_COLORS.map((c) => (
                <button
                  type="button"
                  key={c}
                  className={`lg-swatch ${lineColor(cfg, i).toLowerCase() === c.toLowerCase() ? 'is-active' : ''}`}
                  style={{ background: c }}
                  onClick={() => setColor(i, c)}
                />
              ))}
              <label className="lg-custom" title={L('自定义颜色', 'Custom color')}>
                <input type="color" value={lineColor(cfg, i)} onChange={(e) => setColor(i, e.target.value)} />
              </label>
            </div>
          ))}
          <div className="lg-color-row">
            <span className="lg-color-name">{L('粗细', 'Width')}</span>
            {WIDTHS.map((w) => (
              <button type="button" key={w} className={`tb-width ${(cfg.width ?? 1) === w ? 'is-active' : ''}`} onClick={() => onPatch({ width: w })}>
                <span style={{ borderTop: `${w}px solid var(--ink)` }} />
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="lg-editor-actions">
        <button type="button" className="paper-link" onClick={() => onPatch({ hidden: !cfg.hidden })}>
          {cfg.hidden ? L('显示', 'Show') : L('隐藏', 'Hide')}
        </button>
        {(cfg.colors || (cfg.width && cfg.width !== 1)) && (
          <button type="button" className="paper-link" onClick={() => onPatch({ colors: undefined, width: undefined })}>
            {L('恢复默认样式', 'Reset Style')}
          </button>
        )}
        <button
          type="button"
          className="paper-link lg-delete"
          onClick={() => {
            sfx.trash();
            onPatch(null);
          }}
        >
          {L('删除指标', 'Remove')}
        </button>
      </div>
    </div>
  );
}
