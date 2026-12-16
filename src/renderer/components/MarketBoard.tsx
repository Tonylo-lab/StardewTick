import { dirClass, fmtPct, fmtPrice } from '../lib/format';
import { L } from '../lib/i18n';
import { MARKET_NAMES, STATE_LABELS, localTime, marketState } from '../lib/marketClock';
import type { EquityMarket as Market, Quote } from '../types';
import { Panel } from './ui';

export const BOARD_INDEXES: Record<Market, { secid: string; readonly name: string }> = {
  A: { secid: '1.000001', get name() { return L('上证指数', 'SSE'); } },
  HK: { secid: '100.HSI', get name() { return L('恒生指数', 'HSI'); } },
  US: { secid: '100.SPX', get name() { return L('标普500', 'S&P 500'); } },
};

const PLACES: Record<Market, string> = {
  get A() { return L('沪深', 'SH/SZ'); },
  get HK() { return L('香港', 'HK'); },
  get US() { return L('纽约', 'NY'); },
};

export function MarketBoard({
  quotes,
  now,
  demo,
  onPick,
}: {
  quotes: Record<string, Quote>;
  now: number;
  demo: boolean;
  onPick: (secid: string, market: Market, name: string) => void;
}) {
  return (
    <Panel className="markets" title={L('三地集市', 'Global Markets')}>
      <ul className="market-rows">
        {(['A', 'HK', 'US'] as Market[]).map((m) => {
          const st = marketState(m, now);
          const lt = localTime(m, now);
          const idx = BOARD_INDEXES[m];
          const q = demo ? null : quotes[idx.secid];
          return (
            <li
              key={m}
              className={`market-row ${demo ? '' : 'clickable'}`}
              onClick={() => !demo && onPick(idx.secid, m, idx.name)}
              title={demo ? undefined : L(`点击查看${idx.name}`, `Click to view ${idx.name}`)}
            >
              <div className="mr-left">
                <span className={`lamp lamp-${st}`} />
                <span className="mr-name">{MARKET_NAMES[m]}</span>
                <span className="mr-clock">
                  {PLACES[m]} {lt.hhmm}
                </span>
              </div>
              <div className="mr-mid">
                <span className={`state state-${st}`}>{STATE_LABELS[st]}</span>
              </div>
              {!demo && (
                <div className={`mr-index ${dirClass(q?.pct)}`}>
                  <span className="mr-iname">{idx.name}</span>
                  <span>{fmtPrice(q?.price, 2)}</span>
                  <span>{fmtPct(q?.pct)}</span>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
