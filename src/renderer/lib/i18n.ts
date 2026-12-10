/**
 * 极简双语支持（中文 / English）。
 *
 * 用法：在渲染时调用 L('中文', 'English')，按当前语言返回其中一个。
 * - 语言保存在设置里；App 在每次渲染开始时调用 setLang()，切换语言时整棵界面会重新挂载；
 * - 模块级常量里如果有文字，请写成 getter（`get label() { return L(...) }`）或函数，
 *   不要在模块加载时就把文字算出来，否则切换语言后不会变；
 * - 主进程（electron/）里的报错文字用 electron/i18n.cjs，由 setLanguage IPC 同步语言。
 */
export type Lang = 'zh' | 'en';

function initial(): Lang {
  try {
    const raw = localStorage.getItem('pelican:settings');
    const s = raw ? (JSON.parse(raw) as { language?: Lang }) : null;
    if (s?.language === 'zh' || s?.language === 'en') return s.language;
  } catch {
    /* 忽略 */
  }
  return typeof navigator !== 'undefined' && /^zh/i.test(navigator.language) ? 'zh' : 'en';
}

let lang: Lang = initial();

export function setLang(l: Lang) {
  lang = l;
  if (typeof document !== 'undefined') document.documentElement.lang = l === 'en' ? 'en' : 'zh-CN';
}

export function getLang(): Lang {
  return lang;
}

export const isEn = () => lang === 'en';

/** 按当前语言二选一 */
export function L(zh: string, en: string): string {
  return lang === 'en' ? en : zh;
}

const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEK_ZH = ['日', '一', '二', '三', '四', '五', '六'];
const WEEK_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** 月日：12月10日 / Dec 10 */
export function monthDay(month: number, day: number) {
  return lang === 'en' ? `${MONTHS_EN[month - 1]} ${day}` : `${month}月${day}日`;
}

/** 年月：2026年12月 / Dec 2026 */
export function yearMonth(year: number, month: number) {
  return lang === 'en' ? `${MONTHS_EN[month - 1]} ${year}` : `${year} 年 ${month} 月`;
}

export function monthName(month: number) {
  return lang === 'en' ? MONTHS_EN[month - 1] : `${month}月`;
}

/** 星期几的短名（0=周日）：日/一… 或 Sun/Mon… */
export function weekdayShort(w: number) {
  return lang === 'en' ? WEEK_EN[w] : WEEK_ZH[w];
}

/** 星期几全称：星期四 / Thursday */
export function weekdayLong(w: number) {
  const en = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return lang === 'en' ? en[w] : `星期${WEEK_ZH[w]}`;
}

/** 常用内置标的的英文显示名（用于自选、指数、演示股票、财报大公司） */
const KNOWN_EN: Record<string, string> = {
  '1.000001': 'SSE Composite',
  '1.600519': 'Kweichow Moutai',
  '1.510300': 'CSI 300 ETF',
  '0.300750': 'CATL',
  '116.00700': 'Tencent',
  '100.HSI': 'Hang Seng',
  '124.HSTECH': 'Hang Seng Tech',
  '100.NDX': 'NASDAQ',
  '100.DJIA': 'Dow Jones',
  '100.SPX': 'S&P 500',
  '105.AAPL': 'Apple',
  '105.MSFT': 'Microsoft',
  '105.NVDA': 'NVIDIA',
  '105.GOOGL': 'Alphabet',
  '105.AMZN': 'Amazon',
  '105.META': 'Meta',
  '105.TSLA': 'Tesla',
  '106.BABA': 'Alibaba',
  'demo.IDX': 'Town Index',
  'demo.FARM': 'Pelican Farms',
  'demo.MINE': 'Deep Mine Co.',
  'demo.RAIL': 'Valley Rail',
  'demo.FISH': 'Harbor Fisheries',
  'demo.BREW': 'Cellar Brewing',
};

const KNOWN_ZH: Record<string, string> = {
  'demo.IDX': '小镇综合指数',
  'demo.FARM': '鹈鹕农产',
  'demo.MINE': '矿洞开采',
  'demo.RAIL': '山谷铁路',
  'demo.FISH': '海滨渔业',
  'demo.BREW': '酒窖酿造',
};

/** 按当前语言返回股票显示名 */
export function stockName(secid: string, fallback: string, quote?: { name?: string; nameEn?: string } | null): string {
  if (lang === 'en') {
    return KNOWN_EN[secid] || quote?.nameEn || quote?.name || fallback;
  }
  return KNOWN_ZH[secid] || quote?.name || fallback;
}

/** 当前语言下的默认初始语言（供 DEFAULT_SETTINGS 使用） */
export const initialLang = initial;
