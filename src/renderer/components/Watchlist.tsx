import { useEffect, useState } from 'react';
import type { Api } from '../lib/api';
import { dirClass, fmtPct, fmtPrice } from '../lib/format';
import { L, stockName } from '../lib/i18n';
import { MARKET_NAMES } from '../lib/marketClock';
import { sfx } from '../lib/sound';
import type { Exchange, Market, Quote, SearchResult, WatchItem } from '../types';
import { ExchangeBadge, EXCHANGES } from './ExchangeBadge';
import { Empty, Icon, Panel, Tabs } from './ui';

type Filter = 'all' | Market;

export function Watchlist({
  api,
  items,
  quotes,
  selected,
  onSelect,
  onAdd,
  onRemove,
  onReorder,
  compact = false,
}: {
  api: Api;
  items: WatchItem[];
  quotes: Record<string, Quote>;
  selected: string | null;
  onSelect: (secid: string) => void;
  onAdd: (item: WatchItem) => void;
  onRemove: (secid: string) => void;
  onReorder: (from: number, to: number) => void;
  compact?: boolean;
}) {
  const [filter, setFilter] = useState<Filter>('all');
  const shown = items.filter((i) => filter === 'all' || i.market === filter);
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  const list = (
    <ul className="watch-list inset">
      {shown.length === 0 && (
        <Empty>{items.length === 0 ? L('自选还是空的，在上面搜索并添加吧', 'Your watchlist is empty. Search above to add stocks.') : L('这个市场里还没有自选', 'No stocks in this market yet')}</Empty>
      )}
      {shown.map((item) => {
        const q = quotes[item.secid];
        const idx = items.indexOf(item);
        return (
          <li
            key={item.secid}
            className={`watch-item ${selected === item.secid ? 'is-selected' : ''} ${dragIdx === idx ? 'is-dragging' : ''}`}
            onClick={() => {
              if (selected !== item.secid) sfx.select();
              onSelect(item.secid);
            }}
            draggable={!compact}
            onDragStart={() => setDragIdx(idx)}
            onDragEnd={() => setDragIdx(null)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (dragIdx !== null && dragIdx !== idx) onReorder(dragIdx, idx);
              setDragIdx(null);
            }}
            title={compact ? undefined : L('拖动可以调整顺序', 'Drag to reorder')}
          >
            <div className="watch-name">
              <span className="name">{stockName(item.secid, item.name, q)}</span>
              <span className="code">
                {item.market === 'CRYPTO' ? <ExchangeBadge secid={item.secid} /> : <><i className={`mkt mkt-${item.market}`}>{MARKET_NAMES[item.market]}</i>{item.code}</>}
              </span>
            </div>
            <div className={`watch-price ${dirClass(q?.pct)}`}>
              <span className="price">{fmtPrice(q?.price ?? q?.preClose, q?.precision)}</span>
              <span className="pct">{fmtPct(q?.pct)}</span>
            </div>
            {!compact && (
              <button
                type="button"
                className="watch-remove"
                title={L('移出自选', 'Remove from watchlist')}
                onClick={(e) => {
                  e.stopPropagation();
                  sfx.trash();
                  onRemove(item.secid);
                }}
              >
                ×
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );

  if (compact) return list;

  return (
    <Panel
      className="watch"
      title={
        <>
          <Icon name="star" /> {L('我的自选', 'Watchlist')}
        </>
      }
    >
      <SearchBox key={filter + api.demo} filter={filter} api={api} onPick={onAdd} existing={items} />
      <Tabs<Filter>
        className="watch-tabs"
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'all', label: L('全部', 'All') },
          { value: 'A', label: L('A股', 'CN') },
          { value: 'HK', label: L('港股', 'HK') },
          { value: 'US', label: L('美股', 'US') },
          ...(!api.demo ? [{ value: 'CRYPTO' as const, label: L('加密', 'Crypto') }] : []),
        ]}
      />
      {list}
    </Panel>
  );
}

function SearchBox({ api, onPick, existing, filter }: { api: Api; onPick: (i: WatchItem) => void; existing: WatchItem[]; filter: Filter }) {
  const [kw, setKw] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const k = kw.trim();
    if (!open || (!k && filter !== 'CRYPTO')) {
      setResults([]);
      setStatus('idle');
      return;
    }
    let cancelled = false;
    setResults([]);
    setStatus('loading');
    const t = setTimeout(async () => {
      const sources: (Exchange | 'stock')[] = filter === 'CRYPTO' ? EXCHANGES :
        filter === 'all' && !api.demo && /^[a-z\d/_ -]+$/i.test(k) ? ['stock', ...EXCHANGES] : ['stock'];
      const groups = new Map<string, SearchResult[]>();
      await Promise.allSettled(sources.map(async (source) => {
        const r = await api.search(k, source === 'stock' ? undefined : source);
        if (cancelled) return;
        groups.set(source, r.data.filter(row => filter === 'all' || row.market === filter));
        const stocks = groups.get('stock') ?? [];
        const venues = EXCHANGES.map(id => groups.get(id) ?? []);
        // Show the best matching pair from each venue together, Binance first.
        const coins = Array.from({ length: Math.max(...venues.map(v => v.length)) }, (_, i) => venues.flatMap(v => v[i] ? [v[i]] : [])).flat();
        const exact = coins.filter(row => row.code.split('/')[0] === k.toUpperCase() || row.code.replace('/', '') === k.toUpperCase().replace(/[\s/_-]/g, ''));
        setResults([...exact, ...stocks, ...coins.filter(row => !exact.includes(row))]);
        setActive(0);
      }));
      if (!cancelled) setStatus(groups.size ? 'idle' : 'error');
    }, 250);
    return () => { cancelled = true; clearTimeout(t); };
  }, [kw, api, filter, open]);

  const pick = (r: SearchResult) => {
    sfx.coin();
    onPick({ secid: r.secid, code: r.code, name: r.name, market: r.market });
    setKw('');
    setOpen(false);
  };

  return (
    <div className="search">
      <label className="search-box inset">
        <Icon name="glass" />
        <input
          value={kw}
          placeholder={api.demo ? L('搜索演示股票，如 FARM', 'Search demo stocks, e.g. FARM') : filter === 'CRYPTO' ? L('搜索交易对，如 BTC/USDT', 'Find a pair, e.g. BTC/USDT') : L('搜索代码或名称，如 BTC、茅台', 'Search symbol or name, e.g. BTC')}
          onChange={(e) => {
            setKw(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') setActive((a) => Math.min(results.length - 1, a + 1));
            else if (e.key === 'ArrowUp') setActive((a) => Math.max(0, a - 1));
            else if (e.key === 'Enter' && results[active]) pick(results[active]);
            else if (e.key === 'Escape') setOpen(false);
          }}
        />
      </label>
      {open && (kw.trim() || filter === 'CRYPTO') && (
        <ul className="search-results">
          {status === 'loading' && results.length === 0 && <li className="hint">{L('正在翻找……', 'Searching...')}</li>}
          {status === 'error' && <li className="hint">{L('搜索失败，请检查网络', 'Search failed. Check your connection.')}</li>}
          {status === 'idle' && results.length === 0 && <li className="hint">{L('没有找到，换个关键词试试', 'No matches found')}</li>}
          {results.map((r, i) => {
            const has = existing.some((e) => e.secid === r.secid);
            return (
              <li
                key={r.secid}
                className={`${i === active ? 'is-active' : ''}`}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(r);
                }}
              >
                <span className="name">{stockName(r.secid, r.name)}</span>
                <span className="code">{r.market === 'CRYPTO' ? <ExchangeBadge secid={r.secid} /> : r.code}</span>
                <span className="type">{r.market === 'CRYPTO' ? L('现货', 'Spot') : r.typeName}</span>
                <span className="act">{has ? L('已添加', 'Added') : L('+ 自选', '+ Add')}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
