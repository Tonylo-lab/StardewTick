'use strict';
/**
 * 腾讯财经公开网页行情接口。
 * 非官方开放 API，字段与可用性可能变化。
 */
const { getText, getJson, num, decimalsOf, zonedToUtc } = require('../http.cjs');
const { INDEX_MAP, marketOfSecid, toTencent, fromTencentHint } = require('../symbols.cjs');
const { L } = require('../i18n.cjs');

const REFERER = 'https://gu.qq.com/';
const ZONE = { A: 'Asia/Shanghai', HK: 'Asia/Hong_Kong', US: 'America/New_York' };

const TENCENT_INDEX_TO_SECID = Object.fromEntries(
  Object.entries(INDEX_MAP).map(([secid, v]) => [v.tencent.toLowerCase(), secid]),
);

function volumeToShares(market, v) {
  if (v === null) return null;
  return market === 'A' ? v * 100 : v;
}

/** "20261209161449" / "2026/12/09 16:08:43" / "2026-12-08 16:00:01" -> UTC 毫秒 */
function parseQuoteTime(s, market) {
  const m = /(\d{4})\D?(\d{2})\D?(\d{2})\D?(\d{2}):?(\d{2}):?(\d{2})/.exec(String(s || ''));
  if (!m) return null;
  const [, y, mo, d, h, mi, se] = m.map(Number);
  return zonedToUtc(y, mo, d, h, mi, se, ZONE[market] || ZONE.A);
}

/**
 * 解析 qt.gtimg.cn 返回的文本。
 * @param {string} text
 * @param {Record<string,string>} codeToSecid 腾讯代码 -> secid
 */
function parseQuotes(text, codeToSecid) {
  const out = [];
  const re = /v_([A-Za-z0-9._]+)="([^"]*)"/g;
  let m;
  while ((m = re.exec(text))) {
    const secid = codeToSecid[m[1]];
    const f = m[2].split('~');
    if (!secid || f.length < 38) continue;
    const market = marketOfSecid(secid);
    const rawPrice = num(f[3]);
    const price = rawPrice === 0 ? null : rawPrice; // 停牌等情况价格为 0
    let amount = num(f[37]);
    if (market === 'A') {
      const parts = String(f[35] || '').split('/');
      amount = parts.length === 3 ? num(parts[2]) : amount === null ? null : amount * 10000;
    }
    const nameEn = INDEX_MAP[secid] ? INDEX_MAP[secid].nameEn : market !== 'A' && f[46] && /[A-Za-z]/.test(f[46]) ? f[46] : undefined;
    out.push({
      secid,
      code: secid.split('.')[1],
      name: INDEX_MAP[secid] ? INDEX_MAP[secid].name : f[1],
      ...(nameEn ? { nameEn } : {}),
      market,
      precision: decimalsOf(f[3]),
      price,
      pct: price === null ? null : num(f[32]),
      change: price === null ? null : num(f[31]),
      volume: volumeToShares(market, num(f[6])),
      amount,
      high: num(f[33]) || null,
      low: num(f[34]) || null,
      open: num(f[5]) || null,
      preClose: num(f[4]),
      time: parseQuoteTime(f[30], market),
    });
  }
  return out;
}

async function quotes(secids) {
  if (secids.length === 0) return [];
  const codeToSecid = {};
  for (const id of secids) codeToSecid[toTencent(id)] = id;
  const text = await getText(`https://qt.gtimg.cn/q=${Object.keys(codeToSecid).join(',')}`, {
    referer: REFERER,
    encoding: 'gbk',
  });
  if (/v_pv_none_match/.test(text) && !/~/.test(text)) throw new Error(L('腾讯行情未找到该代码', 'Symbol not found on Tencent'));
  return parseQuotes(text, codeToSecid);
}

function fmtDate(yyyymmdd) {
  const s = String(yyyymmdd || '');
  return s.length === 8 ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}` : null;
}

/**
 * 解析分时。腾讯给出的是“累计成交量/累计成交额”，这里换算为每分钟成交量与均价。
 */
function parseMinute(json, code, secid) {
  const market = marketOfSecid(secid);
  const node = json && json.data && json.data[code];
  if (!node || !node.data || !Array.isArray(node.data.data)) throw new Error(L('暂无分时数据', 'No intraday data available'));
  const qt = node.qt && node.qt[code];
  const preClose = qt ? num(qt[4]) : null;
  const unit = market === 'A' ? 100 : 1;
  const isIndex = !!INDEX_MAP[secid] || (qt && /^(ZS)/.test(String(qt[61] || '')));
  let prevCumVol = 0;
  let vwapNum = 0;
  let precision = qt ? decimalsOf(qt[3]) : 2;
  const points = [];
  for (const line of node.data.data) {
    const p = String(line).trim().split(/\s+/);
    if (p.length < 3) continue;
    const t = `${p[0].slice(0, 2)}:${p[0].slice(2, 4)}`;
    const price = num(p[1]);
    const cumVol = num(p[2]) ?? prevCumVol;
    const cumAmount = p.length > 3 ? num(p[3]) : null;
    const vol = Math.max(0, cumVol - prevCumVol);
    prevCumVol = cumVol;
    let avg = null;
    if (cumAmount !== null && cumVol > 0) {
      avg = cumAmount / (cumVol * unit);
    } else if (price !== null && cumVol > 0) {
      vwapNum += price * vol;
      avg = vwapNum / cumVol;
    }
    // 指数或口径不一致时均价没有意义，偏离过大就不画
    if (avg !== null && price && (isIndex || Math.abs(avg / price - 1) > 0.2)) avg = null;
    points.push({ t, price, volume: vol * unit, avg });
  }
  return { secid, market, date: fmtDate(node.data.date), preClose, precision, points };
}

async function trends(secid) {
  const market = marketOfSecid(secid);
  const code = toTencent(secid, true);
  const path = market === 'HK' ? 'hkMinute' : market === 'US' ? 'UsMinute' : 'minute';
  const json = await getJson(
    `https://web.ifzq.gtimg.cn/appstock/app/${path}/query?code=${encodeURIComponent(code)}`,
    { referer: REFERER },
  );
  return parseMinute(json, code, secid);
}

function parseKline(json, code, secid, period) {
  const market = marketOfSecid(secid);
  const node = json && json.data && json.data[code];
  if (!node) throw new Error(L('暂无 K 线数据', 'No K-line data available'));
  const rows = node[`qfq${period}`] || node[period] || [];
  const qt = node.qt && node.qt[code];
  const bars = rows.map((r) => ({
    date: r[0],
    open: num(r[1]),
    close: num(r[2]),
    high: num(r[3]),
    low: num(r[4]),
    volume: volumeToShares(market, num(r[5])),
  }));
  return { secid, market, precision: qt ? decimalsOf(qt[3]) : 2, bars };
}

async function kline(secid, period, limit) {
  const code = toTencent(secid, true);
  const json = await getJson(
    `https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?param=${encodeURIComponent(code)},${period},,,${limit},qfq`,
    { referer: REFERER },
  );
  return parseKline(json, code, secid, period);
}

const TYPE_NAME = {
  A: () => L('A股', 'CN'),
  HK: () => L('港股', 'HK'),
  US: () => L('美股', 'US'),
};

function parseHint(text) {
  const m = /v_hint="([^"]*)"/.exec(text);
  if (!m || m[1] === 'N') return [];
  const out = [];
  for (const item of m[1].split('^')) {
    const [mkt, code, rawName, , type = ''] = item.split('~');
    if (!mkt || !code) continue;
    if (/^(QZ|ZQ|NIUXIONG)/i.test(type)) continue; // 跳过权证、债券、牛熊证
    let secid = TENCENT_INDEX_TO_SECID[`${mkt}${code}`.toLowerCase()] || fromTencentHint(mkt, code);
    if (!secid) continue;
    const market = marketOfSecid(secid);
    if (!market) continue;
    let name = rawName;
    try {
      name = JSON.parse(`"${rawName}"`);
    } catch {
      /* 保留原文 */
    }
    out.push({
      secid,
      code: secid.split('.')[1],
      name,
      market,
      typeName: /^ZS/.test(type) ? L('指数', 'Index') : TYPE_NAME[market](),
    });
  }
  return out;
}

async function search(keyword) {
  const kw = String(keyword || '').trim().slice(0, 32);
  if (!kw) return [];
  const text = await getText(
    `https://smartbox.gtimg.cn/s3/?v=2&t=all&c=1&q=${encodeURIComponent(kw)}`,
    { referer: REFERER },
  );
  return parseHint(text);
}

module.exports = {
  id: 'tencent',
  label: '腾讯财经',
  search,
  quotes,
  trends,
  kline,
  // 供单元测试使用
  _parse: { parseQuotes, parseMinute, parseKline, parseHint, parseQuoteTime },
};
