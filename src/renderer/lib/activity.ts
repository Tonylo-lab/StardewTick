/**
 * 今天做过的事（用于告示板的每日委托）。各处组件调用 track() 记一笔，
 * App 监听 'pelican:activity' 事件重新检查委托进度。按北京时间分天保存。
 */
import { load, save } from './storage';
import { localTime } from './marketClock';

export type ActivityKind = 'alert' | 'calendar' | 'draw' | 'shipping' | 'indicator' | 'visit' | 'order' | 'market' | 'ledger';

export interface DayActivity {
  counts: Partial<Record<ActivityKind, number>>;
  /** 今天点开看过的股票 */
  visited: string[];
  /** 今天下过的模拟单的时间戳（用于“冷静提醒”） */
  orderTimes: number[];
}

let ns = '';
export function setActivityNamespace(namespace: string) {
  ns = namespace;
}

export const today = (now = Date.now()) => localTime('A', now).date;
const key = (date: string) => `${ns}activity:${date}`;

export function readActivity(date = today()): DayActivity {
  const a = load<DayActivity>(key(date), { counts: {}, visited: [], orderTimes: [] });
  return { counts: a.counts ?? {}, visited: a.visited ?? [], orderTimes: a.orderTimes ?? [] };
}

export function track(kind: ActivityKind, payload?: string) {
  const date = today();
  const a = readActivity(date);
  if (kind === 'visit') {
    if (!payload || a.visited.includes(payload)) return;
    a.visited = [...a.visited, payload].slice(-200);
  } else if (kind === 'order') {
    a.orderTimes = [...a.orderTimes, Date.now()].slice(-50);
  }
  a.counts = { ...a.counts, [kind]: (a.counts[kind] ?? 0) + 1 };
  save(key(date), a);
  window.dispatchEvent(new CustomEvent('pelican:activity', { detail: { kind, payload } }));
}
