export type EquityMarket = 'A' | 'HK' | 'US';
export type Market = EquityMarket | 'CRYPTO';
export type Exchange = 'binance' | 'bybit' | 'okx';
export type SourceId = 'tencent' | 'eastmoney' | 'demo' | Exchange;

export interface SearchResult {
  secid: string;
  code: string;
  name: string;
  market: Market;
  typeName: string;
}

export interface Quote {
  secid: string;
  code: string;
  name: string;
  market: Market;
  /** 英文名（港美股，数据源提供时） */
  nameEn?: string;
  precision: number;
  price: number | null;
  pct: number | null;
  change: number | null;
  /** 统一以“股”为单位 */
  volume: number | null;
  amount: number | null;
  high: number | null;
  low: number | null;
  open: number | null;
  preClose: number | null;
  /** 行情时间，UTC 毫秒 */
  time: number | null;
}

export interface TrendPoint {
  /** 交易所当地时间 HH:MM */
  t: string;
  price: number | null;
  avg: number | null;
  volume: number | null;
}

export interface Trends {
  secid: string;
  market: Market;
  date: string | null;
  preClose: number | null;
  precision: number;
  points: TrendPoint[];
}

export interface Bar {
  date: string;
  open: number | null;
  close: number | null;
  high: number | null;
  low: number | null;
  volume: number | null;
}

export interface Kline {
  secid: string;
  market: Market;
  precision: number;
  bars: Bar[];
}

export type KPeriod = 'day' | 'week' | 'month';

export interface ApiResult<T> {
  ok: boolean;
  data?: T;
  source?: SourceId | null;
  error?: string;
}

export interface WatchItem {
  secid: string;
  code: string;
  name: string;
  market: Market;
}

export interface Holding {
  shares: number;
  cost: number;
}

export interface Alert {
  above?: number;
  below?: number;
}

export interface BulletinEntry {
  id: string;
  at: number;
  kind: 'info' | 'alert' | 'market' | 'warn' | 'trade' | 'quest' | 'calendar';
  text: string;
  /** 说这句话的镇民（见 lib/town.ts） */
  npc?: string;
}

export type Season = 'auto' | 'spring' | 'summer' | 'fall' | 'winter';

export interface Settings {
  colorMode: 'redUp' | 'greenUp';
  season: Season;
  sound: boolean;
  dataSource: 'auto' | 'tencent' | 'eastmoney' | 'demo';
  refreshSec: number;
  uiScale: 1 | 1.25 | 1.5 | 2;
  chicken: boolean;
  /** 季节飘落物（花瓣/树叶/枫叶/雪花） */
  seasonFx: boolean;
  /** 界面语言 */
  language: 'zh' | 'en';
}

declare global {
  interface Window {
    pelican?: {
      isElectron: true;
      market: {
        search(keyword: string, exchange?: Exchange): Promise<ApiResult<SearchResult[]>>;
        quotes(secids: string[]): Promise<ApiResult<Quote[]>>;
        trends(secid: string): Promise<ApiResult<Trends>>;
        kline(secid: string, period: KPeriod, limit: number): Promise<ApiResult<Kline>>;
        setSource(source: string): Promise<string>;
        earnings?(
          items: Array<{ secid: string; name: string }>,
        ): Promise<
          ApiResult<{ items: Array<{ secid: string; name: string; date: string; title: string; estimated: boolean; note?: string }>; failed: number }>
        >;
      };
      win: {
        minimize(): void;
        toggleMaximize(): void;
        close(): void;
        setMini(mini: boolean): Promise<boolean>;
        setAlwaysOnTop(on: boolean): Promise<boolean>;
        setZoom(factor: number): void;
      };
      setLanguage?(lang: 'zh' | 'en'): void;
      openExternal(url: string): void;
    };
  }
}
