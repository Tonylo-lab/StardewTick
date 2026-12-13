// 端到端测试：Shift 临时测量 + 专注模式只留盘面。
// 在独立的临时数据目录里启动应用，用真实的鼠标/键盘事件操作。
// 运行：pnpm build && node scripts/e2e-measure.mjs [截图输出路径]
// 可选环境变量：
//   PELICAN_E2E_TMP=目录        临时数据放在这里（受限环境里系统 Temp 可能不可写）
//   PELICAN_E2E_NO_SANDBOX=1    在本身已受限的环境里关闭 Chromium 沙箱
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { closeSync, mkdirSync, mkdtempSync, openSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const require = createRequire(import.meta.url);
const electronPath = require('electron');
const tmpRoot = process.env.PELICAN_E2E_TMP || tmpdir();
mkdirSync(tmpRoot, { recursive: true });
const userData = mkdtempSync(join(tmpRoot, 'pelican-measure-'));
const out = resolve(process.argv[2] || join(tmpRoot, 'pelican-measure.png'));
const logFile = join(userData, 'out.log');

const at = (fx, fy) => ['.kline-canvas', fx, fy];
const checks = [];
const expect = (label, js, expected) => checks.push({ label, expected }) && { eval: `'${label}=' + JSON.stringify(${js})` };
const note = (name, js) => ({ eval: `'note:${name}=' + JSON.stringify(${js})` });

const measuring = `document.querySelector('.kline').classList.contains('is-measuring')`;
const shown = `!!document.querySelector('.shift-measure')`;
const label = `(document.querySelector('.shift-measure-label')?.innerText.replace(/\\s+/g, ' ') ?? '')`;
const saved = `JSON.parse(localStorage.getItem('pelican:drawings:1.000001') || '[]').length`;
const range = `JSON.stringify(window.__chart.getVisibleRange())`;

const actions = [
  // 专注模式：没有标题牌、状态栏，图表面板和图表区没有木框
  expect('focus: no plaque', `!!document.querySelector('.plaque, .titlebar')`, false),
  expect('focus: no statusbar', `!!document.querySelector('.statusbar')`, false),
  expect(
    'focus: chart frame removed',
    `['.panel.chart', '.chart-area'].map(s => { const c = getComputedStyle(document.querySelector(s)); return c.borderTopWidth + ' ' + c.borderImageSource })`,
    ['0px none', '0px none'],
  ),
  expect(
    'focus: chart fills window',
    `(() => { const r = document.querySelector('.panel.chart').getBoundingClientRect(); return r.left <= 1 && r.top <= 1 && Math.abs(r.right - innerWidth) <= 1 && Math.abs(r.bottom - innerHeight) <= 1 })()`,
    true,
  ),
  // 普通单击不会开始测量
  { click: at(0.3, 0.25), wait: 300 },
  expect('plain click does not measure', shown, false),
  // Shift + 单击设起点
  { click: at(0.3, 0.3), shift: true, wait: 300 },
  expect('shift-click starts', `[${measuring}, ${shown}]`, [true, true]),
  // 松开后自由移动（不按键）预览终点
  { move: at(0.55, 0.12), wait: 300 },
  expect('free move previews', `/根K线/.test(${label}) && /%/.test(${label})`, true),
  expect('upward readout positive', `${label}.startsWith('+')`, true),
  note('label', label),
  // 再单击定格
  { click: at(0.55, 0.12), wait: 300 },
  expect('second click completes', `[${measuring}, ${shown}]`, [false, true]),
  { eval: `window.__done = ${label}; 'ok'` },
  { move: at(0.8, 0.35), wait: 300 },
  expect('completed readout frozen', `${label} === window.__done`, true),
  expect('not saved as a drawing', `[${saved}, window.__chart.getOverlays().length]`, [0, 0]),
  // Esc 先清测量，不退出专注
  { key: 'Escape', wait: 300 },
  expect('esc clears measurement', shown, false),
  expect('esc kept focus mode', `!!document.querySelector('.layout.is-focus')`, true),
  // 进行中的测量 Esc 直接取消
  { click: at(0.4, 0.3), shift: true, wait: 200 },
  { move: at(0.6, 0.35), wait: 200 },
  { key: 'Escape', wait: 300 },
  expect('esc cancels active', `[${measuring}, ${shown}, !!document.querySelector('.layout.is-focus')]`, [false, false, true]),
  // 定格后再单击别处即清除
  { click: at(0.35, 0.3), shift: true, wait: 200 },
  { move: at(0.65, 0.38), wait: 200 },
  { click: at(0.65, 0.38), wait: 200 },
  expect('downward completed', `${label}.startsWith('-')`, true),
  { click: at(0.2, 0.2), wait: 300 },
  expect('next click clears', shown, false),
  // 测量之后普通拖动仍然平移
  { eval: `window.__r0 = ${range}; 'ok'` },
  { drag: ['.kline-canvas', 0.5, 0.25, 0.75, 0.25], wait: 500 },
  expect('drag still pans', `${range} !== window.__r0`, true),
  // 留一个定格的测量用于截图
  note('pre-final', `[${measuring}, ${shown}]`),
  { click: at(0.25, 0.32), shift: true, wait: 200 },
  note('after-shift', `[${measuring}, ${shown}]`),
  { move: at(0.6, 0.1), wait: 200 },
  { click: at(0.6, 0.1), wait: 300 },
  expect('final measurement shown', `[${measuring}, ${shown}]`, [false, true]),
  { wait: 1000, eval: `'note:before-shot=' + JSON.stringify([${measuring}, ${shown}, ${label}])` },
];

const env = {
  ...process.env,
  PELICAN_USER_DATA: userData,
  PELICAN_SCREENSHOT: out,
  PELICAN_QUERY: `debug=1&open=focus&seed=${encodeURIComponent(JSON.stringify({ chartView: 'day', selected: '1.000001' }))}`,
  PELICAN_SCREENSHOT_DELAY: '7000',
  PELICAN_ACTIONS: JSON.stringify(actions),
};
delete env.ELECTRON_RUN_AS_NODE;

// 输出写到文件而不是管道，受限环境里也能跑
const fd = openSync(logFile, 'w');
const args = ['.', ...(process.env.PELICAN_E2E_NO_SANDBOX ? ['--no-sandbox'] : [])];
const child = spawn(electronPath, args, { env, stdio: ['ignore', fd, fd] });
child.on('exit', () => {
  closeSync(fd);
  const output = readFileSync(logFile, 'utf8');
  rmSync(userData, { recursive: true, force: true });
  let failed = 0;
  for (const c of checks) {
    const m = new RegExp(`\\[eval\\] ${c.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}=(.*)`).exec(output);
    const got = m ? m[1].trim() : '(no output)';
    const ok = got === JSON.stringify(c.expected);
    if (!ok) failed++;
    console.log(`${ok ? '✔' : '✖'} ${c.label}${ok ? '' : `  expected ${JSON.stringify(c.expected)}, got ${got}`}`);
  }
  for (const line of output.split('\n')) if (/\[action\]|\[eval\] note:|Error/.test(line)) console.log(line);
  console.log(`\n${checks.length - failed}/${checks.length} passed · screenshot: ${out}`);
  process.exit(failed ? 1 : 0);
});
