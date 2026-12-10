'use strict';
/**
 * 日历用的“财报日”数据（非官方公开接口，可能变化）：
 * - A 股：东方财富「定期报告预约披露」，有预约就用预约日期；没有就按去年同类报告的披露日推算（标“预计”）；
 * - 美股：Nasdaq 的下一次财报日；拿不到时按一年前同季度的发布日 +52 周推算（标“预计”）；
 * - 港股、指数：暂不支持。
 */
const { getJson } = require('./http.cjs');
const { assertSecid, marketOfSecid, INDEX_MAP } = require('./symbols.cjs');
const { L, getLang } = require('./i18n.cjs');

const TTL = 12 * 3600 * 1000;
const cache = new Map();

const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const todayStr = () => {
  // 以北京时间为准
  const d = new Date(Date.now() + 8 * 3600 * 1000);
  return ymd(d);
};
function addDays(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return ymd(new Date(Date.UTC(y, m - 1, d) + days * 86400000));
}
/** 周末顺延到周一 */
function weekdayOf(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}
function toWeekday(dateStr) {
  const w = weekdayOf(dateStr);
  if (w === 6) return addDays(dateStr, 2);
  if (w === 0) return addDays(dateStr, 1);
  return dateStr;
}

const REPORT_KIND = {
  1: () => L('一季报', 'Q1 Report'),
  2: () => L('半年报', 'Interim Report'),
  3: () => L('三季报', 'Q3 Report'),
  4: () => L('年报', 'Annual Report'),
};

function reportLabel(r) {
  if (getLang() === 'en') {
    const kind = REPORT_KIND[Number(r.REPORT_TYPE)];
    const yr = r.REPORT_YEAR ? `${r.REPORT_YEAR} ` : '';
    return kind ? `${yr}${kind()}` : 'Earnings';
  }
  return r.REPORT_TYPE_NAME || '';
}

async function earningsA(secid, displayName) {
  const code = secid.split('.')[1];
  const url =
    'https://datacenter-web.eastmoney.com/api/data/v1/get?reportName=RPT_PUBLIC_BS_APPOIN' +
    '&columns=SECURITY_CODE,SECURITY_NAME_ABBR,REPORT_TYPE,REPORT_YEAR,REPORT_DATE,APPOINT_PUBLISH_DATE,ACTUAL_PUBLISH_DATE,IS_PUBLISH,REPORT_TYPE_NAME' +
    `&filter=(SECURITY_CODE%3D%22${encodeURIComponent(code)}%22)&sortColumns=REPORT_DATE&sortTypes=-1&pageSize=8`;
  const json = await getJson(url, { referer: 'https://data.eastmoney.com/' });
  const rows = (json && json.result && json.result.data) || [];
  if (!rows.length) return [];
  const today = todayStr();
  const out = [];
  const name = getLang() === 'en' && displayName ? displayName : rows[0].SECURITY_NAME_ABBR;
  // 1) 已经有预约、还没披露的
  for (const r of rows) {
    const appoint = String(r.APPOINT_PUBLISH_DATE || '').slice(0, 10);
    if (r.IS_PUBLISH !== '1' && appoint && appoint >= today) {
      out.push({
        secid,
        name,
        date: appoint,
        title: `${name} ${reportLabel(r)}`.trim(),
        estimated: false,
        note: L('交易所预约披露日', 'Scheduled exchange filing date'),
      });
    }
  }
  if (out.length) return out;
  // 2) 推算下一份报告：最近一份已披露报告的下一类，按去年同类报告的披露日 +364 天
  const last = rows.find((r) => r.IS_PUBLISH === '1');
  if (!last) return [];
  const nextType = (Number(last.REPORT_TYPE) % 4) + 1;
  const nextYear = nextType === 4 ? Number(last.REPORT_YEAR) : nextType === 1 ? Number(last.REPORT_YEAR) + 1 : Number(last.REPORT_YEAR);
  const prev = rows.find((r) => Number(r.REPORT_TYPE) === nextType && r.ACTUAL_PUBLISH_DATE);
  if (!prev) return [];
  let date = toWeekday(addDays(String(prev.ACTUAL_PUBLISH_DATE).slice(0, 10), 364));
  if (date < today) return [];
  out.push({
    secid,
    name,
    date,
    title: L(`${name} ${nextYear}年 ${REPORT_KIND[nextType]()}`, `${name} ${nextYear} ${REPORT_KIND[nextType]()}`),
    estimated: true,
    note: L('按去年同期披露日推算，以公司预约为准', 'Estimated from last year; subject to official filing schedule'),
  });
  return out;
}

function parseUsDate(s) {
  // "11/17/2026"
  const m = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(String(s || ''));
  return m ? `${m[3]}-${pad(m[1])}-${pad(m[2])}` : null;
}
const MONTHS = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };

async function earningsUS(secid, displayName) {
  const sym = secid.split('.')[1].toUpperCase();
  const headers = { referer: 'https://www.nasdaq.com/' };
  const today = todayStr();
  try {
    const j = await getJson(`https://api.nasdaq.com/api/analyst/${encodeURIComponent(sym)}/earnings-date`, headers);
    const text = `${(j && j.data && j.data.announcement) || ''} ${(j && j.data && j.data.reportText) || ''}`;
    const m = /([A-Z][a-z]{2})\w*\.? (\d{1,2}), (\d{4})/.exec(text);
    if (m && MONTHS[m[1]]) {
      const date = `${m[3]}-${pad(MONTHS[m[1]])}-${pad(m[2])}`;
      if (date >= today) {
        return [
          {
            secid,
            name: displayName,
            date,
            title: L(`${displayName} 财报`, `${displayName} Earnings`),
            estimated: false,
            note: L('美东时间（通常盘前或盘后发布）', 'US Eastern Time (typically pre-market or after-hours)'),
          },
        ];
      }
    }
  } catch {
    /* 换下一种方式 */
  }
  const j = await getJson(`https://api.nasdaq.com/api/company/${encodeURIComponent(sym)}/earnings-surprise`, headers);
  const rows = (j && j.data && j.data.earningsSurpriseTable && j.data.earningsSurpriseTable.rows) || [];
  const dates = rows.map((r) => parseUsDate(r.dateReported)).filter(Boolean).sort();
  if (!dates.length) return [];
  // 一年前同季度 +52 周；不行就最近一次 +13 周
  let date = null;
  for (const d of dates) {
    const guess = addDays(d, 364);
    if (guess >= today) {
      date = guess;
      break;
    }
  }
  if (!date) date = addDays(dates[dates.length - 1], 91);
  if (date < today) return [];
  return [
    {
      secid,
      name: displayName,
      date: toWeekday(date),
      title: L(`${displayName} 财报`, `${displayName} Earnings`),
      estimated: true,
      note: L('按往年发布节奏推算，以公司公告为准', 'Estimated from prior cadence; subject to official announcement'),
    },
  ];
}

/**
 * @param {Array<{secid:string,name:string}>} items
 */
async function earnings(items) {
  const list = (Array.isArray(items) ? items : []).slice(0, 40);
  const out = [];
  let failed = 0;
  await Promise.all(
    list.map(async (it) => {
      try {
        const secid = assertSecid(it.secid);
        if (INDEX_MAP[secid] || /^1\.000\d{3}$/.test(secid) || /^0\.399\d{3}$/.test(secid)) return;
        const key = `e:${getLang()}:${secid}`;
        const hit = cache.get(key);
        if (hit && Date.now() - hit.at < TTL) {
          out.push(...hit.value);
          return;
        }
        const market = marketOfSecid(secid);
        const name = String(it.name || secid).slice(0, 30);
        let value = [];
        if (market === 'A') value = await earningsA(secid, name);
        else if (market === 'US') value = await earningsUS(secid, name);
        cache.set(key, { at: Date.now(), value });
        out.push(...value);
      } catch (err) {
        failed += 1;
        console.warn(`[calendar] ${it && it.secid} 财报日获取失败: ${err && err.message}`);
      }
    }),
  );
  return { data: { items: out, failed }, source: null };
}

module.exports = { earnings, _util: { addDays, toWeekday } };
