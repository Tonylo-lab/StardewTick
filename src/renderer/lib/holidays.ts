/**
 * 交易所休市日。
 *
 * - 美股（NYSE/Nasdaq）：休市规则是固定的（某月第几个星期几、复活节前的周五、周末顺延），
 *   可以按规则算出来，视为“确定”。
 * - A 股、港股：农历节日的具体安排每年由国务院/港府公布，这里只把公历固定日期
 *   （元旦、劳动节、国庆、港股的七一和圣诞）当作“确定”；农历节日按惯例推算，标“预计”。
 *
 * “确定”的休市日会参与开市状态判断（界面显示“节假日休市”）；“预计”的只在日历里展示。
 */
import type { Market } from '../types';
import { L, getLang } from './i18n';

export interface Holiday {
  date: string; // 交易所当地日期 YYYY-MM-DD
  market: Market;
  name: string;
  /** 只休半天（提前收盘） */
  half?: boolean;
  estimated?: boolean;
}

const pad = (n: number) => String(n).padStart(2, '0');
export const ymd = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

/** 某天是星期几（0=周日） */
export function weekday(date: string) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function addDays(date: string, n: number) {
  const [y, m, d] = date.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d) + n * 86400000);
  return ymd(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}

/** 某月第 n 个星期 w（n=-1 表示最后一个） */
export function nthWeekday(y: number, m: number, w: number, n: number) {
  if (n > 0) {
    const first = weekday(ymd(y, m, 1));
    return ymd(y, m, 1 + ((w - first + 7) % 7) + (n - 1) * 7);
  }
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const last = weekday(ymd(y, m, days));
  return ymd(y, m, days - ((last - w + 7) % 7));
}

/** 复活节（公历，Anonymous Gregorian 算法） */
export function easter(y: number) {
  const a = y % 19;
  const b = Math.floor(y / 100);
  const c = y % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return ymd(y, month, day);
}

/** 美股：周六的节日提前到周五，周日的顺延到周一（元旦落在周六时不补） */
function observed(date: string, isNewYear = false) {
  const w = weekday(date);
  if (w === 6) return isNewYear ? null : addDays(date, -1);
  if (w === 0) return addDays(date, 1);
  return date;
}

function usHolidays(y: number): Holiday[] {
  const out: Holiday[] = [];
  const add = (date: string | null, name: string, half = false) => date && out.push({ date, market: 'US', name, half });
  add(observed(ymd(y, 1, 1), true), L('元旦', "New Year's Day"));
  add(nthWeekday(y, 1, 1, 3), L('马丁·路德·金纪念日', 'MLK Jr. Day'));
  add(nthWeekday(y, 2, 1, 3), L('总统日', "Presidents' Day"));
  add(addDays(easter(y), -2), L('耶稣受难日', 'Good Friday'));
  add(nthWeekday(y, 5, 1, -1), L('阵亡将士纪念日', 'Memorial Day'));
  add(observed(ymd(y, 6, 19)), L('六月节', 'Juneteenth'));
  add(observed(ymd(y, 7, 4)), L('独立日', 'Independence Day'));
  add(nthWeekday(y, 9, 1, 1), L('劳动节', 'Labor Day'));
  const thanks = nthWeekday(y, 11, 4, 4);
  add(thanks, L('感恩节', 'Thanksgiving'));
  add(addDays(thanks, 1), L('感恩节次日（13:00 提前收盘）', 'Day after Thanksgiving (13:00 early close)'), true);
  add(observed(ymd(y, 12, 25)), L('圣诞节', 'Christmas Day'));
  const eve = ymd(y, 12, 24);
  if (weekday(eve) >= 1 && weekday(eve) <= 4) add(eve, L('平安夜（13:00 提前收盘）', 'Christmas Eve (13:00 early close)'), true);
  const j3 = ymd(y, 7, 3);
  if (weekday(j3) >= 1 && weekday(j3) <= 4) add(j3, L('独立日前夕（13:00 提前收盘）', 'Day before July 4th (13:00 early close)'), true);
  // 下一年元旦落在周六时，今年 12/31 不休市（NYSE 规则），这里无需处理
  return out;
}

/** A 股、港股：公历固定节日（确定）+ 农历节日（预计，按惯例推算，以官方公告为准） */
const LUNAR: Record<number, { springEve: string; spring: string; qingming: string; dragon: string; midAutumn: string; buddha: string; chungYeung: string }> = {
  2026: { springEve: '2026-02-16', spring: '2026-02-17', qingming: '2026-04-05', dragon: '2026-06-19', midAutumn: '2026-09-25', buddha: '2026-05-24', chungYeung: '2026-10-18' },
  2027: { springEve: '2027-02-05', spring: '2027-02-06', qingming: '2027-04-05', dragon: '2027-06-09', midAutumn: '2027-09-15', buddha: '2027-05-13', chungYeung: '2027-10-08' },
  2028: { springEve: '2028-01-25', spring: '2028-01-26', qingming: '2028-04-04', dragon: '2028-05-28', midAutumn: '2028-10-03', buddha: '2028-05-02', chungYeung: '2028-10-26' },
};

function weekdaysBetween(from: string, to: string) {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) if (weekday(d) !== 0 && weekday(d) !== 6) out.push(d);
  return out;
}

function aHolidays(y: number): Holiday[] {
  const out: Holiday[] = [];
  const add = (dates: string[], name: string, estimated: boolean) =>
    dates.forEach((date) => weekday(date) !== 0 && weekday(date) !== 6 && out.push({ date, market: 'A', name, estimated }));
  add([ymd(y, 1, 1)], L('元旦', "New Year's Day"), false);
  add(weekdaysBetween(ymd(y, 5, 1), ymd(y, 5, 5)), L('劳动节', 'Labor Day'), true);
  add([ymd(y, 5, 1)], L('劳动节', 'Labor Day'), false);
  add(weekdaysBetween(ymd(y, 10, 1), ymd(y, 10, 7)), L('国庆节', 'National Day'), false);
  const l = LUNAR[y];
  if (l) {
    add(weekdaysBetween(l.springEve, addDays(l.spring, 6)), L('春节', 'Spring Festival'), true);
    add([l.qingming], L('清明节', 'Qingming Festival'), true);
    add([l.dragon], L('端午节', 'Dragon Boat Festival'), true);
    add([l.midAutumn], L('中秋节', 'Mid-Autumn Festival'), true);
  }
  // 去重（劳动节当天可能重复）：确定的优先
  const map = new Map<string, Holiday>();
  for (const h of out) if (!map.has(h.date) || !h.estimated) map.set(h.date, h);
  return [...map.values()];
}

function hkHolidays(y: number): Holiday[] {
  const out: Holiday[] = [];
  const add = (date: string, name: string, estimated: boolean, half = false) => {
    let d = date;
    // 港股：落在周日的公众假期顺延到周一；周六则不补
    if (weekday(d) === 0) d = addDays(d, 1);
    if (weekday(d) === 6) return;
    out.push({ date: d, market: 'HK', name, estimated, half });
  };
  add(ymd(y, 1, 1), L('元旦', "New Year's Day"), false);
  add(ymd(y, 7, 1), L('香港特区成立纪念日', 'HKSAR Establishment Day'), false);
  add(ymd(y, 10, 1), L('国庆节', 'National Day'), false);
  add(ymd(y, 12, 25), L('圣诞节', 'Christmas Day'), false);
  // 圣诞节后第一个周日以外的日子；圣诞节本身落在周日时，顺延后的周一已占用，再往后一天
  add(weekday(ymd(y, 12, 25)) === 0 ? ymd(y, 12, 27) : ymd(y, 12, 26), L('圣诞节翌日', 'Boxing Day'), false);
  add(addDays(easter(y), -2), L('耶稣受难节', 'Good Friday'), false);
  add(addDays(easter(y), -1), L('耶稣受难节翌日', 'Day after Good Friday'), false);
  add(addDays(easter(y), 1), L('复活节星期一', 'Easter Monday'), false);
  const l = LUNAR[y];
  if (l) {
    add(l.springEve, L('农历除夕（半日市）', 'Lunar New Year Eve (Half-day)'), true, true);
    // 年初一至初三；其中有一天是周日的话，初四补假
    const lny = [0, 1, 2].map((i) => addDays(l.spring, i));
    if (lny.some((d) => weekday(d) === 0)) lny.push(addDays(l.spring, 3));
    for (const d of lny) if (weekday(d) !== 0) add(d, L('农历新年', 'Lunar New Year'), true);
    add(l.qingming, L('清明节', 'Ching Ming Festival'), true);
    add(l.buddha, L('佛诞', "Buddha's Birthday"), true);
    add(l.dragon, L('端午节', 'Tuen Ng Festival'), true);
    add(addDays(l.midAutumn, 1), L('中秋节翌日', 'Day after Mid-Autumn'), true);
    add(l.chungYeung, L('重阳节', 'Chung Yeung Festival'), true);
  }
  const map = new Map<string, Holiday>();
  for (const h of out) if (!map.has(h.date) || !h.estimated) map.set(h.date, h);
  return [...map.values()];
}

const cache = new Map<string, Holiday[]>();
export function holidaysOf(y: number): Holiday[] {
  const key = `${getLang()}:${y}`;
  let v = cache.get(key);
  if (!v) {
    v = [...usHolidays(y), ...aHolidays(y), ...hkHolidays(y)];
    cache.set(key, v);
  }
  return v;
}

/** 确定的全天休市日（用于开市状态判断） */
export function isClosedHoliday(market: Market, date: string) {
  const y = Number(date.slice(0, 4));
  return holidaysOf(y).some((h) => h.market === market && h.date === date && !h.half && !h.estimated);
}

export function holidayOn(market: Market, date: string) {
  const y = Number(date.slice(0, 4));
  return holidaysOf(y).find((h) => h.market === market && h.date === date) ?? null;
}
