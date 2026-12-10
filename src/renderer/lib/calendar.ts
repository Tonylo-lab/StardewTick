/**
 * 小镇日历：把影响行情的重要日子排进日历，像游戏里的日历一样提前知道“哪天过节、哪天收成”。
 *
 * 数据来源与可信度：
 * - 美联储议息（FOMC）：美联储官网公布的会议日程（每次会议在上一次会议时确认）；
 * - 美股休市：按 NYSE 规则计算；A 股/港股休市：公历节日确定，农历节日为“预计”；
 * - 非农、CPI、中国统计局数据、LPR 等：按惯例推算（标“预计”），以官方发布日程为准；
 * - 个股财报：联网获取（A 股预约披露日 / 美股财报日），拿不到的按往年节奏推算；
 * - 另外可以自己往日历上记事。
 *
 * 所有日期、时间都换算成北京时间展示。
 */
import { addDays, holidaysOf, nthWeekday, weekday, ymd } from './holidays';
import { L, getLang, monthName } from './i18n';
import { localTime, zonedToUtc } from './marketClock';
import type { Market } from '../types';

export type CalKind = 'fomc' | 'usdata' | 'cnmeeting' | 'cndata' | 'earnings' | 'holiday' | 'expiry' | 'season' | 'festival' | 'note';

export interface CalEvent {
  id: string;
  /** 北京时间日期 YYYY-MM-DD */
  date: string;
  /** 北京时间 HH:MM（全天事件不填） */
  time?: string;
  kind: CalKind;
  title: string;
  desc?: string;
  /** 小镇风味的一句话 */
  flavor?: string;
  estimated?: boolean;
  half?: boolean;
  market?: Market;
  secid?: string;
  /** 重要：会在公告栏提前提醒 */
  important?: boolean;
}

export const KIND_META: Record<CalKind, { readonly label: string; color: string }> = {
  fomc: { get label() { return L('美联储议息', 'FOMC'); }, color: '#2f8a3a' },
  usdata: { get label() { return L('美国数据', 'US Data'); }, color: '#2f63b5' },
  cnmeeting: { get label() { return L('中国重要会议', 'CN Policy'); }, color: '#d1372b' },
  cndata: { get label() { return L('中国数据', 'CN Data'); }, color: '#c2621f' },
  earnings: { get label() { return L('财报', 'Earnings'); }, color: '#b08a1a' },
  holiday: { get label() { return L('休市', 'Holiday'); }, color: '#8a5a32' },
  expiry: { get label() { return L('交割日', 'Expiry'); }, color: '#7a4aa0' },
  season: { get label() { return L('换季', 'Season'); }, color: '#5aa83a' },
  festival: { get label() { return L('小镇节日', 'Festival'); }, color: '#c4552f' },
  note: { get label() { return L('我的记事', 'My Notes'); }, color: '#4a4a4a' },
};

/** 美东时间 -> 北京日期与时间 */
function fromUS(date: string, hhmm: string) {
  const ts = zonedToUtc('US', date, hhmm);
  const lt = localTime('A', ts);
  return { date: lt.date, time: lt.hhmm };
}

const isWeekend = (d: string) => weekday(d) === 0 || weekday(d) === 6;
function nextWorkday(d: string, market: Market = 'A') {
  let x = d;
  const y = Number(d.slice(0, 4));
  const hol = new Set(holidaysOf(y).filter((h) => h.market === market && !h.half).map((h) => h.date));
  while (isWeekend(x) || hol.has(x)) x = addDays(x, 1);
  return x;
}

// ---------- 美联储议息（官网日程；2027 年为暂定） ----------
// [月, 第一天, 第二天(决议日), 是否有经济预测/点阵图]
const FOMC: Record<number, Array<[number, number, number, boolean]>> = {
  2026: [
    [1, 27, 28, false],
    [3, 17, 18, true],
    [4, 28, 29, false],
    [6, 16, 17, true],
    [7, 28, 29, false],
    [9, 15, 16, true],
    [10, 27, 28, false],
    [12, 8, 9, true],
  ],
  2027: [
    [1, 26, 27, false],
    [3, 16, 17, true],
    [4, 27, 28, false],
    [6, 8, 9, true],
    [7, 27, 28, false],
    [9, 14, 15, true],
    [10, 26, 27, false],
    [11, 16, 17, true],
  ],
};

function fomcEvents(y: number): CalEvent[] {
  const out: CalEvent[] = [];
  for (const [m, , d2, sep] of FOMC[y] ?? []) {
    const day = ymd(y, m, d2);
    const dec = fromUS(day, '14:00');
    out.push({
      id: `fomc-${day}`,
      ...dec,
      kind: 'fomc',
      title: L(`美联储利率决议${sep ? ' + 点阵图' : ''}`, `FOMC Rate Decision${sep ? ' + Dot Plot' : ''}`),
      desc: L(
        `FOMC 会议（美东 ${m}月${d2 - 1}–${d2}日）。北京时间 ${dec.time} 公布决议，半小时后主席新闻发布会。${sep ? '本次附带经济预测和利率点阵图。' : ''}`,
        `FOMC meeting (${monthName(m)} ${d2 - 1}–${d2} ET). Decision at ${dec.time} CST, press conference 30m later.${sep ? ' Includes SEP & dot plot.' : ''}`,
      ),
      flavor: L(
        '渔夫老汤：大洋那头要开“天气会议”了，今晚的浪可能不小。',
        'Old Tom: Folks across the ocean are holding a "weather meeting"—expect big waves tonight.',
      ),
      estimated: y >= 2027,
      market: 'US',
      important: true,
    });
    const minutes = fromUS(addDays(day, 21), '14:00');
    out.push({
      id: `fomc-min-${day}`,
      ...minutes,
      kind: 'fomc',
      title: L('美联储会议纪要', 'FOMC Minutes'),
      desc: L(`${m}月议息会议的纪要（会后约三周发布）。`, `Minutes from the ${monthName(m)} FOMC meeting (released ~3 weeks later).`),
      estimated: true,
      market: 'US',
    });
  }
  return out;
}

// ---------- 美国数据（按惯例推算） ----------
function usDataEvents(y: number): CalEvent[] {
  const out: CalEvent[] = [];
  const usHol = new Set(holidaysOf(y).filter((h) => h.market === 'US' && !h.half).map((h) => h.date));
  for (let m = 1; m <= 12; m++) {
    // 非农：通常是每月第一个周五（遇节假日或太靠前时推迟一周）
    let nfp = nthWeekday(y, m, 5, 1);
    if (usHol.has(nfp) || Number(nfp.slice(8)) <= 2) nfp = addDays(nfp, 7);
    const n = fromUS(nfp, '08:30');
    out.push({
      id: `nfp-${nfp}`,
      ...n,
      kind: 'usdata',
      title: L('美国非农就业数据', 'US Non-Farm Payrolls'),
      desc: L(
        '上个月新增就业人数与失业率，影响市场对美联储利率路径的预期。',
        'Monthly US job additions and unemployment rate—key driver of Fed rate expectations.',
      ),
      flavor: L(
        '镇长：听说大洋那头今晚公布“镇上有多少人找到了工作”。',
        'Mayor Liu: Word is they announce how many folks found jobs across the sea tonight.',
      ),
      estimated: true,
      market: 'US',
      important: true,
    });
    // CPI：通常在每月 10–15 日之间的工作日
    let cpi = ymd(y, m, 10);
    while (weekday(cpi) !== 3 && weekday(cpi) !== 2) cpi = addDays(cpi, 1);
    const c = fromUS(cpi, '08:30');
    out.push({
      id: `uscpi-${cpi}`,
      ...c,
      kind: 'usdata',
      title: L('美国 CPI 通胀数据', 'US CPI Inflation'),
      desc: L(
        '上个月的居民消费价格指数，通胀走势是美联储决策的关键依据。',
        'US Consumer Price Index—closely watched inflation gauge for Fed policy.',
      ),
      estimated: true,
      market: 'US',
      important: true,
    });
  }
  // 杰克逊霍尔年会：8 月下旬的周四–周六
  let jh = ymd(y, 8, 20);
  while (weekday(jh) !== 4) jh = addDays(jh, 1);
  out.push({
    id: `jh-${y}`,
    date: jh,
    kind: 'usdata',
    title: L('杰克逊霍尔全球央行年会', 'Jackson Hole Symposium'),
    desc: L(
      '美联储主席的年度演讲常被视为政策风向标（一般在会议第二天，北京时间晚上）。',
      "Annual central bank symposium; the Fed Chair's speech often signals policy shifts.",
    ),
    estimated: true,
    market: 'US',
    important: true,
  });
  return out;
}

// ---------- 中国数据与会议（按惯例推算） ----------
function cnEvents(y: number): CalEvent[] {
  const out: CalEvent[] = [];
  for (let m = 1; m <= 12; m++) {
    const lpr = nextWorkday(ymd(y, m, 20));
    out.push({
      id: `lpr-${lpr}`,
      date: lpr,
      time: '09:00',
      kind: 'cndata',
      title: L('LPR 贷款市场报价利率', 'China LPR Rate'),
      desc: L('每月 20 日（遇节假日顺延）公布 1 年期和 5 年期以上 LPR。', 'PBOC 1-year and 5-year Loan Prime Rates, published on the 20th (or next business day).'),
      estimated: true,
      market: 'A',
    });
    const cpi = ymd(y, m, 9);
    out.push({
      id: `cncpi-${cpi}`,
      date: cpi,
      time: '09:30',
      kind: 'cndata',
      title: L('中国 CPI / PPI', 'China CPI / PPI'),
      desc: L('国家统计局公布上月物价数据（通常在月初 9–10 日）。', 'NBS monthly inflation report (typically around the 9th–10th).'),
      estimated: true,
      market: 'A',
    });
    const eco = nextWorkday(ymd(y, m, 15));
    const quarter = m === 1 || m === 4 || m === 7 || m === 10;
    if (m !== 2) {
      out.push({
        id: `cneco-${eco}`,
        date: eco,
        time: '10:00',
        kind: 'cndata',
        title: quarter ? L('中国季度 GDP + 月度经济数据', 'China Quarterly GDP + Monthly Data') : L('中国月度经济数据', 'China Monthly Economic Data'),
        desc: L(
          `国家统计局发布${quarter ? '上季度 GDP，以及' : ''}工业增加值、社会消费品零售、固定资产投资等。`,
          `NBS release: ${quarter ? 'quarterly GDP, ' : ''}industrial output, retail sales, and fixed-asset investment.`,
        ),
        estimated: true,
        market: 'A',
        important: quarter,
      });
    }
    const last = ymd(y, m, new Date(Date.UTC(y, m, 0)).getUTCDate());
    out.push({
      id: `pmi-${last}`,
      date: last,
      time: '09:30',
      kind: 'cndata',
      title: L('中国官方制造业 PMI', 'China Official Manufacturing PMI'),
      desc: L('国家统计局公布当月采购经理指数，50 以上表示扩张。', 'NBS Purchasing Managers Index; above 50 indicates expansion.'),
      estimated: true,
      market: 'A',
    });
  }
  out.push(
    {
      id: `lh-cppcc-${y}`,
      date: ymd(y, 3, 4),
      kind: 'cnmeeting',
      title: L('全国政协会议开幕', 'CPPCC Annual Session Opens'),
      desc: L('全国两会拉开序幕。', 'Opening of China\'s annual "Two Sessions".'),
      estimated: true,
      market: 'A',
    },
    {
      id: `lh-npc-${y}`,
      date: ymd(y, 3, 5),
      time: '09:00',
      kind: 'cnmeeting',
      title: L('全国人大开幕 · 政府工作报告', 'NPC Opens · Government Work Report'),
      desc: L('公布全年经济增长目标、财政赤字率等重要政策目标。', 'Sets annual GDP growth target, fiscal deficit ratio, and policy priorities.'),
      flavor: L(
        '镇长：一年一度的“全镇大会”开始了，今年的种植计划要公布了。',
        'Mayor Liu: The annual town hall begins—this year\'s planting plan is about to be announced.',
      ),
      estimated: true,
      market: 'A',
      important: true,
    },
    {
      id: `pb-apr-${y}`,
      date: nthWeekday(y, 4, 2, -1),
      kind: 'cnmeeting',
      title: L('中央政治局会议（分析经济形势，预计月末）', 'Politburo Economic Meeting (Late Apr est.)'),
      desc: L(
        '4 月、7 月下旬的政治局会议通常会定调下一阶段经济工作，具体日期以新闻为准。',
        'Late April & July meetings set macroeconomic policy tone; exact date subject to news.',
      ),
      estimated: true,
      market: 'A',
      important: true,
    },
    {
      id: `pb-jul-${y}`,
      date: nthWeekday(y, 7, 2, -1),
      kind: 'cnmeeting',
      title: L('中央政治局会议（分析经济形势，预计月末）', 'Politburo Economic Meeting (Late Jul est.)'),
      desc: L('年中经济工作定调会议，具体日期以新闻为准。', 'Mid-year economic policy meeting; exact date subject to news.'),
      estimated: true,
      market: 'A',
      important: true,
    },
    {
      id: `cewc-${y}`,
      date: nthWeekday(y, 12, 3, 2),
      kind: 'cnmeeting',
      title: L('中央经济工作会议（预计 12 月中旬）', 'Central Economic Work Conference (Mid-Dec est.)'),
      desc: L(
        '总结全年并部署明年经济工作，一般在 12 月中旬召开，具体日期以新闻为准。',
        'Reviews the year and sets next year\'s economic priorities; exact date subject to news.',
      ),
      flavor: L('镇长：年底的大会要定明年种什么了。', 'Mayor Liu: The year-end meeting decides what we plant next year.'),
      estimated: true,
      market: 'A',
      important: true,
    },
  );
  return out;
}

// ---------- 休市 ----------
function holidayEvents(y: number): CalEvent[] {
  return holidaysOf(y).map((h) => {
    const mkt = h.market === 'A' ? L('A股', 'CN') : h.market === 'HK' ? L('港股', 'HK') : L('美股', 'US');
    return {
      id: `hol-${h.market}-${h.date}-${h.half ? 'h' : 'f'}`,
      date: h.date,
      kind: 'holiday' as const,
      title: L(`${mkt}${h.half ? '半日市' : '休市'}：${h.name}`, `${mkt} ${h.half ? 'Half-Day' : 'Closed'}: ${h.name}`),
      desc: h.estimated
        ? L('按往年惯例推算，具体以交易所公告为准。', 'Estimated from historical schedule; confirm with exchange notices.')
        : h.market === 'US'
          ? L('美东时间日期。', 'US Eastern Time date.')
          : undefined,
      flavor: h.half ? undefined : L('集市今天不开张，去河边钓钓鱼吧。', 'Market is closed today—go fishing by the river.'),
      estimated: h.estimated,
      half: h.half,
      market: h.market,
      important: !h.half,
    };
  });
}

// ---------- 交割日 / 财报季 / 换季 ----------
function miscEvents(y: number): CalEvent[] {
  const out: CalEvent[] = [];
  for (const m of [3, 6, 9, 12]) {
    const d = nthWeekday(y, m, 5, 3);
    out.push({
      id: `quad-${d}`,
      date: d,
      kind: 'expiry',
      title: L('四巫日 / 股指期货季月交割', 'Quadruple Witching / Quarterly Futures Expiry'),
      desc: L(
        '美股股指期货、期权等同时到期（美东当天收盘），A 股股指期货季月合约同日交割，波动和成交量可能放大。',
        'US stock index futures & options expire together alongside CN quarterly index futures; volume and volatility may spike.',
      ),
      flavor: L('月光水母夜：潮水会比平时更大一些。', 'Night of the Moonlight Jellies: expect stronger tides tonight.'),
      important: true,
    });
  }
  for (let m = 1; m <= 12; m++) {
    if ([3, 6, 9, 12].includes(m)) continue;
    const d = nthWeekday(y, m, 5, 3);
    out.push({
      id: `cffex-${d}`,
      date: d,
      kind: 'expiry',
      title: L('股指期货当月合约交割', 'CN Index Futures Monthly Expiry'),
      desc: L('中金所股指期货当月合约在第三个周五交割。', 'CFFEX monthly index futures expire on the 3rd Friday.'),
      market: 'A',
    });
  }
  // 美股财报季开幕：大银行通常在 1/4/7/10 月的第二个周五前后打头阵
  for (const m of [1, 4, 7, 10]) {
    const d = nthWeekday(y, m, 5, 2);
    out.push({
      id: `harvest-${d}`,
      date: d,
      kind: 'festival',
      title: L('丰收节开幕：美股财报季', 'Harvest Festival: US Earnings Season'),
      desc: L('大型银行率先公布季度业绩，之后几周科技巨头陆续登场。', 'Major banks kick off quarterly results, followed by mega-cap tech.'),
      flavor: L('一年四次的丰收节，看看谁家的庄稼长得最好。', 'Four harvests a year—let\'s see whose crops grew best.'),
      estimated: true,
      market: 'US',
    });
  }
  const deadlines: Array<[number, number, string]> = [
    [4, 30, L('A 股年报、一季报披露截止', 'CN Annual & Q1 Filing Deadline')],
    [8, 31, L('A 股半年报披露截止', 'CN Interim Report Filing Deadline')],
    [10, 31, L('A 股三季报披露截止', 'CN Q3 Report Filing Deadline')],
  ];
  for (const [m, d, t] of deadlines) {
    out.push({
      id: `dl-${y}-${m}`,
      date: ymd(y, m, d),
      kind: 'earnings',
      title: t,
      desc: L('最后一天之前所有上市公司都要交出成绩单。', 'Final filing deadline for all A-share listed companies.'),
      market: 'A',
    });
  }
  const seasons: Array<[number, string, string]> = [
    [3, L('春季第 1 天', 'Spring Day 1'), L('春天来了！播种的季节，种子店打折了。', 'Spring is here! Planting season begins at the seed shop.')],
    [6, L('夏季第 1 天', 'Summer Day 1'), L('夏天到了，作物长得飞快，也别忘了浇水。', 'Summer arrives! Crops grow fast—don\'t forget to water.')],
    [9, L('秋季第 1 天', 'Fall Day 1'), L('秋天到了，收获的季节，看看今年的收成。', 'Fall is here! Harvest season—time to check your yields.')],
    [12, L('冬季第 1 天', 'Winter Day 1'), L('冬天到了，田里休息，正好复盘这一年。', 'Winter settles in. Fields rest—a good time to review the year.')],
  ];
  for (const [m, s, f] of seasons) {
    out.push({ id: `season-${y}-${m}`, date: ymd(y, m, 1), kind: 'season', title: L(`换季：${s}`, `New Season: ${s}`), flavor: f });
  }
  out.push({
    id: `yearend-${y}`,
    date: ymd(y, 12, 31),
    kind: 'festival',
    title: L('小镇年终盘点', 'Town Year-End Review'),
    desc: L('一年的最后一天，翻翻看盘日记，给自己写一份年度总结吧。', 'Last day of the year—flip through your trading journal and write a wrap-up.'),
    flavor: L('镇长：今晚广场有烟花！', 'Mayor Liu: Fireworks in the town square tonight!'),
  });
  return out;
}

const builtinCache = new Map<string, CalEvent[]>();
export function builtinEvents(y: number): CalEvent[] {
  const key = `${getLang()}:${y}`;
  let v = builtinCache.get(key);
  if (!v) {
    v = [...fomcEvents(y), ...usDataEvents(y), ...cnEvents(y), ...holidayEvents(y), ...miscEvents(y)];
    builtinCache.set(key, v);
  }
  return v;
}

export interface EarningsItem {
  secid: string;
  name: string;
  date: string;
  title: string;
  estimated: boolean;
  note?: string;
}

export function earningsEvents(list: EarningsItem[], watchIds: Set<string>): CalEvent[] {
  return list.map((e) => ({
    id: `earn-${e.secid}-${e.date}`,
    date: e.date,
    kind: 'earnings' as const,
    title: e.title,
    desc: e.note,
    flavor: watchIds.has(e.secid) ? L('你田里的作物要收成了，去看看吧。', 'One of your watchlist crops is ready for harvest!') : undefined,
    estimated: e.estimated,
    secid: e.secid,
    important: watchIds.has(e.secid),
  }));
}

export interface CalNote {
  id: string;
  date: string;
  title: string;
}

export function noteEvents(notes: CalNote[]): CalEvent[] {
  return notes.map((n) => ({ id: `note-${n.id}`, date: n.date, kind: 'note' as const, title: n.title, important: true }));
}

/** 某个日期范围内的所有事件，按日期、时间排序 */
export function eventsBetween(from: string, to: string, extra: CalEvent[] = []) {
  const y0 = Number(from.slice(0, 4));
  const y1 = Number(to.slice(0, 4));
  const all: CalEvent[] = [];
  for (let y = y0; y <= y1; y++) all.push(...builtinEvents(y));
  all.push(...extra);
  return all
    .filter((e) => e.date >= from && e.date <= to)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? '') || a.kind.localeCompare(b.kind));
}

/** 大公司：默认也把它们的财报放进日历 */
export const BIG_COMPANIES: Array<{ secid: string; readonly name: string }> = [
  { secid: '105.AAPL', get name() { return L('苹果', 'Apple'); } },
  { secid: '105.MSFT', get name() { return L('微软', 'Microsoft'); } },
  { secid: '105.NVDA', get name() { return L('英伟达', 'NVIDIA'); } },
  { secid: '105.GOOGL', get name() { return L('谷歌', 'Alphabet'); } },
  { secid: '105.AMZN', get name() { return L('亚马逊', 'Amazon'); } },
  { secid: '105.META', get name() { return 'Meta'; } },
  { secid: '105.TSLA', get name() { return L('特斯拉', 'Tesla'); } },
  { secid: '106.BABA', get name() { return L('阿里巴巴', 'Alibaba'); } },
  { secid: '1.600519', get name() { return L('贵州茅台', 'Kweichow Moutai'); } },
  { secid: '0.300750', get name() { return L('宁德时代', 'CATL'); } },
];

export function todayBJ(now = Date.now()) {
  return localTime('A', now).date;
}

export { addDays, weekday, ymd };
