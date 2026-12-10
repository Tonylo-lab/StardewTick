'use strict';

const { L } = require('./i18n.cjs');

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const TIMEOUT_MS = 10000;

/**
 * 发起 GET 请求，返回文本。
 * @param {string} url
 * @param {{ referer?: string, encoding?: string }} [opts]
 */
async function getText(url, opts = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': UA, ...(opts.referer ? { Referer: opts.referer } : {}) },
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    return new TextDecoder(opts.encoding || 'utf-8').decode(buf);
  } catch (err) {
    if (err && err.name === 'AbortError') throw new Error(L('请求超时', 'Request timed out'));
    const code = err && err.cause && err.cause.code;
    if (code) throw new Error(L(`网络错误 ${code}`, `Network error ${code}`));
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function getJson(url, opts) {
  const text = await getText(url, opts);
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(L('返回数据格式异常', 'Invalid response format'));
  }
}

/** 接口里停牌/无数据时常返回 "-" 或空串，统一转为 null */
function num(v) {
  if (v === null || v === undefined || v === '-' || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** 价格字符串的小数位数，用于决定显示精度 */
function decimalsOf(s, fallback = 2) {
  const m = /\.(\d+)$/.exec(String(s ?? ''));
  return m ? Math.min(4, m[1].length) : fallback;
}

/**
 * 把某个时区的本地时间转换成 UTC 毫秒时间戳。
 * 例如美股接口给出的是纽约时间，需要考虑夏令时。
 */
function zonedToUtc(y, mo, d, h, mi, s, timeZone) {
  const guess = Date.UTC(y, mo - 1, d, h, mi, s);
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const offsetAt = (ts) => {
    const p = Object.fromEntries(fmt.formatToParts(new Date(ts)).map((x) => [x.type, x.value]));
    const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
    return asUtc - ts;
  };
  let ts = guess - offsetAt(guess);
  ts = guess - offsetAt(ts);
  return ts;
}

module.exports = { getText, getJson, num, decimalsOf, zonedToUtc };
