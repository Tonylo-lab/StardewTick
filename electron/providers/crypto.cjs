'use strict';
// Public spot market data only. Never substitute another venue for an unavailable pair.
const { getJson, num } = require('../http.cjs');
const { cryptoPair } = require('../symbols.cjs');
const { L } = require('../i18n.cjs');

const venues = {
  binance: { label: 'Binance', host: 'https://data-api.binance.vision', list: '/api/v3/exchangeInfo', ticker: '/api/v3/ticker/24hr', bars: '/api/v3/klines', intervals: ['5m', '1d', '1w', '1M'] },
  bybit: { label: 'Bybit', host: 'https://api.bybit.com', list: '/v5/market/instruments-info', ticker: '/v5/market/tickers', bars: '/v5/market/kline', intervals: ['5', 'D', 'W', 'M'] },
  okx: { label: 'OKX', host: 'https://www.okx.com', list: '/api/v5/public/instruments', ticker: '/api/v5/market/tickers', bars: '/api/v5/market/candles', intervals: ['5m', '1Dutc', '1Wutc', '1Mutc'] },
};
const preferredBases = ['BTC', 'ETH', 'SOL', 'BNB', 'XRP', 'DOGE'];
const cache = new Map(); // One instrument directory per venue, shared by concurrent searches.

async function request(id, path, params) {
  const url = new URL(path, venues[id].host);
  url.search = new URLSearchParams(params).toString();
  const j = await getJson(url.href);
  if (id === 'bybit' && j?.retCode === 0 && Array.isArray(j.result?.list)) return { rows: j.result.list, time: num(j.time) };
  if (id === 'okx' && j?.code === '0' && Array.isArray(j.data)) return { rows: j.data };
  if (id === 'binance' && Array.isArray(j?.symbols ?? j)) return { rows: j.symbols ?? j };
  throw new Error(`${venues[id].label}: ${String(j?.retMsg || j?.msg || L('返回数据异常', 'Invalid market response')).slice(0, 180)}`);
}

async function instruments(id) {
  const hit = cache.get(id);
  if (hit && Date.now() < hit.expires) return hit.promise;
  const params = id === 'binance' ? { showPermissionSets: false } : id === 'bybit' ? { category: 'spot' } : { instType: 'SPOT' };
  const promise = request(id, venues[id].list, params).then(({ rows }) => {
    const pairs = [];
    for (const r of rows) {
      if (id === 'binance' && (r.status !== 'TRADING' || r.isSpotTradingAllowed !== true)) continue;
      if (id === 'bybit' && r.status !== 'Trading') continue;
      if (id === 'okx' && (r.state !== 'live' || r.instType !== 'SPOT')) continue;
      const base = r.baseAsset ?? r.baseCoin ?? r.baseCcy;
      const quote = r.quoteAsset ?? r.quoteCoin ?? r.quoteCcy;
      const pair = cryptoPair(`crypto:${id}:${base}:${quote}`);
      if (pair && pair.symbol === (r.symbol ?? r.instId)) pairs.push(pair);
    }
    return pairs;
  });
  cache.set(id, { expires: Date.now() + 15 * 60000, promise });
  try { return await promise; } catch (err) { cache.delete(id); throw err; }
}

async function search(keyword, id) {
  if (!Object.hasOwn(venues, id)) throw new Error(L('不支持的现货交易所', 'Unsupported spot exchange'));
  const k = keyword.toUpperCase().replace(/[\s/_-]+/g, '');
  const pairs = (await instruments(id)).filter(p => (p.base + p.quote).includes(k));
  const rank = p => {
    const i = preferredBases.indexOf(p.base);
    return (p.base + p.quote === k ? 0 : p.base === k ? 100 : 200) +
      (p.quote === 'USDT' ? 0 : p.quote === 'USDC' ? 20 : 40) + (i === -1 ? 10 : i);
  };
  return pairs.sort((a, b) => rank(a) - rank(b) || a.symbol.localeCompare(b.symbol)).slice(0, 30).map(p => ({
    secid: p.secid, market: 'CRYPTO', name: `${p.base}/${p.quote}`, code: `${p.base}/${p.quote}`, typeName: `${venues[id].label} Spot`,
  }));
}

function precision(value) {
  const fraction = String(value ?? '').split('.')[1] || '';
  return Math.min(12, Math.max(2, fraction.replace(/0+$/, '').length));
}

function parseQuote(p, row, serverTime) {
  const last = row.lastPrice ?? row.last;
  const price = num(last), open = num(row.openPrice ?? row.prevPrice24h ?? row.open24h);
  const change = price !== null && open > 0 ? price - open : null;
  return {
    secid: p.secid, market: 'CRYPTO', code: `${p.base}/${p.quote}`, name: `${p.base}/${p.quote}`, source: p.exchange,
    price, precision: precision(last), open, preClose: open, change, pct: change === null ? null : change / open * 100,
    high: num(row.highPrice ?? row.highPrice24h ?? row.high24h), low: num(row.lowPrice ?? row.lowPrice24h ?? row.low24h),
    volume: num(row.volume ?? row.volume24h ?? row.vol24h), amount: num(row.quoteVolume ?? row.turnover24h ?? row.volCcy24h),
    time: num(row.closeTime ?? row.ts ?? serverTime),
  };
}

async function quotes(id, pairs) {
  const symbols = pairs.map(p => p.symbol);
  const params = id === 'binance' ? { symbols: JSON.stringify(symbols) } : id === 'bybit'
    ? { category: 'spot', ...(symbols.length === 1 ? { symbol: symbols[0] } : {}) } : { instType: 'SPOT' };
  const { rows, time } = await request(id, venues[id].ticker, params);
  const bySymbol = new Map(rows.map(row => [row.symbol ?? row.instId, row]));
  const data = pairs.filter(p => bySymbol.has(p.symbol)).map(p => parseQuote(p, bySymbol.get(p.symbol), time));
  if (!data.length) throw new Error(`${venues[id].label}: ${L('暂无报价', 'No quotes available')}`);
  return data;
}

// Binance returns oldest first, Bybit and OKX newest first. OKX caps each page at 300.
async function candles(p, period, limit) {
  const id = p.exchange, v = venues[id];
  const interval = v.intervals[['intraday', 'day', 'week', 'month'].indexOf(period)];
  const byTime = new Map();
  let after;
  while (byTime.size < limit) {
    const n = id === 'okx' ? Math.min(300, limit - byTime.size) : limit;
    const params = id === 'binance' ? { symbol: p.symbol, interval, limit: n } : id === 'bybit'
      ? { category: 'spot', symbol: p.symbol, interval, limit: n } : { instId: p.symbol, bar: interval, limit: n, ...(after ? { after } : {}) };
    const { rows } = await request(id, v.bars, params);
    const previousSize = byTime.size;
    for (const row of rows) {
      if (!Array.isArray(row)) continue;
      const [ts, o, h, l, c, vol] = row, time = num(ts);
      if (!(time > 0) || time >= 8.64e15 || !(num(c) > 0)) continue;
      byTime.set(time, { time, open: num(o), high: num(h), low: num(l), close: num(c), volume: num(vol), precision: precision(c) });
    }
    if (id !== 'okx' || byTime.size === previousSize || rows.length < n) break;
    after = Math.min(...byTime.keys());
  }
  if (!byTime.size) throw new Error(`${v.label}: ${L('暂无 K 线数据', 'No candles available')}`);
  return [...byTime.values()].sort((a, b) => a.time - b.time).slice(-limit);
}

async function kline(p, period, limit) {
  const rows = await candles(p, period, limit);
  return { secid: p.secid, market: 'CRYPTO', precision: Math.max(...rows.map(r => r.precision)),
    bars: rows.map(({ time, precision: _, ...bar }) => ({ ...bar, date: new Date(time).toISOString().slice(0, 10) })) };
}

async function trends(p) {
  const rows = await candles(p, 'intraday', 288);
  const date = new Date(rows.at(-1).time).toISOString().slice(0, 10);
  const day = rows.filter(r => new Date(r.time).toISOString().startsWith(date));
  return { secid: p.secid, market: 'CRYPTO', date, precision: Math.max(...day.map(r => r.precision)), preClose: day[0].open,
    points: day.map(r => ({ t: new Date(r.time).toISOString().slice(11, 16), price: r.close, volume: r.volume, avg: null })) };
}

module.exports = { search, quotes, trends, kline };
