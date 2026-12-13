/**
 * Shift 临时测量的纯计算部分（移植自 Wickline 的 Shift-click measurement）。
 * 只负责数值与文字；手势和绘制在 KlineChart 里。
 */
import { L } from './i18n';

export interface MeasurePoint {
  /** K 线序号（已吸附到整根 K 线） */
  index: number;
  /** 价格，不吸附 */
  value: number;
  /** 这根 K 线的时间戳（毫秒）；超出数据范围时可能没有 */
  timestamp?: number;
}

export interface MeasureStats {
  delta: number;
  /** 起点价格为 0 时没有意义，返回 null */
  percent: number | null;
  bars: number;
  /** 两点相隔的秒数；缺时间戳时为 null */
  seconds: number | null;
}

export function measurementStats(a: MeasurePoint, b: MeasurePoint): MeasureStats {
  const delta = b.value - a.value;
  return {
    delta,
    percent: a.value ? (delta / Math.abs(a.value)) * 100 : null,
    bars: Math.abs(Math.round(b.index - a.index)),
    seconds:
      typeof a.timestamp === 'number' && typeof b.timestamp === 'number' ? Math.abs(b.timestamp - a.timestamp) / 1000 : null,
  };
}

/** 组合时长：1 天 8 小时不会被四舍五入成 1 天 */
export function measurementDuration(seconds: number): string {
  let rest = Math.max(0, Math.round(Math.abs(seconds)));
  const units: Array<[number, string, string]> = [
    [86400, '天', 'd'],
    [3600, '小时', 'h'],
    [60, '分', 'm'],
    [1, '秒', 's'],
  ];
  const parts: string[] = [];
  for (const [size, zh, en] of units) {
    const n = Math.floor(rest / size);
    if (n) parts.push(L(`${n}${zh}`, `${n}${en}`));
    rest %= size;
  }
  return parts.length ? parts.join(L('', ' ')) : L('0秒', '0s');
}

/** 两行文字：价差（涨跌幅） / K 线根数与时长 */
export function measurementText(s: MeasureStats, precision: number): [string, string] {
  const signed = (v: number, text: string) => `${v > 0 ? '+' : ''}${text}`;
  const delta = Object.is(s.delta, -0) ? 0 : s.delta;
  const pct = s.percent == null ? '—' : `${signed(s.percent, s.percent.toFixed(2))}%`;
  const first = L(`${signed(delta, delta.toFixed(precision))}（${pct}）`, `${signed(delta, delta.toFixed(precision))} (${pct})`);
  const dur = s.seconds == null ? '' : measurementDuration(s.seconds);
  const second = L(
    `${s.bars} 根K线${dur ? ` · ${dur}` : ''}`,
    `${s.bars} ${s.bars === 1 ? 'bar' : 'bars'}${dur ? `, ${dur}` : ''}`,
  );
  return [first, second];
}
