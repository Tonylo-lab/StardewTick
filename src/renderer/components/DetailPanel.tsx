import { useEffect, useState } from 'react';
import { CURRENCY, dirClass, fmtBig, fmtChange, fmtPct, fmtPrice, fmtVolume } from '../lib/format';
import { L } from '../lib/i18n';
import type { PaperAccount } from '../lib/paper';
import { useStored } from '../lib/storage';
import type { Alert, Holding, Quote, WatchItem } from '../types';
import { PaperTrade } from './PaperTrade';
import { Empty, Icon, Panel, PixelButton, Tabs } from './ui';

type DetailTab = 'paper' | 'holding' | 'alert';

export function DetailPanel({
  item,
  quote,
  quotes,
  holding,
  alert,
  paper,
  onHolding,
  onAlert,
  onPaper,
}: {
  item: WatchItem | null;
  quote: Quote | null;
  quotes: Record<string, Quote>;
  holding: Holding | null;
  alert: Alert | null;
  paper: PaperAccount | null;
  onHolding: (h: Holding | null) => void;
  onAlert: (a: Alert | null) => void;
  onPaper: (next: PaperAccount | null | ((prev: PaperAccount | null) => PaperAccount | null)) => void;
}) {
  const [tab, setTab] = useStored<DetailTab>('detailTab', 'paper');
  if (!item) {
    return (
      <Panel className="detail" title={L('详情', 'Details')}>
        <Empty>{L('从左边选一只股票', 'Pick a stock from the watchlist')}</Empty>
      </Panel>
    );
  }
  const q = quote;
  const crypto = item.market === 'CRYPTO';
  const p = q?.precision ?? 2;
  const amp = q && q.high !== null && q.low !== null && q.preClose ? ((q.high - q.low) / q.preClose) * 100 : null;

  return (
    <Panel className="detail" title={<><Icon name="coin" /> {L('行情详情', 'Quote Details')}</>}>
      <div className="detail-grid">
        <Cell label={crypto ? L('24h 开盘', '24h open') : L('今开', 'Open')} value={fmtPrice(q?.open, p)} cls={dirClass(q && q.open !== null && q.preClose ? q.open - q.preClose : 0)} />
        {crypto ? <Cell label={L('24h 涨跌', '24h change')} value={fmtPct(q?.pct)} cls={dirClass(q?.pct)} /> : <Cell label={L('昨收', 'Prev')} value={fmtPrice(q?.preClose, p)} />}
        <Cell label={L('最高', 'High')} value={fmtPrice(q?.high, p)} cls={dirClass(q && q.high !== null && q.preClose ? q.high - q.preClose : 0)} />
        <Cell label={L('最低', 'Low')} value={fmtPrice(q?.low, p)} cls={dirClass(q && q.low !== null && q.preClose ? q.low - q.preClose : 0)} />
        <Cell label={L('成交量', 'Vol')} value={q ? fmtVolume(q.volume, q.market) : '--'} />
        <Cell label={L('成交额', 'Turn.')} value={fmtBig(q?.amount)} />
        <Cell label={L('振幅', 'Amp')} value={amp === null ? '--' : `${amp.toFixed(2)}%`} />
        <Cell label={L('币种', 'CCY')} value={crypto ? item.code.split('/')[1] : CURRENCY[item.market]} />
      </div>
      {crypto ? <AlertBox key={item.secid} quote={q} alert={alert} onChange={onAlert} /> : <>
      <Tabs<DetailTab>
        className="detail-tabs"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'paper', label: L('模拟交易', 'Paper'), title: L('用虚拟资金挂单练手', 'Practice trading with virtual cash') },
          { value: 'holding', label: L('持仓记录', 'Holdings'), title: L('手动记录真实持仓，算算盈亏', 'Log real positions manually to track P&L') },
          {
            value: 'alert',
            label: (
              <>
                {L('提醒', 'Alert')}
                {alert && (alert.above != null || alert.below != null) ? ' ·' : ''}
              </>
            ),
            title: L('价格提醒', 'Price Alerts'),
          },
        ]}
      />
      {tab === 'paper' && <PaperTrade item={item} quote={q} quotes={quotes} account={paper} onAccount={onPaper} />}
      {tab === 'holding' && <HoldingBox key={`h-${item.secid}`} quote={q} holding={holding} onChange={onHolding} />}
      {tab === 'alert' && <AlertBox key={`a-${item.secid}`} quote={q} alert={alert} onChange={onAlert} />}
      </>}
    </Panel>
  );
}

function Cell({ label, value, cls = '' }: { label: string; value: string; cls?: string }) {
  return (
    <div className="cell">
      <span className="label">{label}</span>
      <span className={`value ${cls}`}>{value}</span>
    </div>
  );
}

function numOrNull(s: string): number | null {
  const n = Number(s);
  return s.trim() !== '' && Number.isFinite(n) ? n : null;
}

function HoldingBox({
  quote,
  holding,
  onChange,
}: {
  quote: Quote | null;
  holding: Holding | null;
  onChange: (h: Holding | null) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [shares, setShares] = useState(holding ? String(holding.shares) : '');
  const [cost, setCost] = useState(holding ? String(holding.cost) : '');
  useEffect(() => {
    setShares(holding ? String(holding.shares) : '');
    setCost(holding ? String(holding.cost) : '');
  }, [holding]);

  const price = quote?.price ?? quote?.preClose ?? null;
  const p = quote?.precision ?? 2;
  const value = holding && price !== null ? holding.shares * price : null;
  const pnl = holding && value !== null ? value - holding.shares * holding.cost : null;
  const pnlPct = holding && pnl !== null && holding.cost > 0 ? (pnl / (holding.shares * holding.cost)) * 100 : null;
  const todayPnl = holding && quote?.change != null ? holding.shares * quote.change : null;

  return (
    <div className="subbox">
      <div className="subbox-head">
        <span>
          {L('我的持仓', 'My Holdings')} <small>{L('（手动记录）', '(manual)')}</small>
        </span>
        {!editing && (
          <PixelButton small variant="paper" onClick={() => setEditing(true)}>
            {holding ? L('修改', 'Edit') : L('记一笔', 'Add')}
          </PixelButton>
        )}
      </div>
      {editing ? (
        <form
          className="form-row"
          onSubmit={(e) => {
            e.preventDefault();
            const s = numOrNull(shares);
            const c = numOrNull(cost);
            if (s !== null && c !== null && s > 0 && c >= 0) onChange({ shares: s, cost: c });
            setEditing(false);
          }}
        >
          <label>
            {L('股数', 'Shares')} <input className="inset" value={shares} onChange={(e) => setShares(e.target.value)} inputMode="decimal" autoFocus />
          </label>
          <label>
            {L('成本', 'Avg Cost')} <input className="inset" value={cost} onChange={(e) => setCost(e.target.value)} inputMode="decimal" />
          </label>
          <div className="form-actions">
            <PixelButton small type="submit">{L('保存', 'Save')}</PixelButton>
            {holding && (
              <PixelButton
                small
                variant="paper"
                onClick={() => {
                  onChange(null);
                  setEditing(false);
                }}
              >
                {L('清空', 'Clear')}
              </PixelButton>
            )}
            <PixelButton small variant="paper" onClick={() => setEditing(false)}>{L('取消', 'Cancel')}</PixelButton>
          </div>
        </form>
      ) : holding ? (
        <div className="holding">
          <div>
            {L('持有', 'Qty')} <b>{holding.shares}</b> {L('股', 'sh')} · {L('成本', 'Cost')} <b>{fmtPrice(holding.cost, p)}</b>
          </div>
          <div>
            {L('市值', 'Value')} <b>{fmtBig(value)}</b> · {L('盈亏', 'P&L')} <b className={dirClass(pnl)}>{fmtChange(pnl, 2)}</b>{' '}
            <b className={dirClass(pnl)}>({fmtPct(pnlPct)})</b>
          </div>
          <div>
            {L('今日', 'Today')} <b className={dirClass(todayPnl)}>{fmtChange(todayPnl, 2)}</b>
          </div>
        </div>
      ) : (
        <div className="muted">{L('只保存在本机，用来算算盈亏，不连接任何账户。', 'Stored locally only to track P&L—never connects to any brokerage.')}</div>
      )}
    </div>
  );
}

function AlertBox({
  quote,
  alert,
  onChange,
}: {
  quote: Quote | null;
  alert: Alert | null;
  onChange: (a: Alert | null) => void;
}) {
  const [above, setAbove] = useState(alert?.above != null ? String(alert.above) : '');
  const [below, setBelow] = useState(alert?.below != null ? String(alert.below) : '');
  useEffect(() => {
    setAbove(alert?.above != null ? String(alert.above) : '');
    setBelow(alert?.below != null ? String(alert.below) : '');
  }, [alert]);
  const p = quote?.precision ?? 2;
  const has = alert && (alert.above != null || alert.below != null);

  return (
    <div className="subbox">
      <div className="subbox-head">
        <span>
          <Icon name="bell" /> {L('价格提醒', 'Price Alerts')}
        </span>
        {has && <span className="muted">{L('已设置', 'Active')}</span>}
      </div>
      <form
        className="form-row"
        onSubmit={(e) => {
          e.preventDefault();
          const a = numOrNull(above);
          const b = numOrNull(below);
          onChange(a === null && b === null ? null : { above: a ?? undefined, below: b ?? undefined });
        }}
      >
        <label>
          {L('涨到', 'Above')} <input className="inset" value={above} placeholder={fmtPrice(quote?.price ? quote.price * 1.05 : null, p)} onChange={(e) => setAbove(e.target.value)} inputMode="decimal" />
        </label>
        <label>
          {L('跌到', 'Below')} <input className="inset" value={below} placeholder={fmtPrice(quote?.price ? quote.price * 0.95 : null, p)} onChange={(e) => setBelow(e.target.value)} inputMode="decimal" />
        </label>
        <div className="form-actions">
          <PixelButton small type="submit">{L('设置', 'Set')}</PixelButton>
          {has && (
            <PixelButton small variant="paper" onClick={() => onChange(null)}>
              {L('取消提醒', 'Clear')}
            </PixelButton>
          )}
        </div>
      </form>
      <div className="muted">
        {L('触发后会响铃、弹出系统通知，并贴到公告栏（每个提醒只响一次）。', 'Rings a bell, sends a desktop notification, and posts to the bulletin (one-shot).')}
      </div>
    </div>
  );
}
