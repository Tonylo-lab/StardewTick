/**
 * 渲染进程的数据入口：
 * - Electron 环境下通过 preload 暴露的 IPC 调用主进程（主进程负责联网，避免跨域）；
 * - 演示模式或在普通浏览器里打开时，使用本地生成的演示数据。
 */
import type { ApiResult, Exchange, Kline, KPeriod, Quote, SearchResult, SourceId, Trends } from '../types';
import { demoApi } from './demo';
import { L } from './i18n';

export const hasBridge = typeof window !== 'undefined' && !!window.pelican;

export interface Fetched<T> {
  data: T;
  source: SourceId | null;
}

function unwrap<T>(r: ApiResult<T>): Fetched<T> {
  if (!r.ok) throw new Error(r.error || L('请求失败', 'Request failed'));
  return { data: r.data as T, source: (r.source as SourceId) ?? null };
}

export function createApi(demo: boolean) {
  const bridge = window.pelican;
  if (demo || !bridge) {
    return {
      demo: true,
      search: async (kw: string) => ({ data: await demoApi.search(kw), source: 'demo' as const }),
      quotes: async (ids: string[]) => ({ data: await demoApi.quotes(ids), source: 'demo' as const }),
      trends: async (id: string) => ({ data: await demoApi.trends(id), source: 'demo' as const }),
      kline: async (id: string, p: KPeriod) => ({ data: await demoApi.kline(id, p), source: 'demo' as const }),
    };
  }
  return {
    demo: false,
    search: async (kw: string, exchange?: Exchange): Promise<Fetched<SearchResult[]>> => unwrap(await bridge.market.search(kw, exchange)),
    quotes: async (ids: string[]): Promise<Fetched<Quote[]>> => unwrap(await bridge.market.quotes(ids)),
    trends: async (id: string): Promise<Fetched<Trends>> => unwrap(await bridge.market.trends(id)),
    kline: async (id: string, p: KPeriod, limit = 400): Promise<Fetched<Kline>> =>
      unwrap(await bridge.market.kline(id, p, limit)),
  };
}

export type Api = ReturnType<typeof createApi>;

export const SOURCE_LABELS: Record<SourceId, string> = {
  get binance() { return L('币安', 'Binance'); },
  bybit: 'Bybit',
  okx: 'OKX',
  get tencent() {
    return L('腾讯财经', 'Tencent');
  },
  get eastmoney() {
    return L('东方财富', 'EastMoney');
  },
  get demo() {
    return L('演示数据', 'Demo');
  },
};
