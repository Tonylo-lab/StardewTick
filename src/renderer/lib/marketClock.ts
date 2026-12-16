import type { Market } from '../types';
import { holidayOn, isClosedHoliday } from './holidays';
import { L, monthDay } from './i18n';

/**
 * 交易时段（交易所当地时间，单位：分钟）。
 * 只按周一到周五 + 固定时段推算，不包含节假日——节假日会被误判为“开盘中”，
 * 所以界面上同时显示行情时间，用户能看出数据是否在更新。
 */
export const SESSIONS: Record<Market, Array<[number, number]>> = {
  CRYPTO: [[0, 1439]],
  A: [
    [9 * 60 + 30, 11 * 60 + 30],
    [13 * 60, 15 * 60],
  ],
  HK: [
    [9 * 60 + 30, 12 * 60],
    [13 * 60, 16 * 60],
  ],
  US: [[9 * 60 + 30, 16 * 60]],
};

export const ZONES: Record<Market, string> = {
  CRYPTO: 'UTC',
  A: 'Asia/Shanghai',
  HK: 'Asia/Hong_Kong',
  US: 'America/New_York',
};

export const MARKET_NAMES: Record<Market, string> = {
  get CRYPTO() { return L('加密', 'Crypto'); },
  get A() {
    return L('A股', 'CN');
  },
  get HK() {
    return L('港股', 'HK');
  },
  get US() {
    return L('美股', 'US');
  },
};

export type MarketState = 'open' | 'lunch' | 'pre' | 'closed' | 'weekend' | 'holiday';

export const STATE_LABELS: Record<MarketState, string> = {
  get open() {
    return L('开市中', 'Open');
  },
  get lunch() {
    return L('午间休市', 'Lunch');
  },
  get pre() {
    return L('未开市', 'Pre-open');
  },
  get closed() {
    return L('已收市', 'Closed');
  },
  get weekend() {
    return L('周末休市', 'Weekend');
  },
  get holiday() {
    return L('节假日休市', 'Holiday');
  },
};

const fmtCache = new Map<string, Intl.DateTimeFormat>();
function fmt(zone: string) {
  let f = fmtCache.get(zone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      hourCycle: 'h23',
      weekday: 'short',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    fmtCache.set(zone, f);
  }
  return f;
}

export interface LocalTime {
  weekday: number; // 0=周日
  minutes: number;
  hhmm: string;
  hhmmss: string;
  date: string;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function localTime(market: Market, now: number = Date.now()): LocalTime {
  const p = Object.fromEntries(fmt(ZONES[market]).formatToParts(new Date(now)).map((x) => [x.type, x.value]));
  const h = Number(p.hour);
  const m = Number(p.minute);
  return {
    weekday: WEEKDAYS.indexOf(p.weekday),
    minutes: h * 60 + m,
    hhmm: `${p.hour}:${p.minute}`,
    hhmmss: `${p.hour}:${p.minute}:${p.second}`,
    date: `${p.year}-${p.month}-${p.day}`,
  };
}

/** 某市场当地时间 -> UTC 毫秒（考虑夏令时） */
export function zonedToUtc(market: Market, date: string, hhmm: string) {
  const [y, mo, d] = date.split('-').map(Number);
  const [h, mi] = hhmm.split(':').map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const offsetAt = (ts: number) => {
    const p = Object.fromEntries(fmt(ZONES[market]).formatToParts(new Date(ts)).map((x) => [x.type, x.value]));
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - ts;
  };
  let ts = guess - offsetAt(guess);
  ts = guess - offsetAt(ts);
  return ts;
}

export function marketState(market: Market, now: number = Date.now()): MarketState {
  if (market === 'CRYPTO') return 'open';
  const lt = localTime(market, now);
  if (lt.weekday === 0 || lt.weekday === 6) return 'weekend';
  if (isClosedHoliday(market, lt.date)) return 'holiday';
  const s = SESSIONS[market];
  // 半日市（美股感恩节次日、平安夜等 13:00 收盘；港股除夕 12:00 收盘）
  const h = holidayOn(market, lt.date);
  if (h?.half && !h.estimated) {
    const close = market === 'US' ? 13 * 60 : 12 * 60;
    if (lt.minutes >= s[0][0] && lt.minutes < close) return 'open';
    return lt.minutes < s[0][0] ? 'pre' : 'closed';
  }
  for (const [a, b] of s) if (lt.minutes >= a && lt.minutes < b) return 'open';
  if (lt.minutes < s[0][0]) return 'pre';
  if (s.length > 1 && lt.minutes >= s[0][1] && lt.minutes < s[1][0]) return 'lunch';
  return 'closed';
}

export function isTrading(market: Market, now?: number) {
  return marketState(market, now) === 'open';
}

/**
 * 分时图横轴：把 HH:MM 映射到槽位序号。
 * A 股 09:30-11:30 + 13:01-15:00 共 241 个点；港股 331；美股 391。
 * 午休开始那一分钟（11:30 / 12:00）与下午开盘（13:00）合并为同一个槽位。
 */
export function slotCount(market: Market) {
  const s = SESSIONS[market];
  return s.reduce((n, [a, b]) => n + (b - a), 0) + 1;
}

export function slotOf(market: Market, hhmm: string): number | null {
  const [h, m] = hhmm.split(':').map(Number);
  const t = h * 60 + m;
  const s = SESSIONS[market];
  let offset = 0;
  for (let i = 0; i < s.length; i++) {
    const [a, b] = s[i];
    if (i === 0 && t >= a && t <= b) return t - a;
    if (i > 0 && t > a && t <= b) return offset + (t - a);
    if (i > 0 && t === a) return offset; // 13:00 与 11:30 合并
    offset += b - a;
  }
  return null;
}

export function slotLabel(market: Market, slot: number): string {
  const s = SESSIONS[market];
  let offset = 0;
  for (let i = 0; i < s.length; i++) {
    const [a, b] = s[i];
    const len = b - a;
    if (slot <= offset + len) {
      const t = a + (slot - offset);
      return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
    }
    offset += len;
  }
  const last = s[s.length - 1][1];
  return `${String(Math.floor(last / 60)).padStart(2, '0')}:${String(last % 60).padStart(2, '0')}`;
}

/** 分时图横轴刻度 */
export function axisTicks(market: Market): Array<{ slot: number; label: string }> {
  const s = SESSIONS[market];
  const ticks: Array<{ slot: number; label: string }> = [];
  let offset = 0;
  s.forEach(([a, b], i) => {
    const label = (t: number) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
    if (i === 0) ticks.push({ slot: 0, label: label(a) });
    const mid = a + Math.round((b - a) / 2 / 30) * 30;
    if (mid > a && mid < b) ticks.push({ slot: offset + (mid - a), label: label(mid) });
    const end = offset + (b - a);
    ticks.push({ slot: end, label: i < s.length - 1 ? `${label(b)}/${label(s[i + 1][0])}` : label(b) });
    offset = end;
  });
  return ticks;
}

const CITY: Record<Market, string> = {
  CRYPTO: 'UTC',
  get A() {
    return L('北京', 'Beijing');
  },
  get HK() {
    return L('香港', 'Hong Kong');
  },
  get US() {
    return L('纽约', 'New York');
  },
};

/**
 * 盘面右上角的“行情时间”。
 *
 * 数据源给的是“这只股票最后一笔成交/最后一次更新”的时间，每只股票本来就不一样
 * （成交不活跃的、延时行情的美股会更旧；A 股收盘后腾讯还会把时间戳刷到 16:1x）。
 * 直接显示会让人以为各个标的不同步，所以这里统一口径：
 * - 开市中：显示本机时间的“数据时间”，落后超过 1.5 分钟时注明延迟；
 * - 午休/收市/未开市：统一显示“X月X日 收盘”（按交易所当地日期），不再显示零碎的秒数；
 * - 鼠标悬停时给出原始时间戳（交易所当地时间 + 本机时间）。
 */
export function quoteClock(market: Market, time: number | null | undefined, now = Date.now()) {
  if (!time) return { text: '', title: '', lagging: false };
  const lt = localTime(market, time);
  const st = marketState(market, now);
  const d = new Date(time);
  const p2 = (n: number) => String(n).padStart(2, '0');
  const local = `${monthDay(d.getMonth() + 1, d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
  const title = L(
    `数据源时间戳：${CITY[market]}时间 ${lt.date} ${lt.hhmmss}（本机时间 ${local}）`,
    `Source timestamp: ${CITY[market]} ${lt.date} ${lt.hhmmss} (Local ${local})`,
  );
  const [, mm, dd] = lt.date.split('-').map(Number);
  const md = monthDay(mm, dd);
  if (st === 'open') {
    const lag = now - time;
    const lagging = lag > 90_000 && lag < 6 * 3600_000;
    const mins = Math.max(2, Math.round(lag / 60_000));
    const hms = `${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
    const text = L(
      `数据时间 ${hms}${lagging ? ` · 延迟约 ${mins} 分钟` : ''}`,
      `Data ${hms}${lagging ? ` · ~${mins}m delay` : ''}`,
    );
    // 开市中却拿到前一天的数据：数据源还没开始推送今天的行情
    if (market !== 'CRYPTO' && lt.date !== localTime(market, now).date) {
      return { text: L(`${md} 收盘 · 等待今日行情`, `${md} Close · awaiting live data`), title, lagging: true };
    }
    return { text, title, lagging };
  }
  if (st === 'lunch') return { text: L(`${md} 午间休市`, `${md} Lunch break`), title, lagging: false };
  return { text: L(`${md} 收盘`, `${md} Close`), title, lagging: false };
}

/** 根据交易所当地月份判断季节，用于“自动季节”主题 */
export function currentSeason(now = Date.now()): 'spring' | 'summer' | 'fall' | 'winter' {
  const month = Number(localTime('A', now).date.slice(5, 7));
  if (month >= 3 && month <= 5) return 'spring';
  if (month >= 6 && month <= 8) return 'summer';
  if (month >= 9 && month <= 11) return 'fall';
  return 'winter';
}
