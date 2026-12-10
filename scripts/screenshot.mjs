// 截图：用打包后的界面启动 Electron，等待渲染后保存窗口截图。
// 用法：node scripts/screenshot.mjs [输出文件] [查询参数] [等待毫秒]
//   例：node scripts/screenshot.mjs docs/screenshot.png "" 8000
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';

const require = createRequire(import.meta.url);
const electronPath = require('electron');

const out = resolve(process.argv[2] || 'screenshot.png');
const query = process.argv[3] || '';
const delay = process.argv[4] || '8000';

const env = {
  // 默认使用临时的独立数据目录，不影响真实使用的数据；设置 PELICAN_USER_DATA 可覆盖
  PELICAN_USER_DATA: join(tmpdir(), 'pelican-exchange-screenshot'),
  ...process.env,
  PELICAN_SCREENSHOT: out,
  PELICAN_QUERY: query,
  PELICAN_SCREENSHOT_DELAY: delay,
};
// 某些宿主环境（如编辑器插件）会设置它，导致 Electron 以纯 Node 方式运行
delete env.ELECTRON_RUN_AS_NODE;

const child = spawn(electronPath, ['.'], { stdio: 'inherit', env });
child.on('exit', (code) => process.exit(code ?? 0));
