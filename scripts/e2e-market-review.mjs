// Live smoke test: node scripts/e2e-market-review.mjs [path to unpacked or portable EXE]
import { spawnSync } from 'node:child_process';
import { mkdtempSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const exe = process.argv[2] ? resolve(process.argv[2]) : createRequire(import.meta.url)('electron');
const dir = mkdtempSync(join(tmpdir(), 'tick-market-review-'));
const screenshot = join(dir, 'review.png');
// Throw in the renderer on failure: main won't write the completion screenshot.
const check = (test, name) => ({ eval: `(() => { if (!(${test})) throw Error(${JSON.stringify(name)}); return ${JSON.stringify(name)} })()` });
const waitFor = test => ({ eval: `new Promise((ok, fail) => { const start = Date.now(); const t = setInterval(() => { if (${test}) { clearInterval(t); ok(true) } else if (Date.now()-start>30000) { clearInterval(t); fail(Error('Timed out: ' + ${JSON.stringify(test)})) } }, 100) })` });
const remove = '.lg-pane .lg-remove';
const results = `[...document.querySelectorAll('.search-results .exchange-badge')].map(x=>x.dataset.exchange)`;
const actions = [
  check(`!/(腾讯|东财|东方财富|Tencent|EastMoney)/i.test(document.querySelector('.settings').textContent)`, 'Settings omit provider names'),
  { key: 'Escape' },
  { click: '.watch .search input' }, { type: 'BTC' },
  waitFor(`${results}.includes('binance') && ${results}.includes('bybit') && ${results}.includes('okx')`),
  check(`${results}.slice(0,3).join(',')==='binance,bybit,okx'`, 'BTC search shows three exchange badges, Binance first'),
  { click: '.search-results [data-exchange=binance]' },
  waitFor(`document.querySelector('.chart-title [data-exchange=binance]') && document.querySelector('.chart-price .big')?.textContent !== '--' && document.querySelector('.lg-remove')`),
  check(`document.querySelector('.chart-title').textContent.includes('BTC/USDT')`, 'Binance pair opens in the chart'),
  { move: '.chart-title' },
  check(`getComputedStyle(document.querySelector('${remove}')).opacity==='0'`, 'Remove hidden at rest'),
  { move: '.lg-pane .lg-name', wait: 700 },
  { move: '.lg-pane .lg-name' },
  waitFor(`getComputedStyle(document.querySelector('${remove}')).opacity==='1'`),
  check(`getComputedStyle(document.querySelector('${remove}')).opacity==='1'`, 'Remove visible on hover'),
  { click: remove },
  check(`!window.__chart.getIndicators().some(i=>i.name==='MA') && ['VOL','MACD'].every(n=>window.__chart.getIndicators().some(i=>i.name===n))`, 'Only MA removed'),
  check(`JSON.parse(localStorage.getItem('pelican:indicators')).main.length===0`, 'Removal persisted'),
];
const env = { ...process.env, PELICAN_USER_DATA: dir, PELICAN_SCREENSHOT: screenshot, PELICAN_QUERY: `debug=1&open=settings&seed=${encodeURIComponent(JSON.stringify({chartView:'day'}))}`, PELICAN_ACTIONS: JSON.stringify(actions), PELICAN_SCREENSHOT_DELAY:'500' };
delete env.ELECTRON_RUN_AS_NODE;
try {
  const p = spawnSync(exe, process.argv[2] ? [] : ['.'], { env, encoding:'utf8', timeout:120000 });
  console.log(p.stdout, p.stderr); if (p.error) throw p.error;
  assert.equal(p.status, 0); assert.ok(existsSync(screenshot), 'review actions completed');
} finally { rmSync(dir, {recursive:true, force:true, maxRetries:3}); }
