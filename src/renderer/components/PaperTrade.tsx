import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { CURRENCY, dirClass, fmtBig, fmtChange, fmtPct, fmtPrice } from '../lib/format';
import { L, isEn, stockName } from '../lib/i18n';
import { MARKET_NAMES } from '../lib/marketClock';
import {
  FX,
  fxNote,
  buyReserve,
  cancelOrder,
  freeCash,
  isIndexItem,
  lotSize,
  newAccount,
  placeOrder,
  sellable,
  tradablePrice,
  valuation,
  type OrderType,
  type PaperAccount,
  type PaperOrder,
  type Side,
} from '../lib/paper';
import { sfx } from '../lib/sound';
import { track } from '../lib/activity';
import { uid } from '../lib/format';
import type { Quote, WatchItem } from '../types';
import { Icon, PixelButton, Tabs } from './ui';

const PRESETS = [50_000, 100_000, 1_000_000];

function money(v: number) {
  return v.toLocaleString(isEn() ? 'en-US' : 'zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** 开户 / 重置账户的表单 */
function OpenAccount({ onOpen, onCancel, initial }: { onOpen: (amount: number) => void; onCancel?: () => void; initial?: number }) {
  const [amount, setAmount] = useState(String(initial ?? 100000));
  const n = Number(amount);
  const ok = Number.isFinite(n) && n >= 1000 && n <= 1e10;
  return (
    <form
      className="paper-open"
      onSubmit={(e) => {
        e.preventDefault();
        if (ok) onOpen(Math.round(n * 100) / 100);
      }}
    >
      <div>{L('拿一笔虚拟资金练练手：挂单、成交、盈亏都只记在本机，不会动真钱。', 'Practice with virtual funds: orders, fills, and P&L stay strictly local—no real money involved.')}</div>
      <label className="paper-field">
        <span>{L('初始资金', 'Starting Cash')}</span>
        <input className="inset" value={amount} inputMode="decimal" onChange={(e) => setAmount(e.target.value)} autoFocus />
        <span className="muted">{L('元', 'CNY')}</span>
      </label>
      <div className="paper-quick">
        {PRESETS.map((p) => (
          <button type="button" key={p} className={Number(amount) === p ? 'is-on' : ''} onClick={() => setAmount(String(p))}>
            {fmtBig(p, 0)}
          </button>
        ))}
      </div>
      {!ok && <div className="paper-err">{L('金额需在 1000 元到 100 亿元之间', 'Amount must be between 1,000 and 10,000,000,000 CNY')}</div>}
      <div className="form-actions">
        <PixelButton small type="submit" disabled={!ok}>
          {onCancel ? L('重新开户', 'Reset Account') : L('开通模拟账户', 'Open Paper Account')}
        </PixelButton>
        {onCancel && (
          <PixelButton small variant="paper" onClick={onCancel}>
            {L('取消', 'Cancel')}
          </PixelButton>
        )}
      </div>
      <div className="muted">
        {L('佣金万 3（最低 5 元），A 股卖出另收印花税 0.05%，A 股 T+1。', '0.03% commission (min 5 CNY), 0.05% CN sell stamp duty, CN T+1 settlement. ')}
        {fxNote()}
        {L('。', '.')}
      </div>
    </form>
  );
}

export function PaperTrade({
  item,
  quote,
  quotes,
  account,
  onAccount,
}: {
  item: WatchItem;
  quote: Quote | null;
  quotes: Record<string, Quote>;
  account: PaperAccount | null;
  onAccount: (next: PaperAccount | null | ((prev: PaperAccount | null) => PaperAccount | null)) => void;
}) {
  const [side, setSide] = useState<Side>('buy');
  const [type, setType] = useState<OrderType>('limit');
  const [price, setPrice] = useState('');
  const [qty, setQty] = useState('');
  const [err, setErr] = useState('');
  const [showLedger, setShowLedger] = useState(false);
  const [resetting, setResetting] = useState(false);

  const p = quote?.precision ?? 2;
  const ref = quote?.price ?? quote?.preClose ?? null;
  const live = tradablePrice(quote ?? undefined);
  const lot = lotSize(item.market);
  const tick = 1 / 10 ** Math.min(p, 3);

  // 切换股票时，委托价默认填现价
  useEffect(() => {
    setPrice(ref !== null ? ref.toFixed(p) : '');
    setQty('');
    setErr('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.secid]);
  // 第一次拿到报价时补上委托价
  useEffect(() => {
    if (price === '' && ref !== null) setPrice(ref.toFixed(p));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref]);

  if (!account) {
    return <OpenAccount onOpen={(amt) => onAccount(newAccount(amt))} />;
  }
  if (resetting) {
    return (
      <OpenAccount
        initial={account.initial}
        onCancel={() => setResetting(false)}
        onOpen={(amt) => {
          sfx.trash();
          onAccount(newAccount(amt));
          setResetting(false);
        }}
      />
    );
  }

  const v = valuation(account, quotes);
  const free = freeCash(account);
  const pos = account.positions[item.secid];
  const canSell = sellable(account, item.secid);
  const usePrice = type === 'market' ? live ?? ref ?? 0 : Number(price);
  const nQty = Number(qty);
  const est = Number.isFinite(usePrice) && usePrice > 0 && nQty > 0 ? usePrice * nQty * FX[item.market] : null;
  const maxBuy = usePrice > 0 ? Math.floor(free / buyReserve(item.market, type === 'market' ? usePrice * 1.02 : usePrice, lot)) * lot : 0;
  // 上面按一手估算，再精确地往下修正
  let maxBuyQty = Math.max(0, maxBuy);
  while (maxBuyQty > 0 && buyReserve(item.market, type === 'market' ? usePrice * 1.02 : usePrice, maxBuyQty) > free) maxBuyQty -= lot;
  const maxQty = side === 'buy' ? maxBuyQty : canSell;

  const setFraction = (f: number) => {
    const raw = Math.floor((maxQty * f) / (side === 'buy' ? lot : 1)) * (side === 'buy' ? lot : 1);
    setQty(raw > 0 ? String(raw) : '0');
  };

  const submit = () => {
    setErr('');
    if (type === 'market' && live === null) {
      setErr(L('现在不在交易时段，只能挂限价单', 'Market closed—only limit orders allowed right now'));
      return;
    }
    const res = placeOrder(account, { item, side, type, price: usePrice, qty: nQty }, uid());
    if (typeof res === 'string') {
      sfx.error();
      setErr(res);
      return;
    }
    sfx.coin();
    onAccount(res);
    track('order');
    setQty('');
  };

  const openOrders = account.orders.filter((o) => o.status === 'open');
  const posPrice = quote?.price ?? quote?.preClose ?? pos?.cost ?? null;
  const posPnl = pos && posPrice !== null ? (posPrice - pos.cost) * pos.shares : null;

  const itemName = stockName(item.secid, item.name, quote);

  return (
    <div className="paper">
      <div className="paper-summary">
        <div>
          {L('总资产', 'Equity')} <b>{money(v.total)}</b>
          <span className={`paper-pnl ${dirClass(v.pnl)}`}>
            {fmtChange(v.pnl, 2)}
            {L(`（${fmtPct(v.pnlPct)}）`, ` (${fmtPct(v.pnlPct)})`)}
          </span>
        </div>
        <div className="muted">
          {L('可用', 'Cash')} {money(free)} · {L('持仓', 'Pos')} {money(v.market)}
          {v.today !== 0 && (
            <>
              {' '}
              · {L('今日', 'Today')} <span className={dirClass(v.today)}>{fmtChange(v.today, 2)}</span>
            </>
          )}
        </div>
        <div className="paper-summary-btns">
          <PixelButton small variant="paper" onClick={() => { setShowLedger(true); track('ledger'); }}>
            <Icon name="scroll" size={12} /> {L('账本', 'Ledger')}
          </PixelButton>
          <PixelButton small variant="paper" onClick={() => setResetting(true)}>
            {L('重置', 'Reset')}
          </PixelButton>
        </div>
      </div>

      {isIndexItem(item) ? (
        <div className="paper-ticket muted">
          {L(
            `${itemName}是指数，不能直接买卖。想跟踪大盘可以搜一只对应的 ETF（例如沪深300ETF 510300）来模拟交易。`,
            `${itemName} is an index and cannot be traded directly. Search for a tracking ETF (e.g. CSI 300 ETF 510300) instead.`,
          )}
        </div>
      ) : (
      <div className="paper-ticket">
        <div className="paper-sides">
          <button type="button" className={`paper-side buy ${side === 'buy' ? 'is-on' : ''}`} onClick={() => { sfx.select(); setSide('buy'); setErr(''); }}>
            {L('买入', 'Buy')}
          </button>
          <button type="button" className={`paper-side sell ${side === 'sell' ? 'is-on' : ''}`} onClick={() => { sfx.select(); setSide('sell'); setErr(''); }}>
            {L('卖出', 'Sell')}
          </button>
        </div>
        <Tabs<OrderType>
          value={type}
          onChange={setType}
          options={[
            { value: 'limit', label: L('限价', 'Limit') },
            {
              value: 'market',
              label: L('市价', 'Market'),
              title: live === null ? L('休市中，开市后才能下市价单', 'Market closed; available during trading hours') : L('按现价立即成交', 'Fill immediately at live price'),
            },
          ]}
        />
        <label className="paper-field">
          <span>{L('价格', 'Price')}</span>
          {type === 'market' ? (
            <span className="paper-market-price">{live !== null ? L(`现价 ${fmtPrice(live, p)}`, `Live ${fmtPrice(live, p)}`) : L('休市中不可用', 'Unavailable while closed')}</span>
          ) : (
            <>
              <button type="button" className="paper-step" onClick={() => setPrice((s) => Math.max(tick, (Number(s) || ref || 0) - tick).toFixed(p))}>
                −
              </button>
              <input className="inset" value={price} inputMode="decimal" onChange={(e) => setPrice(e.target.value)} />
              <button type="button" className="paper-step" onClick={() => setPrice((s) => ((Number(s) || ref || 0) + tick).toFixed(p))}>
                ＋
              </button>
            </>
          )}
        </label>
        <label className="paper-field">
          <span>{L('数量', 'Qty')}</span>
          <input
            className="inset"
            value={qty}
            inputMode="numeric"
            placeholder={side === 'buy' && lot > 1 ? L(`${lot} 的整数倍`, `Multiple of ${lot}`) : L('股', 'Shares')}
            onChange={(e) => setQty(e.target.value.replace(/[^\d]/g, ''))}
          />
          <span className="muted">{L('股', 'sh')}</span>
        </label>
        <div className="paper-quick">
          {[
            ['1/4', 0.25],
            ['1/3', 1 / 3],
            ['1/2', 0.5],
            [L('全部', 'Max'), 1],
          ].map(([label, f]) => (
            <button type="button" key={label as string} onClick={() => setFraction(f as number)} disabled={maxQty <= 0}>
              {label}
            </button>
          ))}
        </div>
        <div className="muted paper-hint">
          {side === 'buy' ? L(`最多可买 ${maxQty} 股`, `Max buy ${maxQty} sh`) : L(`可卖 ${canSell} 股`, `Sellable ${canSell} sh`)}
          {est !== null && L(` · 约 ${money(est)} 元`, ` · ~${money(est)} CNY`)}
          {item.market !== 'A' && est !== null && L(`（${CURRENCY[item.market]}计价已折算）`, ` (${CURRENCY[item.market]} converted)`)}
        </div>
        {err && <div className="paper-err">{err}</div>}
        <PixelButton className={`paper-submit ${side}`} variant={side === 'buy' ? 'red' : 'orange'} onClick={submit} disabled={!(nQty > 0)}>
          {side === 'buy' ? L('挂买单', 'Buy Order') : L('挂卖单', 'Sell Order')} · {itemName}
        </PixelButton>
        {live === null && (
          <div className="muted">
            {L(
              `${MARKET_NAMES[item.market]}现在休市：限价单会先挂着，开市后价格到了自动成交。`,
              `${MARKET_NAMES[item.market]} is closed: limit orders stay queued and fill automatically once open.`,
            )}
          </div>
        )}
      </div>
      )}

      {pos && (
        <div className="paper-pos">
          {L('持有', 'Held')} <b>{pos.shares}</b> {L('股', 'sh')} · {L('可卖', 'Avail')} <b>{canSell}</b> · {L('成本', 'Cost')} <b>{fmtPrice(pos.cost, p)}</b>
          <br />
          {L('浮动盈亏', 'Open P&L')} <b className={dirClass(posPnl)}>{fmtChange(posPnl === null ? null : posPnl * FX[item.market], 2)}</b> {L('元', 'CNY')}
          {posPnl !== null && pos.cost > 0 && (
            <b className={dirClass(posPnl)}>{L(`（${fmtPct(((posPrice! - pos.cost) / pos.cost) * 100)}）`, ` (${fmtPct(((posPrice! - pos.cost) / pos.cost) * 100)})`)}</b>
          )}
        </div>
      )}

      <div className="paper-orders">
        <div className="subbox-head">
          <span>
            {L('挂单', 'Open Orders')} <small>{L(`（${openOrders.length}）`, `(${openOrders.length})`)}</small>
          </span>
          {openOrders.length > 1 && (
            <button
              type="button"
              className="paper-link"
              onClick={() => {
                sfx.trash();
                onAccount((acc) => (acc ? openOrders.reduce((a, o) => cancelOrder(a, o.id), acc) : acc));
              }}
            >
              {L('全部撤单', 'Cancel All')}
            </button>
          )}
        </div>
        {openOrders.length === 0 ? (
          <div className="muted">{L('还没有挂单。', 'No open orders.')}</div>
        ) : (
          <ul>
            {[...openOrders]
              .sort((a, b) => Number(b.secid === item.secid) - Number(a.secid === item.secid) || b.createdAt - a.createdAt)
              .map((o) => (
                <OrderRow
                  key={o.id}
                  o={o}
                  quote={quotes[o.secid]}
                  onCancel={() => {
                    sfx.trash();
                    onAccount((acc) => (acc ? cancelOrder(acc, o.id) : acc));
                  }}
                />
              ))}
          </ul>
        )}
      </div>

      {showLedger && <Ledger account={account} quotes={quotes} onClose={() => setShowLedger(false)} />}
    </div>
  );
}

function OrderRow({ o, quote, onCancel }: { o: PaperOrder; quote?: Quote; onCancel?: () => void }) {
  const p = quote?.precision ?? 2;
  return (
    <li className="paper-order">
      <span className={`paper-tag ${o.side}`}>{o.side === 'buy' ? L('买', 'B') : L('卖', 'S')}</span>
      <span className="paper-order-name">{stockName(o.secid, o.name, quote)}</span>
      <span>
        {o.qty}
        {L('股', 'sh')}@{o.type === 'market' ? L('市价', 'MKT') : fmtPrice(o.price, p)}
      </span>
      {onCancel && (
        <button type="button" className="paper-cancel" title={L('撤单', 'Cancel order')} onClick={onCancel}>
          {L('撤', '×')}
        </button>
      )}
    </li>
  );
}

const STATUS: Record<PaperOrder['status'], string> = {
  get open() { return L('挂单中', 'Open'); },
  get filled() { return L('已成交', 'Filled'); },
  get cancelled() { return L('已撤单', 'Cancelled'); },
  get rejected() { return L('废单', 'Rejected'); },
};

function Ledger({ account, quotes, onClose }: { account: PaperAccount; quotes: Record<string, Quote>; onClose: () => void }) {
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
  const v = valuation(account, quotes);
  const positions = useMemo(() => Object.values(account.positions), [account.positions]);
  const fmtTime = (t?: number) => {
    if (!t) return '--';
    const d = new Date(t);
    const z = (n: number) => String(n).padStart(2, '0');
    return `${d.getMonth() + 1}/${d.getDate()} ${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())}`;
  };
  return createPortal(
    <div className="modal-mask" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal panel modal-wide" role="dialog" aria-label={L('模拟账本', 'Paper Ledger')}>
        <header className="panel-head">
          <h2 className="panel-title">
            <Icon name="scroll" /> {L('模拟账本', 'Paper Trading Ledger')}
          </h2>
          <PixelButton small variant="red" title={L('关闭', 'Close')} onClick={onClose}>
            <Icon name="x" size={10} />
          </PixelButton>
        </header>
        <div className="panel-body ledger">
          <div className="ledger-summary">
            <span>{L('初始资金', 'Initial')} <b>{money(account.initial)}</b></span>
            <span>{L('总资产', 'Equity')} <b>{money(v.total)}</b></span>
            <span>{L('现金', 'Cash')} <b>{money(account.cash)}</b></span>
            <span>
              {L('总盈亏', 'Total P&L')}{' '}
              <b className={dirClass(v.pnl)}>
                {fmtChange(v.pnl, 2)}
                {L(`（${fmtPct(v.pnlPct)}）`, ` (${fmtPct(v.pnlPct)})`)}
              </b>
            </span>
            <span>
              {L('已实现', 'Realized')} <b className={dirClass(account.realized)}>{fmtChange(account.realized, 2)}</b>
            </span>
          </div>
          <div className="ledger-title">{L('持仓', 'Positions')}</div>
          <div className="ledger-table inset">
            <table>
              <thead>
                <tr>
                  <th>{L('股票', 'Symbol')}</th>
                  <th>{L('持股', 'Shares')}</th>
                  <th>{L('成本', 'Avg Cost')}</th>
                  <th>{L('现价', 'Price')}</th>
                  <th>{L('市值(元)', 'Value (CNY)')}</th>
                  <th>{L('浮盈(元)', 'Open P&L')}</th>
                </tr>
              </thead>
              <tbody>
                {positions.length === 0 && (
                  <tr>
                    <td colSpan={6} className="muted">{L('空仓', 'No open positions')}</td>
                  </tr>
                )}
                {positions.map((pos) => {
                  const q = quotes[pos.secid];
                  const p = q?.precision ?? 2;
                  const price = q?.price ?? q?.preClose ?? pos.cost;
                  const pnl = (price - pos.cost) * pos.shares * FX[pos.market];
                  return (
                    <tr key={pos.secid}>
                      <td>
                        <i className={`mkt mkt-${pos.market}`}>{MARKET_NAMES[pos.market]}</i> {stockName(pos.secid, pos.name, q)}
                      </td>
                      <td>{pos.shares}</td>
                      <td>{fmtPrice(pos.cost, p)}</td>
                      <td>{fmtPrice(price, p)}</td>
                      <td>{money(price * pos.shares * FX[pos.market])}</td>
                      <td className={dirClass(pnl)}>{fmtChange(pnl, 2)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="ledger-title">{L('委托记录（最近 300 条）', 'Order History (latest 300)')}</div>
          <div className="ledger-table inset ledger-orders">
            <table>
              <thead>
                <tr>
                  <th>{L('时间', 'Time')}</th>
                  <th>{L('方向', 'Side')}</th>
                  <th>{L('股票', 'Symbol')}</th>
                  <th>{L('委托', 'Order')}</th>
                  <th>{L('数量', 'Qty')}</th>
                  <th>{L('成交价', 'Fill')}</th>
                  <th>{L('费用', 'Fee')}</th>
                  <th>{L('状态', 'Status')}</th>
                </tr>
              </thead>
              <tbody>
                {account.orders.length === 0 && (
                  <tr>
                    <td colSpan={8} className="muted">{L('还没有委托', 'No orders yet')}</td>
                  </tr>
                )}
                {account.orders.map((o) => (
                  <tr key={o.id}>
                    <td>{fmtTime(o.doneAt ?? o.createdAt)}</td>
                    <td>
                      <span className={`paper-tag ${o.side}`}>{o.side === 'buy' ? L('买', 'B') : L('卖', 'S')}</span>
                    </td>
                    <td>{stockName(o.secid, o.name, quotes[o.secid])}</td>
                    <td>{o.type === 'market' ? L('市价', 'MKT') : fmtPrice(o.price, quotes[o.secid]?.precision ?? 2)}</td>
                    <td>{o.qty}</td>
                    <td>{o.fillPrice != null ? fmtPrice(o.fillPrice, quotes[o.secid]?.precision ?? 2) : '--'}</td>
                    <td>{o.fee != null ? o.fee.toFixed(2) : '--'}</td>
                    <td className={`st-${o.status}`}>
                      {STATUS[o.status]}
                      {o.note ? L(`（${o.note}）`, ` (${o.note})`) : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>,
    document.querySelector('.app') ?? document.body,
  );
}
