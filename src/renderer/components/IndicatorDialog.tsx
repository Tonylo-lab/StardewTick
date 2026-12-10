import { useEffect, useMemo, useState } from 'react';
import { INDICATORS, MAX_SUB, indicatorMeta, type ActiveIndicator, type IndicatorConfig, type IndicatorMeta } from '../lib/indicators';
import { toolIcon } from '../lib/drawingTools';
import { L, getLang } from '../lib/i18n';
import { sfx } from '../lib/sound';
import { DEFAULT_INDICATORS } from '../lib/indicators';
import { Icon, PixelButton, Tabs } from './ui';

type Filter = 'all' | 'main' | 'sub';

export function IndicatorDialog({
  config,
  onChange,
  onClose,
}: {
  config: IndicatorConfig;
  onChange: (c: IndicatorConfig) => void;
  onClose: () => void;
}) {
  const [kw, setKw] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const isOn = (m: IndicatorMeta) => config[m.pane].some((i) => i.name === m.name);
  const subFull = config.sub.length >= MAX_SUB;

  const lang = getLang();
  const list = useMemo(() => {
    const raw = kw.trim();
    const k = raw.toUpperCase();
    return INDICATORS.filter(
      (m) =>
        (filter === 'all' || m.pane === filter) &&
        (!k ||
          m.name.includes(k) ||
          m.cnRaw.includes(raw) ||
          m.descRaw.includes(raw) ||
          m.enRaw.toUpperCase().includes(k) ||
          m.descEnRaw.toUpperCase().includes(k)),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kw, filter, lang]);

  const toggle = (m: IndicatorMeta) => {
    const pane = config[m.pane];
    if (isOn(m)) {
      sfx.trash();
      onChange({ ...config, [m.pane]: pane.filter((i) => i.name !== m.name) });
    } else {
      if (m.pane === 'sub' && subFull) return;
      sfx.coin();
      onChange({ ...config, [m.pane]: [...pane, { name: m.name }] });
    }
  };

  const setParams = (pane: 'main' | 'sub', name: string, params: number[] | undefined) => {
    onChange({ ...config, [pane]: config[pane].map((i) => (i.name === name ? { ...i, params } : i)) });
  };

  const active: Array<{ pane: 'main' | 'sub'; ind: ActiveIndicator }> = [
    ...config.main.map((ind) => ({ pane: 'main' as const, ind })),
    ...config.sub.map((ind) => ({ pane: 'sub' as const, ind })),
  ];

  return (
    <div className="modal-mask" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal panel modal-wide" role="dialog" aria-label={L('指标', 'Indicators')}>
        <header className="panel-head">
          <h2 className="panel-title">
            <img className="px-icon" src={toolIcon('indicator')} width={16} height={16} alt="" /> {L('指标', 'Indicators')}
          </h2>
          <PixelButton small variant="red" title={L('关闭', 'Close')} onClick={onClose}>
            <Icon name="x" size={10} />
          </PixelButton>
        </header>
        <div className="panel-body ind-body">
          <section className="ind-active">
            <div className="ind-section-title">
              {L('已添加', 'Active')}{' '}
              <span className="muted">
                {L(`主图 ${config.main.length} · 副图 ${config.sub.length}/${MAX_SUB}`, `Main ${config.main.length} · Sub ${config.sub.length}/${MAX_SUB}`)}
              </span>
              <PixelButton small variant="paper" onClick={() => onChange(DEFAULT_INDICATORS)}>
                {L('恢复默认', 'Reset')}
              </PixelButton>
            </div>
            {active.length === 0 && <div className="muted">{L('还没有添加指标，在右边挑几个吧。', 'No indicators added yet—pick some on the right.')}</div>}
            <ul>
              {active.map(({ pane, ind }) => {
                const m = indicatorMeta(ind.name);
                if (!m) return null;
                return (
                  <li key={`${pane}-${ind.name}`} className="ind-row">
                    <div className="ind-row-head">
                      <span className={`ind-pane ind-pane-${pane}`}>{pane === 'main' ? L('主图', 'Main') : L('副图', 'Sub')}</span>
                      <b>{m.name}</b>
                      <span>{m.cn}</span>
                      <button type="button" className="ind-remove" title={L('移除', 'Remove')} onClick={() => toggle(m)}>
                        ×
                      </button>
                    </div>
                    {m.defaults.length > 0 && (
                      <ParamEditor meta={m} params={ind.params} onChange={(p) => setParams(pane, ind.name, p)} />
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
          <section className="ind-catalog">
            <div className="ind-catalog-head">
              <label className="search-box inset">
                <Icon name="glass" />
                <input
                  value={kw}
                  autoFocus
                  placeholder={L('搜索指标，如 MACD、布林、超买', 'Search indicators, e.g. MACD, Bollinger, RSI')}
                  onChange={(e) => setKw(e.target.value)}
                />
              </label>
              <Tabs<Filter>
                value={filter}
                onChange={setFilter}
                options={[
                  { value: 'all', label: L('全部', 'All') },
                  { value: 'main', label: L('主图', 'Main') },
                  { value: 'sub', label: L('副图', 'Sub') },
                ]}
              />
            </div>
            <ul className="ind-list inset">
              {list.map((m) => {
                const on = isOn(m);
                const disabled = !on && m.pane === 'sub' && subFull;
                return (
                  <li
                    key={m.name}
                    className={`ind-item ${on ? 'is-on' : ''} ${disabled ? 'is-disabled' : ''}`}
                    onClick={() => !disabled && toggle(m)}
                    title={disabled ? L(`副图最多 ${MAX_SUB} 个，先移除一个`, `Max ${MAX_SUB} sub-panes; remove one first`) : on ? L('点击移除', 'Click to remove') : L('点击添加', 'Click to add')}
                  >
                    <span className="ind-check">{on ? '✓' : ''}</span>
                    <div className="ind-info">
                      <div>
                        <b>{m.name}</b> {m.cn} <span className={`ind-pane ind-pane-${m.pane}`}>{m.pane === 'main' ? L('主图', 'Main') : L('副图', 'Sub')}</span>
                        <span className="ind-cat">{m.category}</span>
                      </div>
                      <div className="muted">{m.desc}</div>
                    </div>
                  </li>
                );
              })}
              {list.length === 0 && <li className="muted ind-none">{L('没有找到相关指标', 'No matching indicators')}</li>}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}

export function ParamEditor({
  meta,
  params,
  onChange,
}: {
  meta: IndicatorMeta;
  params?: number[];
  onChange: (p: number[] | undefined) => void;
}) {
  const values = params ?? meta.defaults;
  const [draft, setDraft] = useState(values.map(String));
  useEffect(() => setDraft((params ?? meta.defaults).map(String)), [params, meta.defaults]);
  const v = meta.variable;

  const commit = (next: string[]) => {
    let nums: number[];
    if (v) {
      // 可变条数：周期取正整数，填错/清空的那一条直接去掉
      nums = next.map((s) => Math.round(Number(s))).filter((n) => Number.isFinite(n) && n > 0 && n <= 1000);
      if (nums.length < v.min) nums = (params ?? meta.defaults).slice();
    } else {
      nums = next.map((s, i) => {
        const n = Number(s);
        return Number.isFinite(n) && n > 0 ? n : meta.defaults[i];
      });
    }
    const same = nums.length === meta.defaults.length && nums.every((n, i) => n === meta.defaults[i]);
    onChange(same ? undefined : nums);
    setDraft(nums.map(String));
  };

  const labels = v ? draft.map((_, i) => `${v.label}${i + 1}`) : meta.paramNames;
  const suggest = () => {
    // 新加一条时给个顺手的周期：在最后一条的基础上翻倍
    const nums = draft.map(Number).filter((n) => Number.isFinite(n) && n > 0);
    const last = nums.length ? Math.max(...nums) : 5;
    const pool = [5, 10, 20, 30, 60, 120, 250];
    return pool.find((p) => p > last && !nums.includes(p)) ?? Math.min(1000, last * 2);
  };

  return (
    <div className="ind-params">
      {labels.map((label, i) => (
        <label key={i} className={v ? 'is-var' : ''}>
          <span className="muted">
            {label}
            {v && draft.length > v.min && (
              <button
                type="button"
                className="ind-param-del"
                title={L('删掉这一条', 'Remove line')}
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.preventDefault();
                  sfx.trash();
                  commit(draft.filter((_, k) => k !== i));
                }}
              >
                ×
              </button>
            )}
          </span>
          <input
            className="inset"
            value={draft[i] ?? ''}
            inputMode="decimal"
            onChange={(e) => {
              const next = [...draft];
              next[i] = e.target.value;
              setDraft(next);
            }}
            onBlur={() => commit(draft)}
            onKeyDown={(e) => e.key === 'Enter' && commit(draft)}
          />
        </label>
      ))}
      {v && draft.length < v.max && (
        <button
          type="button"
          className="ind-add-line"
          title={L(`再加一条（最多 ${v.max} 条）`, `Add another line (max ${v.max})`)}
          onClick={() => {
            sfx.coin();
            commit([...draft, String(suggest())]);
          }}
        >
          {L('＋ 加一条', '+ Add')}
        </button>
      )}
      {params && (
        <button type="button" className="ind-reset" onClick={() => onChange(undefined)}>
          {L('默认', 'Default')}
        </button>
      )}
    </div>
  );
}
