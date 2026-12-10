'use strict';
/**
 * 行情数据清洗：与数据源无关，所有返回给界面的数据都先过一遍这里。
 *
 * 背景：美股开盘的一段时间里，数据源（尤其是延时行情）偶尔会把“还没有成交”
 * 的字段填成 0——报价的 price/high/low/open 为 0，当天那根 K 线的 low 为 0。
 * 直接画出来就是价格跳到 0、K 线拖着一根打到 0 的长下影线；等收盘后数据源
 * 补齐了数据又恢复正常。股票价格不可能 ≤ 0，这类值一律视为“缺失”。
 */

/** 有效价格：有限的正数，否则 null */
function px(v) {
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null;
}

/** 报价：价格字段 ≤0 视为缺失，并保证 low ≤ price ≤ high */
function sanitizeQuote(q) {
  if (!q) return q;
  const price = px(q.price);
  const preClose = px(q.preClose);
  let high = px(q.high);
  let low = px(q.low);
  const open = px(q.open);
  if (price !== null) {
    if (high !== null && high < price) high = price;
    if (low !== null && low > price) low = price;
  }
  if (high !== null && low !== null && low > high) [low, high] = [high, low];
  let change = price === null ? null : q.change;
  let pct = price === null ? null : q.pct;
  // 数据源给的涨跌与价格明显对不上时，按昨收重新计算
  if (price !== null && preClose !== null) {
    const realChange = price - preClose;
    if (typeof change !== 'number' || !Number.isFinite(change) || Math.abs(change - realChange) > Math.max(0.011, preClose * 0.001)) {
      change = realChange;
      pct = (realChange / preClose) * 100;
    }
  }
  return {
    ...q,
    price,
    preClose,
    high,
    low,
    open,
    change: change ?? null,
    pct: pct ?? null,
    volume: typeof q.volume === 'number' && q.volume >= 0 ? q.volume : null,
  };
}

/**
 * K 线：收盘价无效的整根丢掉；开/高/低无效时用其余价格补齐，
 * 并保证 high ≥ max(open, close)、low ≤ min(open, close)。
 */
function sanitizeBars(bars) {
  const out = [];
  for (const b of bars || []) {
    const close = px(b.close);
    if (close === null || !b.date) continue;
    const open = px(b.open) ?? close;
    let high = px(b.high);
    let low = px(b.low);
    const top = Math.max(open, close);
    const bottom = Math.min(open, close);
    high = high === null ? top : Math.max(high, top);
    low = low === null ? bottom : Math.min(low, bottom);
    out.push({ ...b, open, close, high, low, volume: typeof b.volume === 'number' && b.volume >= 0 ? b.volume : 0 });
  }
  return out;
}

function sanitizeKline(k) {
  if (!k) return k;
  return { ...k, bars: sanitizeBars(k.bars) };
}

/** 分时：价格 ≤0 的点视为缺失（界面会跳过），均价同理 */
function sanitizeTrends(t) {
  if (!t) return t;
  return {
    ...t,
    preClose: px(t.preClose),
    points: (t.points || []).map((p) => ({
      ...p,
      price: px(p.price),
      avg: px(p.avg),
      volume: typeof p.volume === 'number' && p.volume >= 0 ? p.volume : null,
    })),
  };
}

module.exports = { sanitizeQuote, sanitizeBars, sanitizeKline, sanitizeTrends };
