// 端到端测试：在独立的临时数据目录里启动应用，用真实的鼠标/键盘事件测试
// 画图、文字标注、Esc 取消、右键删除、收藏栏、专注模式。
// 运行：pnpm build && node scripts/e2e-drawing.mjs [截图输出路径]
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const require = createRequire(import.meta.url);
const electronPath = require('electron');
const userData = mkdtempSync(join(tmpdir(), 'pelican-e2e-'));
const out = resolve(process.argv[2] || join(tmpdir(), 'pelican-e2e.png'));

const KEY = 'pelican:drawings:1.000001';
const list = `JSON.parse(localStorage.getItem('${KEY}') || '[]')`;
const summary = `${list}.map(d => d.name + (d.extendData ? ':' + d.extendData : '')).join(',')`;
const drawing = `!!document.querySelector('.draw-hint')`;
// K 线图容器内的相对位置；上方约 45% 是主图（价格）区域
const at = (fx, fy) => ['.kline-canvas', fx, fy];

const checks = [];
const expect = (label, js, expected) => checks.push({ label, expected }) && { eval: `'${label}=' + JSON.stringify(${js})` };

const actions = [
  // 1. 趋势线：选工具 → 点两下
  { click: '[data-group=lines] .tb-btn' },
  expect('segment armed', drawing, true),
  { click: at(0.35, 0.18) },
  { click: at(0.6, 0.32), wait: 600 },
  expect('after segment', summary, 'segment'),
  expect('segment tool released', drawing, false),
  // 2. 文字：点一下 → 输入 → 回车
  { click: '[data-group=notes] .tb-btn' },
  { click: at(0.45, 0.1), wait: 500 },
  expect('text prompt shown', `!!document.querySelector('.text-prompt')`, true),
  { click: '.text-prompt input' },
  { type: '像素小镇' },
  { key: 'Enter', wait: 600 },
  expect('after text', summary, 'segment,pxText:像素小镇'),
  // 2b. 新建文字后直接 Esc：不应留下空标注
  { click: '[data-group=notes] .tb-btn' },
  { click: at(0.8, 0.1), wait: 500 },
  { key: 'Escape', wait: 500 },
  expect('esc on empty text leaves nothing', `[${summary}, !!document.querySelector('.text-prompt')]`, ['segment,pxText:像素小镇', false]),
  // 3. 矩形
  { click: '[data-group=shapes] .tb-btn' },
  { click: at(0.15, 0.12) },
  { click: at(0.25, 0.3), wait: 500 },
  expect('after rect', `${list}.length`, 3),
  // 4. 画到一半按 Esc 取消，不应保存
  { click: '[data-group=lines] .tb-btn' },
  { click: at(0.7, 0.2) },
  { key: 'Escape', wait: 400 },
  expect('esc cancels', `[${list}.length, ${drawing}]`, [3, false]),
  // 5. 右键不再删除画图（点在线段中点）
  { rclick: at(0.475, 0.25), wait: 600 },
  expect('right-click keeps drawing', summary, 'segment,pxText:像素小镇,pxRect'),
  // 6. 按住滚轮（中键）当橡皮：竖着划过线段中点，擦掉趋势线
  expect('indicators before erase', `window.__chart.getIndicators().map(i => i.name).sort().join(',')`, 'MA,MACD,VOL'),
  { drag: ['.kline-canvas', 0.475, 0.14, 0.475, 0.36], button: 'middle', wait: 600 },
  expect('middle-drag erases segment', summary, 'pxText:像素小镇,pxRect'),
  // 6b. 在成交量、MACD 副图上来回擦：指标不应受影响
  { drag: ['.kline-canvas', 0.1, 0.62, 0.9, 0.95], button: 'middle', wait: 400 },
  { drag: ['.kline-canvas', 0.9, 0.62, 0.1, 0.95], button: 'middle', wait: 400 },
  expect('indicators survive eraser', `window.__chart.getIndicators().map(i => i.name).sort().join(',')`, 'MA,MACD,VOL'),
  expect('eraser cursor reset', `document.querySelector('.kline').classList.contains('is-erasing')`, false),
  // 7. 单击矩形选中 → 出现样式栏 → 改成虚线、红色、粗细 3
  { click: at(0.2, 0.21), wait: 500 },
  expect('style bar shown', `!!document.querySelector('.style-bar')`, true),
  // 样式栏不能被收藏浮窗等元素挡住：每个按钮中心点都应该命中按钮自己
  expect(
    'style bar not covered',
    `[...document.querySelectorAll('.style-bar button')].every(b => { const r = b.getBoundingClientRect(); const t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return b === t || b.contains(t); })`,
    true,
  ),
  expect(
    'style bar avoids favbar',
    `(() => { const s = document.querySelector('.style-bar').getBoundingClientRect(), f = document.querySelector('.fav-bar').getBoundingClientRect(); return s.right <= f.left || s.left >= f.right || s.bottom <= f.top || s.top >= f.bottom })()`,
    true,
  ),
  { click: '.style-bar [data-line=dashed]', wait: 300 },
  { click: '.style-bar .style-width:nth-of-type(3)', wait: 300 },
  { click: '.style-bar .style-bar-group .tb-btn', wait: 300 },
  { click: '.style-pop .tb-color:nth-child(2)', wait: 400 },
  expect(
    'rect style saved',
    `(() => { const r = ${list}.find(d => d.name === 'pxRect').styles; return [r.line.style, r.line.color, r.polygon.borderStyle] })()`,
    ['dashed', '#d1372b', 'dashed'],
  ),
  { click: '.style-bar [data-line=dotted]', wait: 400 },
  expect('dotted keeps dash pattern', `(() => { const r = ${list}.find(d => d.name === 'pxRect').styles; return r.line.style === 'dashed' && r.line.dashedValue[0] < r.line.dashedValue[1] })()`, true),
  { key: 'Escape', wait: 300 },
  expect('esc deselects drawing', `!!document.querySelector('.style-bar')`, false),
  // 8. 收藏栏：选择第一个收藏的工具
  expect('favbar buttons', `document.querySelectorAll('.fav-bar .tb-btn').length`, 5),
  { click: '.fav-bar .tb-btn' },
  expect('fav picks tool', drawing, true),
  { key: 'Escape' },
  // 9. 非专注模式：收藏浮窗不能被拖出 K 线盘面
  { drag: { from: '.fav-grip', to: [3, 3] }, wait: 400 },
  expect(
    'favbar stays inside chart (normal)',
    `(() => { const b = document.querySelector('.fav-bar').getBoundingClientRect(), a = document.querySelector('.chart-area').getBoundingClientRect(); return b.left >= a.left - 1 && b.top >= a.top - 1 && b.right <= a.right + 1 && b.bottom <= a.bottom + 1 })()`,
    true,
  ),
  { drag: { from: '.fav-grip', to: [1190, 810] }, wait: 400 },
  expect(
    'favbar stays inside chart (far corner)',
    `(() => { const b = document.querySelector('.fav-bar').getBoundingClientRect(), a = document.querySelector('.chart-area').getBoundingClientRect(); return b.right <= a.right + 1 && b.bottom <= a.bottom + 1 })()`,
    true,
  ),
  // 10. 专注模式：F 进入，浮窗可以拖到窗口任意位置；Esc 退出后又被收回盘面内
  { key: 'F', wait: 500 },
  expect('focus on', `document.querySelector('.layout').classList.contains('is-focus') && getComputedStyle(document.querySelector('.watch')).display === 'none'`, true),
  { drag: { from: '.fav-grip', to: [3, 3] }, wait: 400 },
  expect('favbar free in focus', `(() => { const b = document.querySelector('.fav-bar').getBoundingClientRect(); return b.left < 20 && b.top < 20 })()`, true),
  { key: 'Escape', wait: 600 },
  expect('focus off', `document.querySelector('.layout').classList.contains('is-focus')`, false),
  expect(
    'favbar pulled back into chart',
    `(() => { const b = document.querySelector('.fav-bar').getBoundingClientRect(), a = document.querySelector('.chart-area').getBoundingClientRect(); return b.left >= a.left - 1 && b.top >= a.top - 1 })()`,
    true,
  ),
  // 11. 切到周K 再回日K，画图应仍然在（按股票保存，与周期无关）
  { click: '.chart-toolbar .px-tabs button:nth-child(3)', wait: 1500 },
  { click: '.chart-toolbar .px-tabs button:nth-child(2)', wait: 1500 },
  expect('drawings restored', `window.__chart.getOverlays().filter(o => o.currentStep === -1).length`, 2),
  expect('restored style kept', `window.__chart.getOverlays().find(o => o.name === 'pxRect')?.styles?.line?.style`, 'dashed'),
  // 12. 斐波那契回撤：仅在两点水平区间内绘制，区间外橡皮擦不误删，拖动端点可水平调整区间
  { click: '[data-group=fib] .tb-btn' },
  { click: at(0.38, 0.14) },
  { click: at(0.58, 0.34), wait: 500 },
  expect('fib created', `!!${list}.find(d => d.name === 'fibonacciLine')`, true),
  // 区间外（左侧 fx=0.08）用橡皮竖着划过：不应误删斐波那契
  { drag: ['.kline-canvas', 0.08, 0.1, 0.08, 0.4], button: 'middle', wait: 400 },
  expect('fib survives eraser outside x-range', `!!${list}.find(d => d.name === 'fibonacciLine')`, true),
  // 记下拖动前起止时间戳，再选中并向右拖动终点控制点，确认起点不动、终点右移且水平线宽度随端点更新
  { eval: `(() => { const f = ${list}.find(d => d.name === 'fibonacciLine'); window.__fibT0 = f.points[0].timestamp; window.__fibT1 = f.points[1].timestamp; return 'fib=' + window.__fibT0 + ',' + window.__fibT1; })()` },
  { click: at(0.48, 0.34), wait: 300 },
  { move: at(0.58, 0.34), wait: 250 },
  { drag: ['.kline-canvas', 0.58, 0.34, 0.74, 0.34], wait: 500 },
  expect('fib start anchored', `${list}.find(d => d.name === 'fibonacciLine').points[0].timestamp === window.__fibT0`, true),
  expect('fib end dragged wider', `${list}.find(d => d.name === 'fibonacciLine').points[1].timestamp > window.__fibT1`, true),
  expect(
    'fib lines bounded by points',
    `(() => { const o = window.__chart.getOverlays().find(x => x.name === 'fibonacciLine'); const px = window.__chart.convertToPixel(o.points, { paneId: o.paneId }); const figs = o.createPointFigures({ chart: window.__chart, coordinates: px, overlay: o, bounding: { width: 999, height: 400 }, yAxis: { isInCandle: () => true } }); const levels = figs[1].attrs; const minX = Math.min(px[0].x, px[1].x), maxX = Math.max(px[0].x, px[1].x); return levels.length === 7 && levels.every(l => l.coordinates[0].x === minX && l.coordinates[1].x === maxX); })()`,
    true,
  ),
];

const env = {
  ...process.env,
  PELICAN_USER_DATA: userData,
  PELICAN_SCREENSHOT: out,
  PELICAN_QUERY: `debug=1&seed=${encodeURIComponent(JSON.stringify({ chartView: 'day', selected: '1.000001' }))}`,
  PELICAN_SCREENSHOT_DELAY: '7000',
  PELICAN_ACTIONS: JSON.stringify(actions),
};
delete env.ELECTRON_RUN_AS_NODE;

let output = '';
const child = spawn(electronPath, ['.'], { env });
child.stdout.on('data', (d) => (output += d));
child.stderr.on('data', (d) => (output += d));
child.on('exit', () => {
  rmSync(userData, { recursive: true, force: true });
  let failed = 0;
  for (const c of checks) {
    const m = new RegExp(`\\[eval\\] ${c.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}=(.*)`).exec(output);
    const got = m ? m[1].trim() : '(no output)';
    const ok = got === JSON.stringify(c.expected);
    if (!ok) failed++;
    console.log(`${ok ? '✔' : '✖'} ${c.label}${ok ? '' : `  expected ${JSON.stringify(c.expected)}, got ${got}`}`);
  }
  for (const line of output.split('\n')) if (/\[action\]|Error/.test(line)) console.log(line);
  console.log(`\n${checks.length - failed}/${checks.length} passed · screenshot: ${out}`);
  process.exit(failed ? 1 : 0);
});
