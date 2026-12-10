/**
 * 离线演示数据：一组虚构的小镇公司，价格用固定种子的随机游走生成。
 * 演示模式与真实行情完全隔离（独立的自选列表），避免把假数据误认为真实价格。
 */
import type { Bar, Kline, KPeriod, Market, Quote, SearchResult, Trends, TrendPoint } from '../types';
import { L } from './i18n';
import { localTime, marketState, slotCount, slotLabel } from './marketClock';

interface DemoSymbol {
  secid: string;
  code: string;
  name: string;
  nameEn: string;
  market: Market;
  base: number;
  vol: number; // 日波动率
  precision: number;
}

export const DEMO_SYMBOLS: DemoSymbol[] = [
  { secid: 'demo.IDX', code: 'TOWN', name: '小镇综合指数', nameEn: 'Town Index', market: 'A', base: 3200, vol: 0.011, precision: 2 },
  { secid: 'demo.FARM', code: 'FARM', name: '鹈鹕农产', nameEn: 'Pelican Farms', market: 'A', base: 18.6, vol: 0.022, precision: 2 },
  { secid: 'demo.MINE', code: 'MINE', name: '矿洞开采', nameEn: 'Deep Mine Co.', market: 'A', base: 42.3, vol: 0.03, precision: 2 },
  { secid: 'demo.RAIL', code: 'RAIL', name: '山谷铁路', nameEn: 'Valley Rail', market: 'A', base: 9.12, vol: 0.015, precision: 2 },
  { secid: 'demo.FISH', code: 'FISH', name: '海滨渔业', nameEn: 'Harbor Fisheries', market: 'HK', base: 7.85, vol: 0.025, precision: 3 },
  { secid: 'demo.BREW', code: 'BREW', name: '酒窖酿造', nameEn: 'Cellar Brewing', market: 'US', base: 126.2, vol: 0.02, precision: 2 },
];

export const DEMO_WATCHLIST = DEMO_SYMBOLS.map(({ secid, code, name, market }) => ({ secid, code, name, market }));

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 近似正态分布 */
function gauss(r: () => number) {
  return (r() + r() + r() + r() - 2) * 1.2247;
}

function round(v: number, p: number) {
  const k = 10 ** p;
  return Math.round(v * k) / k;
}

function sym(secid: string): DemoSymbol {
  const s = DEMO_SYMBOLS.find((x) => x.secid === secid);
  if (!s) throw new Error(L(`演示模式里没有 ${secid}`, `Symbol ${secid} not found in demo mode`));
  return s;
}

/** 生成过去 n 个工作日（不含今天）的日期 */
function pastWeekdays(today: string, n: number): string[] {
  const out: string[] = [];
  const d = new Date(`${today}T12:00:00Z`);
  while (out.length < n) {
    d.setUTCDate(d.getUTCDate() - 1);
    const wd = d.getUTCDay();
    if (wd !== 0 && wd !== 6) out.unshift(d.toISOString().slice(0, 10));
  }
  return out;
}

function historyDaily(s: DemoSymbol, today: string, n = 400): Bar[] {
  const r = rng(hash(`${s.secid}:history:${today}`));
  const dates = pastWeekdays(today, n);
  let price = s.base * (0.7 + r() * 0.3);
  // 加一点趋势，让图形更像真实走势
  const drift = (s.base / price) ** (1 / n) - 1;
  return dates.map((date) => {
    const open = price * (1 + gauss(r) * s.vol * 0.3);
    const close = open * (1 + drift + gauss(r) * s.vol);
    const high = Math.max(open, close) * (1 + Math.abs(gauss(r)) * s.vol * 0.5);
    const low = Math.min(open, close) * (1 - Math.abs(gauss(r)) * s.vol * 0.5);
    price = close;
    return {
      date,
      open: round(open, s.precision),
      close: round(close, s.precision),
      high: round(high, s.precision),
      low: round(low, s.precision),
      volume: Math.round((3e6 + r() * 8e6) * (s.market === 'A' ? 1 : 0.4)),
    };
  });
}

function todayPath(s: DemoSymbol, today: string, preClose: number): TrendPoint[] {
  const r = rng(hash(`${s.secid}:intraday:${today}`));
  const total = slotCount(s.market);
  const state = marketState(s.market);
  const now = localTime(s.market);
  let upto = total;
  if (state === 'pre' || state === 'weekend' || state === 'holiday') upto = 0;
  else if (state === 'open' || state === 'lunch') {
    upto = 0;
    for (let i = 0; i < total; i++) {
      const [h, m] = slotLabel(s.market, i).split(':').map(Number);
      if (h * 60 + m <= now.minutes) upto = i + 1;
    }
  }
  const pts: TrendPoint[] = [];
  let price = preClose * (1 + gauss(r) * s.vol * 0.3);
  let cumAmt = 0;
  let cumVol = 0;
  const minuteVol = s.vol / Math.sqrt(total);
  for (let i = 0; i < total; i++) {
    price *= 1 + gauss(r) * minuteVol;
    const v = Math.round((2000 + r() * 30000) * (i < 30 || i > total - 30 ? 2 : 1)) * 100;
    if (i >= upto) break;
    cumAmt += price * v;
    cumVol += v;
    pts.push({ t: slotLabel(s.market, i), price: round(price, s.precision), avg: cumAmt / cumVol, volume: v });
  }
  return pts;
}

function build(secid: string) {
  const s = sym(secid);
  const today = localTime(s.market).date;
  const daily = historyDaily(s, today);
  const preClose = daily[daily.length - 1].close ?? s.base;
  const points = todayPath(s, today, preClose);
  return { s, today, daily, preClose, points };
}

export const demoApi = {
  async search(keyword: string): Promise<SearchResult[]> {
    const k = keyword.trim().toUpperCase();
    return DEMO_SYMBOLS.filter(
      (s) => !k || s.code.includes(k) || s.name.includes(keyword.trim()) || s.nameEn.toUpperCase().includes(k),
    ).map(({ secid, code, name, nameEn, market }) => ({ secid, code, name: L(name, nameEn), market, typeName: L('演示', 'Demo') }));
  },

  async quotes(secids: string[]): Promise<Quote[]> {
    return secids
      .filter((id) => DEMO_SYMBOLS.some((s) => s.secid === id))
      .map((id) => {
        const { s, points, preClose } = build(id);
        const prices = points.map((p) => p.price ?? preClose);
        const last = prices.length ? prices[prices.length - 1] : preClose;
        // 盘中加一点点抖动，让演示有“跳动”的感觉
        const live = marketState(s.market) === 'open' ? round(last * (1 + (Math.random() - 0.5) * 0.0006), s.precision) : last;
        const vol = points.reduce((a, p) => a + (p.volume ?? 0), 0);
        return {
          secid: s.secid,
          code: s.code,
          name: s.name,
          nameEn: s.nameEn,
          market: s.market,
          precision: s.precision,
          price: points.length ? live : preClose,
          change: points.length ? round(live - preClose, s.precision) : 0,
          pct: points.length ? round(((live - preClose) / preClose) * 100, 2) : 0,
          volume: vol,
          amount: points.reduce((a, p) => a + (p.volume ?? 0) * (p.price ?? 0), 0),
          high: prices.length ? Math.max(...prices) : null,
          low: prices.length ? Math.min(...prices) : null,
          open: prices.length ? prices[0] : null,
          preClose,
          time: Date.now(),
        };
      });
  },

  async trends(secid: string): Promise<Trends> {
    const { s, today, preClose, points } = build(secid);
    return { secid, market: s.market, date: today, preClose, precision: s.precision, points };
  },

  async kline(secid: string, period: KPeriod): Promise<Kline> {
    const { s, today, daily, points } = build(secid);
    const bars = [...daily];
    if (points.length) {
      const ps = points.map((p) => p.price as number);
      bars.push({
        date: today,
        open: ps[0],
        close: ps[ps.length - 1],
        high: Math.max(...ps),
        low: Math.min(...ps),
        volume: points.reduce((a, p) => a + (p.volume ?? 0), 0),
      });
    }
    return { secid, market: s.market, precision: s.precision, bars: aggregate(bars, period) };
  },
};

/** 日线聚合成周线 / 月线 */
export function aggregate(bars: Bar[], period: KPeriod): Bar[] {
  if (period === 'day') return bars;
  const keyOf = (date: string) => {
    if (period === 'month') return date.slice(0, 7);
    const d = new Date(`${date}T12:00:00Z`);
    const wd = (d.getUTCDay() + 6) % 7; // 周一为 0
    d.setUTCDate(d.getUTCDate() - wd);
    return d.toISOString().slice(0, 10);
  };
  const out: Bar[] = [];
  let curKey = '';
  for (const b of bars) {
    const k = keyOf(b.date);
    const last = out[out.length - 1];
    if (k !== curKey || !last) {
      out.push({ ...b });
      curKey = k;
    } else {
      last.date = b.date;
      last.close = b.close;
      last.high = Math.max(last.high ?? -Infinity, b.high ?? -Infinity);
      last.low = Math.min(last.low ?? Infinity, b.low ?? Infinity);
      last.volume = (last.volume ?? 0) + (b.volume ?? 0);
    }
  }
  return out;
}
