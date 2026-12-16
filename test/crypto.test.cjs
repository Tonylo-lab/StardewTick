'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { assertSecid, cryptoPair } = require('../electron/symbols.cjs');
const market = require('../electron/market.cjs');

test('现货交易对由交易所、基础币和计价币共同标识', () => {
  assert.equal(cryptoPair('crypto:okx:BTC:USDT').symbol, 'BTC-USDT');
  assert.equal(cryptoPair('crypto:binance:BTC:USDT').symbol, 'BTCUSDT');
  assert.throws(() => assertSecid('crypto:okx:btc:USDT'));
  assert.throws(() => assertSecid('crypto:unknown:BTC:USDT'));
});

test('一个交易所离线时保留其他交易所的报价，不串价', async t => {
  t.mock.method(globalThis, 'fetch', async url => {
    const host = new URL(url).hostname;
    if (host === 'api.bybit.com') throw Error('unavailable');
    return Response.json(host === 'www.okx.com' ? {code:'0',data:[{instId:'BTC-USDT',last:'95.14',open24h:'90',ts:'1776000000000'}]} :
      [{symbol:'BTCUSDT',lastPrice:'92.35',openPrice:'89',closeTime:1776000000000}]);
  });
  const ids = ['binance','bybit','okx'].map(x => `crypto:${x}:BTC:USDT`);
  const r = await market.quotes(ids);
  assert.equal(r.source, null);
  assert.deepEqual(r.data.map(q => [q.secid, q.price]), [[ids[0], 92.35], [ids[2], 95.14]]);
});

test('Bybit 的反序日K转为正序，分时不跨 UTC 日期', async t => {
  const rows = ['2026-12-15T00:05Z','2026-12-15T00:00Z','2026-12-14T23:55Z'].map(d => [String(Date.parse(d)),'8','10','7','9','20']);
  t.mock.method(globalThis, 'fetch', async () => Response.json({retCode:0,result:{list:rows}}));
  const id = 'crypto:bybit:ETH:USDT';
  assert.deepEqual((await market.trends(id)).data.points.map(p => p.t), ['00:00','00:05']);
  assert.equal((await market.kline(id, 'day', 10)).data.bars[0].date, '2026-12-14');
});
