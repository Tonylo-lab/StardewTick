/**
 * 告示板上的每日委托：每天（北京时间）从任务池里抽 3 个，引导好的看盘习惯，
 * 而不是鼓励多交易。完成一个得 1 颗星，三个全完成额外奖励 1 颗并累计连续天数。
 */
import type { DayActivity } from './activity';
import { L } from './i18n';
import { marketState } from './marketClock';
import type { PaperAccount } from './paper';
import { localTime } from './marketClock';
import type { WatchItem } from '../types';

export interface QuestCtx {
  date: string;
  activity: DayActivity;
  diaryLen: number;
  paper: PaperAccount | null;
  watch: WatchItem[];
  now: number;
}

export interface QuestDef {
  id: string;
  title: string;
  desc: string;
  /** 委托人 */
  npc: string;
  /** 是否适合今天（例如没有模拟账户就不派模拟交易的委托） */
  available?: (c: QuestCtx) => boolean;
  /** 进度文本（可选） */
  progress?: (c: QuestCtx) => string;
  done: (c: QuestCtx) => boolean;
}

const filledToday = (c: QuestCtx) =>
  (c.paper?.orders ?? []).filter((o) => o.status === 'filled' && o.doneAt && localTime('A', o.doneAt).date === c.date);
const placedToday = (c: QuestCtx) => (c.paper?.orders ?? []).filter((o) => localTime('A', o.createdAt).date === c.date);
const patrolTarget = (c: QuestCtx) => Math.min(5, c.watch.length);

export const QUESTS: QuestDef[] = [
  {
    id: 'diary',
    get title() { return L('写一篇看盘日记', 'Write a Market Journal'); },
    get desc() { return L('在「看盘日记」里写下今天的观察，至少 30 个字。', 'Jot down today\'s market notes in Diary (at least 30 characters).'); },
    npc: 'mayor',
    progress: (c) => L(`${Math.min(30, c.diaryLen)}/30 字`, `${Math.min(30, c.diaryLen)}/30`),
    done: (c) => c.diaryLen >= 30,
  },
  {
    id: 'patrol',
    get title() { return L('巡田', 'Patrol the Fields'); },
    get desc() { return L('把自选里的股票挨个点开看一眼，就像每天早上巡视田地。', 'Check each stock in your watchlist, just like walking the fields at dawn.'); },
    npc: 'mayor',
    available: (c) => c.watch.length >= 2,
    progress: (c) => {
      const n = Math.min(patrolTarget(c), c.watch.filter((w) => c.activity.visited.includes(w.secid)).length);
      return L(`${n}/${patrolTarget(c)} 块地`, `${n}/${patrolTarget(c)} plots`);
    },
    done: (c) => c.watch.filter((w) => c.activity.visited.includes(w.secid)).length >= patrolTarget(c),
  },
  {
    id: 'alert',
    get title() { return L('给作物插个稻草人', 'Place a Scarecrow'); },
    get desc() { return L('给任意一只股票设置一个价格提醒，涨到或跌到心里的价位时让邮差来敲门。', 'Set a price alert on any stock so Yuzu can knock when your target hits.'); },
    npc: 'postman',
    done: (c) => (c.activity.counts.alert ?? 0) > 0,
  },
  {
    id: 'calendar',
    get title() { return L('翻翻日历', 'Check the Calendar'); },
    get desc() { return L('打开小镇日历，看看这周有哪些大日子。', 'Open the Town Calendar to see key events this week.'); },
    npc: 'mayor',
    done: (c) => (c.activity.counts.calendar ?? 0) > 0,
  },
  {
    id: 'draw',
    get title() { return L('画一条田埂', 'Draw a Field Line'); },
    get desc() { return L('在 K 线图上画一条趋势线、水平线或任意标注，记下你关心的位置。', 'Draw any trendline, level, or note on the K-line chart.'); },
    npc: 'smith',
    done: (c) => (c.activity.counts.draw ?? 0) > 0,
  },
  {
    id: 'market',
    get title() { return L('看看天气', 'Check the Weather'); },
    get desc() { return L('在「三地集市」点开一个大盘指数，先看大势再看个股。', 'Click a major index in Global Markets to check the broad trend first.'); },
    npc: 'fisher',
    done: (c) => (c.activity.counts.market ?? 0) > 0,
  },
  {
    id: 'ledger',
    get title() { return L('盘盘仓库', 'Check the Silo'); },
    get desc() { return L('打开模拟交易的「账本」，看看持仓和最近的委托。', 'Open your Paper Trading Ledger to review positions and recent orders.'); },
    npc: 'shopkeeper',
    available: (c) => !!c.paper,
    done: (c) => (c.activity.counts.ledger ?? 0) > 0,
  },
  {
    id: 'limit',
    get title() { return L('耐心等待好价钱', 'Wait for a Good Price'); },
    get desc() { return L('用限价单完成一笔模拟成交。', 'Get a paper limit order filled.'); },
    npc: 'shopkeeper',
    available: (c) => !!c.paper,
    done: (c) => filledToday(c).some((o) => o.type === 'limit'),
  },
  {
    id: 'nochase',
    get title() { return L('不追高', 'Don\'t Chase'); },
    get desc() { return L('今天一笔模拟市价单都不下。A 股收市后结算。', 'Place zero market orders today. Settles after CN market close.'); },
    npc: 'granny',
    available: (c) => !!c.paper,
    progress: (c) =>
      placedToday(c).some((o) => o.type === 'market')
        ? L('已下过市价单', 'Market order placed')
        : marketState('A', c.now) === 'closed'
          ? ''
          : L('收市后结算', 'Settles at close'),
    done: (c) => marketState('A', c.now) === 'closed' && !placedToday(c).some((o) => o.type === 'market'),
  },
  {
    id: 'shipping',
    get title() { return L('去出货箱看看', 'Check the Shipping Bin'); },
    get desc() { return L('收市后打开「出货箱」，看看今天的出货单。', 'Open the Shipping Bin after close to review today\'s receipt.'); },
    npc: 'shopkeeper',
    done: (c) => (c.activity.counts.shipping ?? 0) > 0,
  },
];

export interface QuestState {
  date: string;
  ids: string[];
  done: string[];
  stars: number;
  streak: number;
  /** 上一次三个委托全部完成的日期 */
  lastFull: string;
}

export const EMPTY_QUESTS: QuestState = { date: '', ids: [], done: [], stars: 0, streak: 0, lastFull: '' };

function seeded(date: string) {
  let s = 0;
  for (const ch of date) s = (s * 131 + ch.charCodeAt(0)) % 2147483647;
  return () => {
    s = (s * 48271) % 2147483647;
    return s / 2147483647;
  };
}

/** 抽今天的 3 个委托（同一天结果固定） */
export function drawQuests(c: QuestCtx): string[] {
  const pool = QUESTS.filter((q) => !q.available || q.available(c));
  const rnd = seeded(c.date);
  const shuffled = [...pool].sort(() => rnd() - 0.5);
  // 日记是最重要的习惯，隔天出现一次
  const ids = shuffled.map((q) => q.id).filter((id) => id !== 'diary');
  const withDiary = Number(c.date.slice(8)) % 2 === 0 ? ['diary', ...ids] : ids;
  return withDiary.slice(0, 3);
}

export function questById(id: string) {
  return QUESTS.find((q) => q.id === id);
}
