// 开发模式：启动 Vite 开发服务器，再启动 Electron 加载它（界面改动可热更新）
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const require = createRequire(import.meta.url);
const electronPath = require('electron');

const server = await createServer({ configFile: new URL('../vite.config.ts', import.meta.url).pathname.replace(/^\/(\w:)/, '$1') });
await server.listen();
const url = server.resolvedUrls?.local?.[0] ?? 'http://localhost:5317/';
console.log(`[dev] vite ready at ${url}`);

const env = { ...process.env, VITE_DEV_SERVER_URL: url };
// 某些宿主环境（如编辑器插件）会设置它，导致 Electron 以纯 Node 方式运行
delete env.ELECTRON_RUN_AS_NODE;

const child = spawn(electronPath, ['.'], { stdio: 'inherit', env });
child.on('exit', async (code) => {
  await server.close();
  process.exit(code ?? 0);
});
