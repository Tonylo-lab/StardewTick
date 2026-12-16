'use strict';
/**
 * 证券代码规则。
 *
 * 应用内部统一使用东方财富风格的 secid：`<市场编号>.<代码>`，例如
 *   1.600519   沪市      0.000001 深市/北交所
 *   116.00700  港股      105.AAPL 纳斯达克  106.BABA 纽交所  107.XXX 美交所
 *   100.HSI    全球指数（只收录下方 INDEX_MAP 中的几个）
 * 各数据源适配器负责把 secid 转换成自己的代码格式。
 */

const { L } = require('./i18n.cjs');

const SECID_RE = /^\d{1,3}\.[A-Za-z0-9._-]{1,20}$/;
const CRYPTO_RE = /^crypto:(binance|bybit|okx):([A-Z0-9]{1,24}):([A-Z0-9]{1,24})$/u;

function cryptoPair(secid) {
  const m = typeof secid === 'string' && CRYPTO_RE.exec(secid);
  if (!m) return null;
  const [, exchange, base, quote] = m;
  return { secid, exchange, base, quote, symbol: exchange === 'okx' ? `${base}-${quote}` : base + quote };
}

/** 支持的全球指数：secid -> { market, tencent, name, nameEn } */
const INDEX_MAP = {
  '100.HSI': { market: 'HK', tencent: 'hkHSI', name: '恒生指数', nameEn: 'Hang Seng' },
  '124.HSTECH': { market: 'HK', tencent: 'hkHSTECH', name: '恒生科技指数', nameEn: 'Hang Seng Tech' },
  '100.NDX': { market: 'US', tencent: 'us.IXIC', name: '纳斯达克', nameEn: 'NASDAQ' },
  '100.DJIA': { market: 'US', tencent: 'us.DJI', name: '道琼斯', nameEn: 'Dow Jones' },
  '100.SPX': { market: 'US', tencent: 'us.INX', name: '标普500', nameEn: 'S&P 500' },
};

const US_SUFFIX = { 105: 'OQ', 106: 'N', 107: 'AM' };

/** @returns {'A'|'HK'|'US'|'CRYPTO'|null} */
function marketOfSecid(secid) {
  if (cryptoPair(secid)) return 'CRYPTO';
  if (INDEX_MAP[secid]) return INDEX_MAP[secid].market;
  const n = Number(String(secid).split('.')[0]);
  if (n === 0 || n === 1) return 'A';
  if (n === 116) return 'HK';
  if (n === 105 || n === 106 || n === 107) return 'US';
  return null;
}

function assertSecid(secid) {
  if (cryptoPair(secid)) return secid;
  if (typeof secid !== 'string' || !SECID_RE.test(secid)) {
    throw new Error(L(`无效的证券代码: ${String(secid)}`, `Invalid symbol: ${String(secid)}`));
  }
  if (!marketOfSecid(secid)) throw new Error(L(`暂不支持的市场: ${secid}`, `Unsupported market: ${secid}`));
  return secid;
}

function isBeijing(code) {
  return /^(4|8|92)/.test(code);
}

/**
 * secid -> 腾讯代码。
 * @param {string} secid
 * @param {boolean} withUsSuffix K 线/分时接口里美股需要交易所后缀（AAPL.OQ）
 */
function toTencent(secid, withUsSuffix = false) {
  if (INDEX_MAP[secid]) return INDEX_MAP[secid].tencent;
  const [mkt, code] = secid.split('.');
  const n = Number(mkt);
  if (n === 1) return `sh${code}`;
  if (n === 0) return `${isBeijing(code) ? 'bj' : 'sz'}${code}`;
  if (n === 116) return `hk${code}`;
  if (US_SUFFIX[n]) return withUsSuffix ? `us${code}.${US_SUFFIX[n]}` : `us${code}`;
  throw new Error(L(`暂不支持的市场: ${secid}`, `Unsupported market: ${secid}`));
}

/** 腾讯搜索结果 -> secid；不支持的返回 null */
function fromTencentHint(market, code) {
  const m = String(market).toLowerCase();
  const c = String(code);
  if (m === 'sh') return `1.${c}`;
  if (m === 'sz' || m === 'bj') return `0.${c}`;
  if (m === 'hk') return /^\d{5}$/.test(c) ? `116.${c}` : null;
  if (m === 'us') {
    const [sym, ex] = c.toUpperCase().split('.');
    const num = { OQ: 105, N: 106, AM: 107 }[ex];
    return num ? `${num}.${sym}` : null;
  }
  return null;
}

module.exports = {
  cryptoPair,
  SECID_RE,
  INDEX_MAP,
  marketOfSecid,
  assertSecid,
  toTencent,
  fromTencentHint,
};
