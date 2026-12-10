/**
 * 出货箱：每个市场收市后生成一张“今日出货单”——自选股是田里的作物，
 * 涨跌决定品质；模拟盘当天的成交和盈亏算作出货收入。
 */
import { FX, isIndexItem, type PaperAccount } from './paper';
import { L } from './i18n';
import { localTime } from './marketClock';
import type { Market, Quote, WatchItem } from '../types';

export type CropGrade = 'gold' | 'good' | 'flat' | 'wilted' | 'crow';

export interface ShipItem {
  secid: string;
  name: string;
  pct: number | null;
  price: number | null;
  precision: number;
  grade: CropGrade;
}

export interface ShipReport {
  id: string;
  /** 交易所当地日期 */
  date: string;
  market: Market;
  createdAt: number;
  items: ShipItem[];
  /** 模拟盘：当天该市场的成交 */
  trades: number;
  buyAmount: number;
  sellAmount: number;
  fees: number;
  realized: number;
  /** 当天该市场持仓的浮动盈亏（元） */
  floating: number;
  /** 生成时的模拟账户总资产（元），没有账户为 null */
  total: number | null;
}

export function gradeOf(pct: number | null): CropGrade {
  if (pct === null) return 'flat';
  if (pct >= 3) return 'gold';
  if (pct > 0.2) return 'good';
  if (pct > -0.2) return 'flat';
  if (pct > -3) return 'wilted';
  return 'crow';
}

export const GRADE_LABEL: Record<CropGrade, string> = {
  get gold() {
    return L('金星品质', 'Gold Star');
  },
  get good() {
    return L('长势不错', 'Thriving');
  },
  get flat() {
    return L('普普通通', 'Steady');
  },
  get wilted() {
    return L('有点蔫了', 'Wilted');
  },
  get crow() {
    return L('被乌鸦叼走', 'Crow Attack');
  },
};

export function buildReport(
  market: Market,
  date: string,
  watch: WatchItem[],
  quotes: Record<string, Quote>,
  paper: PaperAccount | null,
  total: number | null,
): ShipReport {
  const items: ShipItem[] = watch
    .filter((w) => w.market === market && !isIndexItem(w))
    .map((w) => {
      const q = quotes[w.secid];
      return {
        secid: w.secid,
        name: q?.name || w.name,
        pct: q?.pct ?? null,
        price: q?.price ?? q?.preClose ?? null,
        precision: q?.precision ?? 2,
        grade: gradeOf(q?.pct ?? null),
      };
    })
    .sort((a, b) => (b.pct ?? -999) - (a.pct ?? -999));

  let trades = 0;
  let buyAmount = 0;
  let sellAmount = 0;
  let fees = 0;
  let realized = 0;
  let floating = 0;
  if (paper) {
    for (const o of paper.orders) {
      if (o.status !== 'filled' || o.market !== market || !o.doneAt || localTime(market, o.doneAt).date !== date) continue;
      const amt = (o.fillPrice ?? 0) * o.qty * FX[market];
      trades += 1;
      fees += o.fee ?? 0;
      if (o.side === 'buy') buyAmount += amt;
      else {
        sellAmount += amt;
        realized += o.pnl ?? 0;
      }
    }
    for (const p of Object.values(paper.positions)) {
      if (p.market !== market) continue;
      const q = quotes[p.secid];
      if (q?.change == null) continue;
      const held = p.todayDate === date ? p.shares - p.todayQty : p.shares;
      floating += q.change * held * FX[market];
    }
  }
  const r2 = (v: number) => Math.round(v * 100) / 100;
  return {
    id: `${market}-${date}`,
    date,
    market,
    createdAt: Date.now(),
    items,
    trades,
    buyAmount: r2(buyAmount),
    sellAmount: r2(sellAmount),
    fees: r2(fees),
    realized: r2(realized),
    floating: r2(floating),
    total,
  };
}
