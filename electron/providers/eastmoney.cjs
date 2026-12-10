'use strict';
/**
 * 东方财富公开网页行情接口。
 * 非官方开放 API，字段与可用性可能变化；高频请求可能被临时限流。
 */
const { getJson, num } = require('../http.cjs');
const { SECID_RE, INDEX_MAP, assertSecid, marketOfSecid } = require('../symbols.cjs');
const { L } = require('../i18n.cjs');

const REFERER = 'https://quote.eastmoney.com/';
const SEARCH_TOKEN = 'D43BF722C8E33BDC906FB84D85E326E8';

/** A 股成交量单位是“手”，统一换算为“股” */
function volumeToShares(market, v) {
  if (v === null) return null;
  return market === 'A' ? v * 100 : v;
}

async function search(keyword) {
  const kw = String(keyword || '').trim().slice(0, 32);
  if (!kw) return [];
  const url =
    'https://searchapi.eastmoney.com/api/suggest/get?type=14&count=30' +
    `&token=${SEARCH_TOKEN}&input=${encodeURIComponent(kw)}`;
  const json = await getJson(url, { referer: REFERER });
  const rows = (json && json.QuotationCodeTable && json.QuotationCodeTable.Data) || [];
  const out = [];
  for (const r of rows) {
    const secid = r.QuoteID;
    if (!secid || !SECID_RE.test(secid)) continue;
    const market = marketOfSecid(secid);
    if (!market) continue;
    out.push({ secid, code: r.Code, name: r.Name, market, typeName: r.SecurityTypeName || '' });
  }
  return out;
}

const QUOTE_FIELDS = 'f1,f2,f3,f4,f5,f6,f12,f13,f14,f15,f16,f17,f18,f124';

async function quotes(secids) {
  if (secids.length === 0) return [];
  const url =
    'https://push2.eastmoney.com/api/qt/ulist.np/get?fltt=2&invt=2' +
    `&fields=${QUOTE_FIELDS}&secids=${secids.join(',')}`;
  const json = await getJson(url, { referer: REFERER });
  const diff = (json && json.data && json.data.diff) || [];
  return diff.map((d) => {
    const secid = `${d.f13}.${d.f12}`;
    const market = marketOfSecid(secid);
    return {
      secid,
      code: String(d.f12),
      name: INDEX_MAP[secid] ? INDEX_MAP[secid].name : String(d.f14),
      ...(INDEX_MAP[secid]?.nameEn ? { nameEn: INDEX_MAP[secid].nameEn } : {}),
      market,
      precision: num(d.f1) ?? 2,
      price: num(d.f2),
      pct: num(d.f3),
      change: num(d.f4),
      volume: volumeToShares(market, num(d.f5)),
      amount: num(d.f6),
      high: num(d.f15),
      low: num(d.f16),
      open: num(d.f17),
      preClose: num(d.f18),
      time: num(d.f124) ? num(d.f124) * 1000 : null,
    };
  });
}

async function trends(secid) {
  assertSecid(secid);
  const market = marketOfSecid(secid);
  const url =
    'https://push2his.eastmoney.com/api/qt/stock/trends2/get?ndays=1&iscr=0' +
    '&fields1=f1,f2,f3,f4,f5,f6,f7,f8,f9,f10,f11,f12,f13' +
    `&fields2=f51,f52,f53,f54,f55,f56,f57,f58&secid=${secid}`;
  const json = await getJson(url, { referer: REFERER });
  const d = json && json.data;
  if (!d) throw new Error(L('暂无分时数据', 'No intraday data available'));
  let date = null;
  const points = (d.trends || []).map((line) => {
    const p = line.split(',');
    const [day, hm] = p[0].split(' ');
    date = day;
    return {
      t: hm,
      price: num(p[2]),
      volume: volumeToShares(market, num(p[5])),
      avg: num(p[7]),
    };
  });
  return {
    secid,
    market,
    date,
    preClose: num(d.preClose) ?? num(d.prePrice),
    precision: num(d.decimal) ?? 2,
    points,
  };
}

const KLT = { day: 101, week: 102, month: 103 };

async function kline(secid, period, limit) {
  assertSecid(secid);
  const market = marketOfSecid(secid);
  const url =
    'https://push2his.eastmoney.com/api/qt/stock/kline/get?fqt=1&end=20500101' +
    '&fields1=f1,f2,f3,f4,f5,f6&fields2=f51,f52,f53,f54,f55,f56,f57' +
    `&klt=${KLT[period]}&lmt=${limit}&secid=${secid}`;
  const json = await getJson(url, { referer: REFERER });
  const d = json && json.data;
  if (!d) throw new Error(L('暂无 K 线数据', 'No K-line data available'));
  const bars = (d.klines || []).map((line) => {
    const p = line.split(',');
    return {
      date: p[0],
      open: num(p[1]),
      close: num(p[2]),
      high: num(p[3]),
      low: num(p[4]),
      volume: volumeToShares(market, num(p[5])),
    };
  });
  return { secid, market, precision: num(d.decimal) ?? 2, bars };
}

module.exports = { id: 'eastmoney', label: '东方财富', search, quotes, trends, kline };
