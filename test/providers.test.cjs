'use strict';
// 离线单元测试：只测试解析逻辑，不访问网络。运行：pnpm test
const test = require('node:test');
const assert = require('node:assert/strict');
const { _parse } = require('../electron/providers/tencent.cjs');
const symbols = require('../electron/symbols.cjs');
const { zonedToUtc, decimalsOf, num } = require('../electron/http.cjs');

test('secid 与腾讯代码互相转换', () => {
  assert.equal(symbols.toTencent('1.600519'), 'sh600519');
  assert.equal(symbols.toTencent('0.000001'), 'sz000001');
  assert.equal(symbols.toTencent('0.920000'), 'bj920000');
  assert.equal(symbols.toTencent('116.00700'), 'hk00700');
  assert.equal(symbols.toTencent('105.AAPL'), 'usAAPL');
  assert.equal(symbols.toTencent('105.AAPL', true), 'usAAPL.OQ');
  assert.equal(symbols.toTencent('106.BABA', true), 'usBABA.N');
  assert.equal(symbols.toTencent('100.HSI'), 'hkHSI');
  assert.equal(symbols.fromTencentHint('us', 'tme.n'), '106.TME');
  assert.equal(symbols.fromTencentHint('hk', '00700'), '116.00700');
  assert.equal(symbols.fromTencentHint('us', 'tcehy.ps'), null);
});

test('拒绝非法或不支持的代码', () => {
  assert.throws(() => symbols.assertSecid('1.600519,evil'));
  assert.throws(() => symbols.assertSecid('../etc'));
  assert.throws(() => symbols.assertSecid('100.UNKNOWN'));
  assert.equal(symbols.assertSecid('100.NDX'), '100.NDX');
});

test('时区换算：纽约时间考虑夏令时', () => {
  // 冬令时 UTC-5
  assert.equal(
    new Date(zonedToUtc(2026, 12, 8, 16, 0, 1, 'America/New_York')).toISOString(),
    '2026-12-08T21:00:01.000Z',
  );
  // 夏令时 UTC-4
  assert.equal(
    new Date(zonedToUtc(2026, 7, 1, 9, 30, 0, 'America/New_York')).toISOString(),
    '2026-07-01T13:30:00.000Z',
  );
  assert.equal(
    new Date(zonedToUtc(2026, 12, 9, 15, 0, 0, 'Asia/Shanghai')).toISOString(),
    '2026-12-09T07:00:00.000Z',
  );
});

test('数字工具', () => {
  assert.equal(num('-'), null);
  assert.equal(num('1.5'), 1.5);
  assert.equal(decimalsOf('347.600'), 3);
  assert.equal(decimalsOf('1523.00'), 2);
  assert.equal(decimalsOf('12'), 2);
});

function fakeQuote(fields) {
  const f = new Array(50).fill('');
  for (const [i, v] of Object.entries(fields)) f[i] = v;
  return f.join('~');
}

test('解析腾讯报价：A 股成交量换算为股，成交额取元', () => {
  const text =
    `v_sh600519="${fakeQuote({ 1: '贵州茅台', 2: '600519', 3: '1523.00', 4: '1502.00', 5: '1510.00', 6: '31394', 30: '20261209161449', 31: '21.00', 32: '1.40', 33: '1529.50', 34: '1503.10', 35: '1523.00/31394/4767744670', 37: '476774' })}";\n` +
    `v_usAAPL="${fakeQuote({ 1: '苹果', 2: 'AAPL.OQ', 3: '354.05', 4: '349.46', 5: '350.63', 6: '38083153', 30: '2026-12-08 16:00:01', 31: '4.59', 32: '1.31', 33: '354.70', 34: '348.16', 37: '13438777665' })}";`;
  const [a, us] = _parse.parseQuotes(text, { sh600519: '1.600519', usAAPL: '105.AAPL' });
  assert.equal(a.secid, '1.600519');
  assert.equal(a.market, 'A');
  assert.equal(a.price, 1523);
  assert.equal(a.volume, 3139400);
  assert.equal(a.amount, 4767744670);
  assert.equal(a.precision, 2);
  assert.equal(new Date(a.time).toISOString(), '2026-12-09T08:14:49.000Z');
  assert.equal(us.market, 'US');
  assert.equal(us.pct, 1.31);
  assert.equal(new Date(us.time).toISOString(), '2026-12-08T21:00:01.000Z');
});

test('解析腾讯报价：停牌价格为 0 时显示为空', () => {
  const text = `v_sz000001="${fakeQuote({ 1: '某股票', 3: '0.00', 4: '10.00', 32: '0.00', 30: '20261209150000' })}";`;
  const [q] = _parse.parseQuotes(text, { sz000001: '0.000001' });
  assert.equal(q.price, null);
  assert.equal(q.pct, null);
});

test('解析腾讯分时：累计量转每分钟量并计算均价', () => {
  const json = {
    data: {
      sh600519: {
        data: { date: '20261209', data: ['0930 1510.00 479 72329000.00', '0931 1510.00 1369 206550075.11'] },
        qt: { sh600519: ['1', '贵州茅台', '600519', '1510.00', '1502.00'] },
      },
    },
  };
  const r = _parse.parseMinute(json, 'sh600519', '1.600519');
  assert.equal(r.date, '2026-12-09');
  assert.equal(r.preClose, 1502);
  assert.equal(r.points.length, 2);
  assert.deepEqual(r.points.map((p) => p.t), ['09:30', '09:31']);
  assert.equal(r.points[1].volume, (1369 - 479) * 100);
  assert.ok(Math.abs(r.points[1].avg - 206550075.11 / 136900) < 1e-9);
});

test('解析腾讯 K 线：优先取前复权数据', () => {
  const json = {
    data: {
      hk00700: {
        qfqday: [['2026-12-09', '346.600', '347.600', '350.400', '344.600', '18319543.000']],
        qt: { hk00700: ['100', '腾讯控股', '00700', '347.600'] },
      },
    },
  };
  const r = _parse.parseKline(json, 'hk00700', '116.00700', 'day');
  assert.equal(r.precision, 3);
  assert.deepEqual(r.bars[0], {
    date: '2026-12-09',
    open: 346.6,
    close: 347.6,
    high: 350.4,
    low: 344.6,
    volume: 18319543,
  });
});

test('数据清洗：开盘时价格为 0 的报价与 K 线不会画出打到 0 的影线', () => {
  const { sanitizeQuote, sanitizeBars, sanitizeTrends } = require('../electron/sanitize.cjs');
  const q = sanitizeQuote({ price: 352.1, preClose: 354.05, change: -1.95, pct: -0.55, high: 0, low: 0, open: 0, volume: 0 });
  assert.equal(q.price, 352.1);
  assert.equal(q.high, null);
  assert.equal(q.low, null);
  assert.equal(q.open, null);
  const z = sanitizeQuote({ price: 0, preClose: 354.05, change: -354.05, pct: -100, high: 353, low: 0, open: 353 });
  assert.equal(z.price, null);
  assert.equal(z.pct, null);
  assert.equal(z.change, null);
  const fixed = sanitizeQuote({ price: 350, preClose: 340, change: 0, pct: 0, high: 345, low: 352 });
  assert.equal(fixed.high, 350);
  assert.equal(fixed.low, 350);
  assert.equal(fixed.change, 10);
  const bars = sanitizeBars([
    { date: '2026-12-09', open: 353.56, close: 352.27, high: 353.85, low: 348.14, volume: 1 },
    { date: '2026-12-10', open: 352.5, close: 351.2, high: 353, low: 0, volume: 2 },
    { date: '2026-12-11', open: 0, close: 0, high: 0, low: 0, volume: 0 },
    { date: '2026-12-12', open: 0, close: 350, high: 0, low: 0, volume: 3 },
  ]);
  assert.equal(bars.length, 3);
  assert.equal(bars[1].low, 351.2);
  assert.equal(bars[1].high, 353);
  assert.deepEqual([bars[2].open, bars[2].high, bars[2].low], [350, 350, 350]);
  const t = sanitizeTrends({ preClose: 10, points: [{ t: '09:30', price: 0, avg: 0, volume: 0 }, { t: '09:31', price: 10.1, avg: 10.05, volume: 5 }] });
  assert.equal(t.points[0].price, null);
  assert.equal(t.points[0].avg, null);
  assert.equal(t.points[1].price, 10.1);
});

test('解析腾讯搜索：跳过权证，解码中文名', () => {
  const text =
    'v_hint="hk~00700~\\u817e\\u8baf\\u63a7\\u80a1~txkg~GP^hk~13005~\\u817e\\u8baf\\u6cd5\\u5174~x~QZ^us~tme.n~\\u817e\\u8baf\\u97f3\\u4e50~txyl~GP^hk~HSI~\\u6052\\u751f\\u6307\\u6570~hszs~ZS"';
  const r = _parse.parseHint(text);
  assert.deepEqual(
    r.map((x) => [x.secid, x.name]),
    [
      ['116.00700', '腾讯控股'],
      ['106.TME', '腾讯音乐'],
      ['100.HSI', '恒生指数'],
    ],
  );
});
