import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';

/**
 * 截图/调试用：?seed={"chartView":"day"} 会在启动前写入本地存储，
 * 方便用脚本截取不同界面状态。正常启动时没有这个参数。
 */
function applySeed() {
  const raw = new URLSearchParams(location.search).get('seed');
  if (!raw) return;
  try {
    for (const [k, v] of Object.entries(JSON.parse(raw) as Record<string, unknown>)) {
      // null 表示删除该键
      if (v === null) localStorage.removeItem(`pelican:${k}`);
      else localStorage.setItem(`pelican:${k}`, JSON.stringify(v));
    }
  } catch {
    /* 忽略格式错误 */
  }
}

async function boot() {
  applySeed();
  // 图表画在 canvas 上，必须等像素字体加载完成，否则会先用系统字体绘制
  try {
    await Promise.race([document.fonts.load('12px FusionPixel', 'StardewTick鹈鹕镇0123'), new Promise((r) => setTimeout(r, 1500))]);
  } catch {
    /* 字体加载失败时退回系统字体 */
  }
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

void boot();
