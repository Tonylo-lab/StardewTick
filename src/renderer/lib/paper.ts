/**
 * 模拟交易（纸面交易）：只在本机记账，不连接任何券商。
 *
 * 规则尽量贴近真实，但做了简化：
 * - 账户以人民币记账，港股/美股按固定参考汇率折算；
 * - 委托在撤单前一直有效；只在该市场开市、并且拿到“今天”的有效价格时撮合；
 * - 限价买单：现价 ≤ 委托价时成交，成交价取现价（不会比委托价差）；限价卖单反之；
 * - 市价单：开市时按现价立即成交；
 * - A 股买入以 100 股为一手，当天买入的股份次日才能卖出（T+1）；
 * - 手续费：佣金万 3（最低 5 元）+ A 股卖出印花税 0.05%。
 */
import { L } from './i18n';
import { localTime, marketState } from './marketClock';
import type { Market, Quote, WatchItem } from '../types';

export const FX: Record<Market, number> = { A: 1, HK: 0.92, US: 7.2, CRYPTO: NaN }; // no equity-account FX for crypto pairs
export function fxNote() {
  return L('港股、美股按参考汇率折算：1 港元 ≈ 0.92 元，1 美元 ≈ 7.2 元', 'HK/US stocks convert at fixed reference rates: 1 HKD ≈ 0.92 CNY, 1 USD ≈ 7.2 CNY');
}
const COMMISSION = 0.0003;
const MIN_COMMISSION = 5;
const STAMP_A = 0.0005;

export type Side = 'buy' | 'sell';
export type OrderType = 'limit' | 'market';

export interface PaperOrder {
  id: string;
  secid: string;
  code: string;
  name: string;
  market: Market;
  side: Side;
  type: OrderType;
  /** 限价单的委托价；市价单为下单时的参考价 */
  price: number;
  qty: number;
  status: 'open' | 'filled' | 'cancelled' | 'rejected';
  createdAt: number;
  doneAt?: number;
  fillPrice?: number;
  /** 手续费（元） */
  fee?: number;
  /** 买单冻结的资金（元） */
  reserved?: number;
  /** 卖单的已实现盈亏（元，已扣手续费） */
  pnl?: number;
  note?: string;
}

export interface PaperPosition {
  secid: string;
  code: string;
  name: string;
  market: Market;
  shares: number;
  /** 持仓成本价（原币种，含手续费摊薄） */
  cost: number;
  /** T+1：今天买入的股数及日期（交易所当地日期） */
  todayQty: number;
  todayDate: string;
  /** 已实现盈亏（元） */
  realized: number;
}

export interface PaperAccount {
  initial: number;
  cash: number;
  positions: Record<string, PaperPosition>;
  orders: PaperOrder[];
  createdAt: number;
  /** 已实现盈亏累计（元），清仓后的股票也算在内 */
  realized: number;
}

export function newAccount(initial: number): PaperAccount {
  return { initial, cash: initial, positions: {}, orders: [], createdAt: Date.now(), realized: 0 };
}

/** 指数不能直接买卖 */
export function isIndexItem(item: Pick<WatchItem, 'secid' | 'name'>) {
  return (
    /^(100|124)\./.test(item.secid) ||
    /^1\.000\d{3}$/.test(item.secid) ||
    /^0\.399\d{3}$/.test(item.secid) ||
    item.secid === 'demo.IDX' ||
    /指数$|Index$/i.test(item.name)
  );
}

export function lotSize(market: Market) {
  return market === 'A' ? 100 : 1;
}

export function feeOf(market: Market, side: Side, amountCny: number) {
  if (amountCny <= 0) return 0;
  const commission = Math.max(MIN_COMMISSION, amountCny * COMMISSION);
  const stamp = market === 'A' && side === 'sell' ? amountCny * STAMP_A : 0;
  return round2(commission + stamp);
}

export function round2(v: number) {
  return Math.round(v * 100) / 100;
}

/** 可卖股数：扣掉今天买入（A 股 T+1）和已挂出的卖单 */
export function sellable(acc: PaperAccount, secid: string, now = Date.now()) {
  const pos = acc.positions[secid];
  if (!pos) return 0;
  const today = localTime(pos.market, now).date;
  const locked = pos.market === 'A' && pos.todayDate === today ? pos.todayQty : 0;
  const pending = acc.orders.filter((o) => o.status === 'open' && o.side === 'sell' && o.secid === secid).reduce((n, o) => n + o.qty, 0);
  return Math.max(0, pos.shares - locked - pending);
}

/** 买单冻结资金后的可用现金 */
export function freeCash(acc: PaperAccount) {
  const reserved = acc.orders.filter((o) => o.status === 'open' && o.side === 'buy').reduce((n, o) => n + (o.reserved ?? 0), 0);
  return round2(acc.cash - reserved);
}

/** 估算买入需要冻结的资金 */
export function buyReserve(market: Market, price: number, qty: number) {
  const amt = price * qty * FX[market];
  return round2(amt + feeOf(market, 'buy', amt));
}

/** 价格是否可以用来撮合：市场开市、价格有效、而且是今天的数据 */
export function tradablePrice(q: Quote | undefined, now = Date.now()): number | null {
  if (!q || q.price === null || !(q.price > 0)) return null;
  if (marketState(q.market, now) !== 'open') return null;
  if (q.time && localTime(q.market, q.time).date !== localTime(q.market, now).date) return null;
  return q.price;
}

export interface PlaceInput {
  item: WatchItem;
  side: Side;
  type: OrderType;
  price: number;
  qty: number;
}

/** 校验并挂单；返回新账户或错误信息 */
export function placeOrder(acc: PaperAccount, input: PlaceInput, id: string, now = Date.now()): PaperAccount | string {
  const { item, side, type, qty } = input;
  const price = input.price;
  if (item.market === 'CRYPTO') return L('加密货币仅支持看盘', 'Crypto pairs are view-only');
  if (isIndexItem(item)) return L('指数不能直接买卖，可以买对应的 ETF', 'Indexes cannot be traded directly—try a tracking ETF instead');
  if (!Number.isFinite(qty) || qty <= 0 || Math.floor(qty) !== qty) return L('数量要是正整数', 'Quantity must be a positive integer');
  if (!Number.isFinite(price) || price <= 0) return L('价格无效', 'Invalid price');
  const lot = lotSize(item.market);
  if (side === 'buy' && qty % lot !== 0) return L(`A 股买入要按整手（${lot} 股的整数倍）`, `CN buys must be multiples of ${lot} shares`);
  if (side === 'sell') {
    const can = sellable(acc, item.secid, now);
    if (qty > can) {
      return can > 0
        ? L(`最多可卖 ${can} 股`, `Max sellable: ${can} shares`)
        : item.market === 'A' && acc.positions[item.secid]
          ? L('今天买入的 A 股要明天才能卖（T+1）', 'CN shares bought today settle tomorrow (T+1)')
          : L('没有可卖的持仓', 'No sellable shares');
    }
  }
  let reserved: number | undefined;
  if (side === 'buy') {
    // 市价单多冻结 2%，防止成交价比参考价高
    reserved = buyReserve(item.market, type === 'market' ? price * 1.02 : price, qty);
    if (reserved > freeCash(acc)) return L(`可用资金不足（需要约 ${reserved.toFixed(2)} 元）`, `Insufficient cash (need ~${reserved.toFixed(2)} CNY)`);
  }
  const order: PaperOrder = {
    id,
    secid: item.secid,
    code: item.code,
    name: item.name,
    market: item.market,
    side,
    type,
    price,
    qty,
    status: 'open',
    createdAt: now,
    reserved,
  };
  return { ...acc, orders: [order, ...acc.orders].slice(0, 300) };
}

export function cancelOrder(acc: PaperAccount, id: string, now = Date.now()): PaperAccount {
  return {
    ...acc,
    orders: acc.orders.map((o) => (o.id === id && o.status === 'open' ? { ...o, status: 'cancelled', doneAt: now, reserved: 0 } : o)),
  };
}

function fill(acc: PaperAccount, o: PaperOrder, fillPrice: number, now: number): PaperAccount {
  const fx = FX[o.market];
  const amt = fillPrice * o.qty * fx;
  const fee = feeOf(o.market, o.side, amt);
  const positions = { ...acc.positions };
  const cur = positions[o.secid];
  let cash = acc.cash;
  let realized = acc.realized;
  let orderPnl: number | undefined;
  const today = localTime(o.market, now).date;
  if (o.side === 'buy') {
    if (amt + fee > cash + 1e-6) {
      return { ...acc, orders: acc.orders.map((x) => (x.id === o.id ? { ...x, status: 'rejected', doneAt: now, reserved: 0, note: L('资金不足', 'Insufficient cash') } : x)) };
    }
    cash -= amt + fee;
    const shares = (cur?.shares ?? 0) + o.qty;
    // 成本含手续费，按原币种记
    const costTotal = (cur ? cur.cost * cur.shares : 0) + fillPrice * o.qty + fee / fx;
    positions[o.secid] = {
      secid: o.secid,
      code: o.code,
      name: o.name,
      market: o.market,
      shares,
      cost: costTotal / shares,
      todayQty: (cur && cur.todayDate === today ? cur.todayQty : 0) + o.qty,
      todayDate: today,
      realized: cur?.realized ?? 0,
    };
  } else {
    if (!cur || cur.shares < o.qty) {
      return { ...acc, orders: acc.orders.map((x) => (x.id === o.id ? { ...x, status: 'rejected', doneAt: now, note: L('持仓不足', 'Insufficient shares') } : x)) };
    }
    cash += amt - fee;
    const pnl = (fillPrice - cur.cost) * o.qty * fx - fee;
    realized += pnl;
    orderPnl = round2(pnl);
    const left = cur.shares - o.qty;
    if (left <= 0) delete positions[o.secid];
    else positions[o.secid] = { ...cur, shares: left, todayQty: Math.min(cur.todayQty, left), realized: cur.realized + pnl };
  }
  return {
    ...acc,
    cash: round2(cash),
    realized: round2(realized),
    positions,
    orders: acc.orders.map((x) => (x.id === o.id ? { ...x, status: 'filled', doneAt: now, fillPrice, fee, reserved: 0, pnl: orderPnl } : x)),
  };
}

/**
 * 用最新行情撮合所有挂单。返回新账户（没有变化时返回原对象）和成交列表。
 */
export function matchOrders(acc: PaperAccount, quotes: Record<string, Quote>, now = Date.now()) {
  let next = acc;
  const filled: PaperOrder[] = [];
  // 先进先出
  const open = acc.orders.filter((o) => o.status === 'open').sort((a, b) => a.createdAt - b.createdAt);
  for (const o of open) {
    const price = tradablePrice(quotes[o.secid], now);
    if (price === null) continue;
    let fillPrice: number | null = null;
    if (o.type === 'market') fillPrice = price;
    else if (o.side === 'buy' && price <= o.price) fillPrice = price;
    else if (o.side === 'sell' && price >= o.price) fillPrice = price;
    if (fillPrice === null) continue;
    next = fill(next, o, fillPrice, now);
    const done = next.orders.find((x) => x.id === o.id);
    if (done) filled.push(done);
  }
  return { account: next, filled };
}

/** 账户估值：持仓按最新价（没有就用成本价）折算 */
export function valuation(acc: PaperAccount, quotes: Record<string, Quote>) {
  let market = 0;
  let today = 0;
  for (const p of Object.values(acc.positions)) {
    const q = quotes[p.secid];
    const price = q?.price ?? q?.preClose ?? p.cost;
    market += price * p.shares * FX[p.market];
    if (q?.change != null && q.price != null) today += q.change * (p.shares - (p.todayDate === localTime(p.market).date ? p.todayQty : 0)) * FX[p.market];
  }
  const total = acc.cash + market;
  return { market: round2(market), total: round2(total), pnl: round2(total - acc.initial), pnlPct: acc.initial > 0 ? ((total - acc.initial) / acc.initial) * 100 : 0, today: round2(today) };
}
