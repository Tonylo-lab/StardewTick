import type { Market } from '../types';
import { L, isEn, monthDay } from './i18n';

export function fmtPrice(v: number | null | undefined, precision = 2): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '--';
  return v.toFixed(Math.max(0, Math.min(12, precision)));
}

export function fmtPct(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '--';
  return `${v > 0 ? '+' : ''}${v.toFixed(2)}%`;
}

export function fmtChange(v: number | null | undefined, precision = 2): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '--';
  return `${v > 0 ? '+' : ''}${v.toFixed(precision)}`;
}

/** 大数字：中文 1.23万 / 4.56亿 / 7.89万亿；英文 1.23K / 4.56M / 7.89B / 1.23T */
export function fmtBig(v: number | null | undefined, digits = 2): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '--';
  const a = Math.abs(v);
  if (isEn()) {
    if (a >= 1e12) return `${(v / 1e12).toFixed(digits)}T`;
    if (a >= 1e9) return `${(v / 1e9).toFixed(digits)}B`;
    if (a >= 1e6) return `${(v / 1e6).toFixed(digits)}M`;
    if (a >= 1e3) return `${(v / 1e3).toFixed(digits)}K`;
    return v.toFixed(0);
  }
  if (a >= 1e12) return `${(v / 1e12).toFixed(digits)}万亿`;
  if (a >= 1e8) return `${(v / 1e8).toFixed(digits)}亿`;
  if (a >= 1e4) return `${(v / 1e4).toFixed(digits)}万`;
  return v.toFixed(0);
}

/** 成交量：A 股习惯用“手”，港美股用“股” */
export function fmtVolume(v: number | null | undefined, market: Market): string {
  if (v === null || v === undefined) return '--';
  if (market === 'CRYPTO') return v.toLocaleString('en-US', { maximumFractionDigits: 8 });
  return market === 'A'
    ? L(`${fmtBig(v / 100)}手`, `${fmtBig(v / 100)} lots`)
    : L(`${fmtBig(v)}股`, `${fmtBig(v)} sh`);
}

export const CURRENCY: Record<Market, string> = {
  CRYPTO: '', // use the pair's quote asset instead
  get A() {
    return L('元', 'CNY');
  },
  get HK() {
    return L('港元', 'HKD');
  },
  get US() {
    return L('美元', 'USD');
  },
};

export function fmtClock(ts: number | null | undefined, withDate = false): string {
  if (!ts) return '--';
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, '0');
  const t = `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
  return withDate ? `${monthDay(d.getMonth() + 1, d.getDate())} ${t}` : t;
}

/** 涨跌方向：1 涨 / -1 跌 / 0 平或未知 */
export function dir(v: number | null | undefined): 1 | -1 | 0 {
  if (!v) return 0;
  return v > 0 ? 1 : -1;
}

export function dirClass(v: number | null | undefined): string {
  const d = dir(v);
  return d > 0 ? 'up' : d < 0 ? 'down' : 'flat';
}

export function uid() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}
