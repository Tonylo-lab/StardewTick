import { SOURCE_LABELS } from '../lib/api';
import { fmtClock } from '../lib/format';
import { L } from '../lib/i18n';
import type { SourceId } from '../types';

export interface ConnState {
  lastOk: number | null;
  error: string | null;
  source: SourceId | null;
  failures: number;
}

export function StatusBar({ conn, now, refreshSec }: { conn: ConnState; now: number; refreshSec: number }) {
  const stale = conn.lastOk !== null && now - conn.lastOk > Math.max(30, refreshSec * 4) * 1000;
  let cls = 'ok';
  let text: string;
  if (conn.source === 'demo') {
    text = L('演示模式：以下全是虚构的小镇公司和随机生成的价格', 'Demo Mode: Fictional town companies and simulated prices');
    cls = 'demo';
  } else if (conn.error && conn.failures > 0) {
    cls = 'bad';
    text = conn.lastOk
      ? L(
          `连接中断（${conn.error}），正在显示 ${fmtClock(conn.lastOk)} 的数据，稍后自动重试`,
          `Disconnected (${conn.error}), showing data from ${fmtClock(conn.lastOk)}, retrying...`,
        )
      : L(`暂时连不上行情服务器（${conn.error}），稍后自动重试`, `Cannot reach quote server (${conn.error}), retrying...`);
  } else if (conn.lastOk === null) {
    cls = 'wait';
    text = L('正在连接行情服务器……', 'Connecting to quote server...');
  } else {
    cls = stale ? 'wait' : 'ok';
    text = L(
      `已连接 · ${conn.source ? SOURCE_LABELS[conn.source] : ''} · 更新于 ${fmtClock(conn.lastOk)}`,
      `Connected · ${conn.source ? SOURCE_LABELS[conn.source] : ''} · Updated ${fmtClock(conn.lastOk)}`,
    );
  }
  return (
    <footer className="statusbar">
      <span className={`conn conn-${cls}`}>
        <i className="dot" />
        {text}
      </span>
      <span className="disclaimer">
        {L('行情来自公开网页接口，可能有延迟或错误，仅供参考，不构成投资建议', 'Quotes from public web APIs may be delayed; for reference only, not investment advice')}
      </span>
    </footer>
  );
}
