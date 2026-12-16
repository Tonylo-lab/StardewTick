'use strict';
const path = require('node:path');
const fs = require('node:fs');
const { app, BrowserWindow, ipcMain, shell, nativeImage } = require('electron');
const market = require('./market.cjs');
const calendar = require('./calendar.cjs');
const i18n = require('./i18n.cjs');

const DEV_URL = process.env.VITE_DEV_SERVER_URL;
const SCREENSHOT = process.env.PELICAN_SCREENSHOT; // 截图模式：渲染后保存 PNG 并退出
const NORMAL_SIZE = { width: 1200, height: 820, minWidth: 960, minHeight: 640 };
const MINI_SIZE = { width: 340, height: 520, minWidth: 300, minHeight: 360 };

/** @type {BrowserWindow | null} */
let win = null;
let normalBounds = null;
/** 进入迷你模式前窗口是否最大化，退出时恢复 */
let wasMaximized = false;

// 截图/测试时使用独立的数据目录，避免改动用户真实的自选、画图等数据
if (process.env.PELICAN_USER_DATA) {
  app.setPath('userData', process.env.PELICAN_USER_DATA);
}

if (!SCREENSHOT && !app.requestSingleInstanceLock()) {
  app.quit();
}

function iconPath() {
  return path.join(__dirname, 'icon.png');
}

function createWindow() {
  win = new BrowserWindow({
    ...NORMAL_SIZE,
    show: false,
    frame: false,
    backgroundColor: '#2b1a10',
    title: 'StardewTick',
    icon: fs.existsSync(iconPath()) ? nativeImage.createFromPath(iconPath()) : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      // 截图/测试时窗口不显示，需要关闭后台节流，否则动画帧不会执行
      backgroundThrottling: !SCREENSHOT,
    },
  });

  // 外部链接一律用系统浏览器打开，应用内不弹新窗口
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (DEV_URL && url.startsWith(DEV_URL)) return;
    e.preventDefault();
  });

  const query = process.env.PELICAN_QUERY || '';
  if (DEV_URL) {
    win.loadURL(DEV_URL + (query ? `?${query}` : ''));
  } else {
    win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'), {
      search: query || undefined,
    });
  }

  win.once('ready-to-show', () => {
    if (SCREENSHOT) return;
    // 启动即最大化（铺满工作区，不遮任务栏）
    win.maximize();
    win.show();
  });

  if (SCREENSHOT) {
    win.webContents.once('did-finish-load', () => {
      const delay = Number(process.env.PELICAN_SCREENSHOT_DELAY || 6000);
      setTimeout(async () => {
        try {
          await runActions(win.webContents);
          const img = await win.webContents.capturePage();
          fs.writeFileSync(SCREENSHOT, img.toPNG());
          console.log(`[screenshot] saved ${SCREENSHOT}`);
        } catch (err) {
          console.error('[screenshot] failed', err);
          process.exitCode = 1;
        }
        app.quit();
      }, delay);
    });
    win.webContents.on('console-message', (event) => {
      const { level, message } = event;
      if (level === 'error' || level === 'warning') console.log(`[renderer:${level}] ${message}`);
    });
  }

  win.on('closed', () => {
    win = null;
  });
}

/**
 * 截图模式下的自动操作（用于端到端测试）：PELICAN_ACTIONS 为 JSON 数组，例如
 * [{"click":[300,200]},{"key":"Escape"},{"type":"你好"},{"wait":500},{"eval":"document.title"}]
 * 坐标为窗口内的 CSS 像素。
 */
async function runActions(wc) {
  const raw = process.env.PELICAN_ACTIONS;
  if (!raw) return;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (const a of JSON.parse(raw)) {
    if (a.click || a.rclick || a.move) {
      let target = a.click || a.rclick || a.move;
      if (Array.isArray(target) && typeof target[0] === 'string') {
        // [选择器, x 比例, y 比例]：点击元素内的相对位置
        const [sel, fx, fy] = target;
        target = await wc.executeJavaScript(
          `(() => { const r = document.querySelector(${JSON.stringify(sel)})?.getBoundingClientRect(); return r ? [Math.round(r.x + r.width * ${fx}), Math.round(r.y + r.height * ${fy})] : null })()`,
        );
        if (!target) {
          console.log(`[action] selector not found: ${sel}`);
          continue;
        }
      } else if (typeof target === 'string') {
        // CSS 选择器：点击元素中心
        target = await wc.executeJavaScript(
          `(() => { const r = document.querySelector(${JSON.stringify(target)})?.getBoundingClientRect(); return r ? [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)] : null })()`,
        );
        if (!target) {
          console.log(`[action] selector not found: ${a.click || a.rclick || a.move}`);
          continue;
        }
      }
      const [x, y] = target;
      const button = a.rclick ? 'right' : 'left';
      // {"click": ..., "shift": true}：按住 Shift 点击（测试 Shift 临时测量）
      const modifiers = a.shift ? ['shift'] : [];
      // 像真人一样分几步移动过去
      for (let i = 3; i >= 1; i--) {
        wc.sendInputEvent({ type: 'mouseMove', x: x - i * 6, y: y - i * 4, modifiers });
        await sleep(30);
      }
      wc.sendInputEvent({ type: 'mouseMove', x, y, modifiers });
      await sleep(80);
      if (!a.move) {
        wc.sendInputEvent({ type: 'mouseDown', x, y, button, clickCount: 1, modifiers });
        await sleep(40);
        wc.sendInputEvent({ type: 'mouseUp', x, y, button, clickCount: 1, modifiers });
      }
    } else if (a.drag) {
      let coords = a.drag;
      if (!Array.isArray(coords) && coords.from) {
        // { from: 选择器, to: [x, y] }：从元素中心拖到窗口内的绝对坐标
        const start = await wc.executeJavaScript(
          `(() => { const r = document.querySelector(${JSON.stringify(coords.from)})?.getBoundingClientRect(); return r ? [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)] : null })()`,
        );
        if (!start) {
          console.log(`[action] selector not found: ${coords.from}`);
          continue;
        }
        coords = [...start, ...coords.to];
      } else if (typeof coords[0] === 'string') {
        // [选择器, x0 比例, y0 比例, x1 比例, y1 比例]：在元素内的相对位置拖动
        const [sel, fx0, fy0, fx1, fy1] = coords;
        coords = await wc.executeJavaScript(
          `(() => { const r = document.querySelector(${JSON.stringify(sel)})?.getBoundingClientRect(); return r ? [r.x + r.width * ${fx0}, r.y + r.height * ${fy0}, r.x + r.width * ${fx1}, r.y + r.height * ${fy1}].map(Math.round) : null })()`,
        );
        if (!coords) {
          console.log(`[action] selector not found: ${sel}`);
          continue;
        }
      }
      const [x0, y0, x1, y1] = coords;
      const button = a.button || 'left';
      const mod = button === 'middle' ? 'middleButtonDown' : button === 'right' ? 'rightButtonDown' : 'leftButtonDown';
      wc.sendInputEvent({ type: 'mouseMove', x: x0, y: y0 });
      wc.sendInputEvent({ type: 'mouseDown', x: x0, y: y0, button, clickCount: 1 });
      for (let i = 1; i <= 10; i++) {
        await sleep(20);
        wc.sendInputEvent({ type: 'mouseMove', x: x0 + ((x1 - x0) * i) / 10, y: y0 + ((y1 - y0) * i) / 10, button, modifiers: [mod] });
      }
      wc.sendInputEvent({ type: 'mouseUp', x: x1, y: y1, button, clickCount: 1 });
    } else if (a.key) {
      wc.sendInputEvent({ type: 'keyDown', keyCode: a.key });
      // 回车需要额外的 char 事件，表单才会触发提交
      if (a.key === 'Enter') wc.sendInputEvent({ type: 'char', keyCode: '\r' });
      wc.sendInputEvent({ type: 'keyUp', keyCode: a.key });
    } else if (a.type) {
      await wc.insertText(a.type);
    } else if (a.eval) {
      const v = await wc.executeJavaScript(a.eval);
      console.log(`[eval] ${typeof v === 'string' ? v : JSON.stringify(v)}`);
    }
    await sleep(a.wait ?? 250);
  }
}

/** 统一的 IPC 返回格式：{ ok, data, source } 或 { ok:false, error } */
function wrap(fn) {
  return async (_event, ...args) => {
    try {
      const { data, source } = await fn(...args);
      return { ok: true, data, source };
    } catch (err) {
      return { ok: false, error: err && err.message ? err.message : String(err) };
    }
  };
}

ipcMain.handle('market:search', wrap((kw, exchange) => market.search(kw, exchange)));
ipcMain.handle('market:quotes', wrap((ids) => market.quotes(ids)));
ipcMain.handle('market:trends', wrap((id) => market.trends(id)));
ipcMain.handle('market:kline', wrap((id, period, limit) => market.kline(id, period, limit)));
ipcMain.handle('market:set-source', (_e, p) => market.setPreference(p));
ipcMain.handle('calendar:earnings', wrap((items) => calendar.earnings(items)));

ipcMain.on('win:minimize', () => win && win.minimize());
ipcMain.on('win:toggle-maximize', () => {
  if (!win) return;
  if (win.isMaximized()) win.unmaximize();
  else win.maximize();
});
ipcMain.on('win:close', () => win && win.close());

ipcMain.handle('win:set-mini', (_e, mini) => {
  if (!win) return false;
  if (mini) {
    wasMaximized = win.isMaximized();
    if (wasMaximized) win.unmaximize();
    normalBounds = win.getBounds();
    win.setMinimumSize(MINI_SIZE.minWidth, MINI_SIZE.minHeight);
    win.setSize(MINI_SIZE.width, MINI_SIZE.height);
    win.setAlwaysOnTop(true, 'floating');
  } else {
    win.setAlwaysOnTop(false);
    win.setMinimumSize(NORMAL_SIZE.minWidth, NORMAL_SIZE.minHeight);
    if (normalBounds) win.setBounds(normalBounds);
    else win.setSize(NORMAL_SIZE.width, NORMAL_SIZE.height);
    if (wasMaximized) win.maximize();
  }
  return mini;
});
ipcMain.handle('win:always-on-top', (_e, on) => {
  if (!win) return false;
  win.setAlwaysOnTop(on, 'floating');
  return on;
});

ipcMain.on('win:set-zoom', (_e, factor) => {
  if (!win) return;
  const f = [1, 1.25, 1.5, 2].includes(factor) ? factor : 1;
  win.webContents.setZoomFactor(f);
});

ipcMain.on('app:set-language', (_e, lang) => {
  i18n.setLang(lang);
  if (win) win.setTitle(lang === 'en' ? 'StardewTick' : 'StardewTick · 鹈鹕镇交易所');
});

ipcMain.on('open-external', (_e, url) => {
  if (typeof url === 'string' && /^https:\/\//.test(url)) shell.openExternal(url);
});

app.on('second-instance', () => {
  if (win) {
    if (win.isMinimized()) win.restore();
    win.focus();
  }
});

app.whenReady().then(() => {
  if (process.platform === 'win32') app.setAppUserModelId('io.github.tonylo-lab.stardewtick');
  createWindow();
});

app.on('window-all-closed', () => app.quit());
