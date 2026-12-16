'use strict';
/**
 * 行情服务：在多个数据源之间自动切换。
 *
 * - 默认先用腾讯（对频繁刷新更宽容），失败后切到东方财富；
 * - 某个数据源失败后会“冷却”一段时间，期间优先使用其它数据源；
 * - 搜索先用东方财富（支持拼音首字母），失败再用腾讯。
 */
const { assertSecid, cryptoPair } = require('./symbols.cjs');
const tencent = require('./providers/tencent.cjs');
const eastmoney = require('./providers/eastmoney.cjs');
const crypto = require('./providers/crypto.cjs');
const { sanitizeQuote, sanitizeTrends, sanitizeKline } = require('./sanitize.cjs');
const { L } = require('./i18n.cjs');

const PROVIDERS = { tencent, eastmoney };
const COOLDOWN_MS = 60 * 1000;
const PERIODS = new Set(['day', 'week', 'month']);

/** @type {'auto'|'tencent'|'eastmoney'} */
let preference = 'auto';
const coolingUntil = { tencent: 0, eastmoney: 0 };
const cache = new Map();

function setPreference(p) {
  if (p === 'auto' || PROVIDERS[p]) preference = p;
  return preference;
}

function orderFor(kind) {
  if (preference !== 'auto') {
    const other = preference === 'tencent' ? 'eastmoney' : 'tencent';
    return [preference, other];
  }
  return kind === 'search' ? ['eastmoney', 'tencent'] : ['tencent', 'eastmoney'];
}

async function run(kind, fn) {
  const order = orderFor(kind);
  const now = Date.now();
  const ready = order.filter((id) => coolingUntil[id] <= now);
  const tryList = ready.length ? ready : order;
  let lastErr = null;
  for (const id of tryList) {
    try {
      const data = await fn(PROVIDERS[id]);
      coolingUntil[id] = 0;
      return { data, source: id };
    } catch (err) {
      lastErr = err;
      coolingUntil[id] = Date.now() + COOLDOWN_MS;
      console.warn(`[market] ${id} ${kind} 失败: ${err && err.message}`);
    }
  }
  throw lastErr || new Error(L('所有数据源都不可用', 'All market data sources unavailable'));
}

async function cached(key, ttl, producer) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttl) return hit.value;
  const value = await producer();
  cache.set(key, { at: Date.now(), value });
  if (cache.size > 200) cache.delete(cache.keys().next().value);
  return value;
}

function rankSearch(list, kw) {
  const k = kw.toUpperCase();
  const score = (r) =>
    (r.code.toUpperCase() === k ? 0 : 10) +
    (r.name.includes(kw) ? 0 : 1) +
    (/指数/.test(r.typeName) ? 1 : 0) +
    // 港股权证/牛熊证代码段，排后面
    (r.market === 'HK' && /^[1-9]\d{4}$/.test(r.code) && !/^(0|8)/.test(r.code) ? 5 : 0);
  return list
    .map((r, i) => ({ r, s: score(r) * 100 + i }))
    .sort((a, b) => a.s - b.s)
    .map((x) => x.r);
}

async function search(keyword, exchange) {
  const kw = String(keyword || '').trim().slice(0, 32);
  if (exchange != null) return { data: await crypto.search(kw, exchange), source: exchange };
  if (!kw) return { data: [], source: null };
  return cached(`s:${kw}`, 10 * 60 * 1000, async () => {
    const res = await run('search', async (p) => {
      const list = await p.search(kw);
      if (list.length === 0 && p.id === 'eastmoney') throw new Error(L('无结果，换一个数据源试试', 'No results, trying fallback source'));
      return list;
    });
    const seen = new Set();
    const unique = res.data.filter((r) => !seen.has(r.secid) && seen.add(r.secid));
    return { data: rankSearch(unique, kw).slice(0, 15), source: res.source };
  });
}

async function quotes(secids) {
  const list = [...new Set((Array.isArray(secids) ? secids : []).map(assertSecid))].slice(0, 100);
  if (list.length === 0) return { data: [], source: null };
  const stocks = [], groups = new Map();
  for (const secid of list) {
    const pair = cryptoPair(secid);
    if (!pair) { stocks.push(secid); continue; }
    if (!groups.has(pair.exchange)) groups.set(pair.exchange, []);
    groups.get(pair.exchange).push(pair);
  }
  const tasks = [...groups].map(async ([source, pairs]) => ({ source, data: await crypto.quotes(source, pairs) }));
  if (stocks.length) tasks.push(run('quotes', p => p.quotes(stocks)));
  // An unreachable crypto venue must not discard quotes from the other markets.
  const settled = await Promise.allSettled(tasks);
  const ok = settled.filter(r => r.status === 'fulfilled').map(r => r.value);
  if (!ok.length) throw settled[0].reason;
  const byId = new Map(ok.flatMap(r => r.data.map(q => [q.secid, sanitizeQuote({ ...q, source: r.source })])));
  return { data: list.filter(id => byId.has(id)).map(id => byId.get(id)), source: tasks.length === 1 ? ok[0].source : null };
}

async function trends(secid) {
  assertSecid(secid);
  return cached(`t:${secid}`, 4000, async () => {
    const pair = cryptoPair(secid);
    const res = pair ? { data: await crypto.trends(pair), source: pair.exchange } : await run('trends', (p) => p.trends(secid));
    return { ...res, data: sanitizeTrends(res.data) };
  });
}

async function kline(secid, period = 'day', limit = 400) {
  assertSecid(secid);
  const per = PERIODS.has(period) ? period : 'day';
  const lmt = Math.max(10, Math.min(800, Math.floor(Number(limit) || 400)));
  return cached(`k:${secid}:${per}:${lmt}`, 20000, async () => {
    const pair = cryptoPair(secid);
    const res = pair ? { data: await crypto.kline(pair, per, lmt), source: pair.exchange } : await run('kline', (p) => p.kline(secid, per, lmt));
    return { ...res, data: sanitizeKline(res.data) };
  });
}

module.exports = { search, quotes, trends, kline, setPreference };
