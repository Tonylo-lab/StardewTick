import { useEffect, useMemo, useState } from 'react';
import { KIND_META, type CalEvent } from '../lib/calendar';
import { dirClass, fmtChange, fmtPct } from '../lib/format';
import { L, getLang, isEn, monthDay, stockName } from '../lib/i18n';
import { MARKET_NAMES, localTime } from '../lib/marketClock';
import type { QuestDef } from '../lib/quests';
import { GRADE_LABEL, type ShipReport } from '../lib/shipping';
import { load, useStored } from '../lib/storage';
import { NPCS, npcOf } from '../lib/town';
import type { BulletinEntry } from '../types';
import { CAL_ICONS, CROP_ICONS, calIcon } from './calIcons';
import { Empty, PixelButton, Tabs } from './ui';

type Tab = 'board' | 'news' | 'bin' | 'diary';

function dayLabel(ts: number, now: number) {
  const a = localTime('A', ts).date;
  const b = localTime('A', now).date;
  if (a === b) return L('今天', 'Today');
  const diff = Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
  return diff === 1 ? L('昨天', 'Yesterday') : L(`${diff}天前`, `${diff}d ago`);
}

function dateLabel(date: string, today: string) {
  if (date === today) return L('今天', 'Today');
  const diff = Math.round((Date.parse(date) - Date.parse(today)) / 86400000);
  if (diff === 1) return L('明天', 'Tmrw');
  if (diff === 2) return L('后天', 'In 2d');
  return `${Number(date.slice(5, 7))}/${Number(date.slice(8))}`;
}

export interface QuestView {
  def: QuestDef;
  done: boolean;
  progress: string;
}

export function BulletinBoard({
  entries,
  onClear,
  now,
  quests,
  stars,
  streak,
  upcoming,
  onOpenCalendar,
  shipments,
  onViewShipping,
}: {
  entries: BulletinEntry[];
  onClear: () => void;
  now: number;
  quests: QuestView[];
  stars: number;
  streak: number;
  upcoming: CalEvent[];
  onOpenCalendar: () => void;
  shipments: ShipReport[];
  onViewShipping: () => void;
}) {
  const [tab, setTab] = useStored<Tab>('bulletinTab', 'board');
  const today = localTime('A', now).date;
  // 有今天还没看过的出货单时，在页签上点个小红点
  const [seenShip, setSeenShip] = useStored<string>('shipSeen', '');
  const latestShip = shipments[0]?.id ?? '';
  const shipDot = latestShip && latestShip !== seenShip;
  const newsDot = entries[0] && Date.now() - entries[0].at < 60_000 && tab !== 'news';

  useEffect(() => {
    if (tab === 'bin' && latestShip) {
      setSeenShip(latestShip);
      onViewShipping();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, latestShip]);

  return (
    <section className="panel bulletin">
      <header className="panel-head">
        <h2 className="panel-title">
          <img className="px-icon" src={CAL_ICONS.board} width={16} height={16} alt="" /> {L('小镇公告栏', 'Town Bulletin')}
          <span
            className="board-stars"
            title={L(
              `完成每日委托获得的星星${streak > 1 ? `，已连续 ${streak} 天全部完成` : ''}`,
              `Hearts earned from daily quests${streak > 1 ? ` (${streak}-day full streak)` : ''}`,
            )}
          >
            <img src={CAL_ICONS.heart} width={16} height={16} alt="" /> {stars}
            {streak > 1 && <small> · {L(`连续 ${streak} 天`, `${streak}d streak`)}</small>}
          </span>
        </h2>
        <div className="panel-extra">
          <Tabs<Tab>
            value={tab}
            onChange={setTab}
            options={[
              { value: 'board', label: L('告示板', 'Quests') },
              { value: 'news', label: <>{L('镇民留言', 'Town')}{newsDot && <i className="tab-dot" />}</> },
              { value: 'bin', label: <>{L('出货箱', 'Bin')}{shipDot && <i className="tab-dot" />}</> },
              { value: 'diary', label: L('看盘日记', 'Diary') },
            ]}
          />
        </div>
      </header>
      <div className="panel-body">
        {tab === 'board' && <Board quests={quests} upcoming={upcoming} today={today} onOpenCalendar={onOpenCalendar} />}
        {tab === 'news' && <News entries={entries} now={now} onClear={onClear} />}
        {tab === 'bin' && <Bin shipments={shipments} />}
        {tab === 'diary' && <Diary now={now} />}
      </div>
    </section>
  );
}

function Board({ quests, upcoming, today, onOpenCalendar }: { quests: QuestView[]; upcoming: CalEvent[]; today: string; onOpenCalendar: () => void }) {
  return (
    <div className="board">
      <div className="board-quests">
        <div className="board-sub">
          {L('今日委托', 'Daily Quests')} <span className="muted">{L('完成一个得 1 颗心，全部完成再奖励 1 颗', '+1 heart each, +1 bonus for all 3')}</span>
        </div>
        <ul>
          {quests.map(({ def, done, progress }) => (
            <li key={def.id} className={`quest ${done ? 'is-done' : ''}`} title={def.desc}>
              <img className="quest-npc" src={NPCS[def.npc as keyof typeof NPCS]?.img} width={24} height={24} alt="" />
              <div className="quest-body">
                <b>{def.title}</b>
                <span className="muted quest-desc">{def.desc}</span>
              </div>
              <span className="quest-state">{done ? L('✓ 完成', '✓ Done') : progress}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="board-cal">
        <div className="board-sub">
          {L('近期日程', 'Upcoming Events')}
          <PixelButton small variant="paper" onClick={onOpenCalendar}>
            <img className="px-icon" src={CAL_ICONS.calendar} width={16} height={16} alt="" /> {L('打开日历', 'Calendar')}
          </PixelButton>
        </div>
        <ul className="inset">
          {upcoming.length === 0 && <li className="muted">{L('最近一周没什么大日子。', 'Nothing major on the horizon this week.')}</li>}
          {upcoming.map((e) => (
            <li key={e.id} className={`board-ev ${e.important ? 'is-important' : ''}`} title={e.desc ?? ''}>
              <span className={`board-when ${e.date === today ? 'is-today' : ''}`}>
                {dateLabel(e.date, today)}
                {e.time ? ` ${e.time}` : ''}
              </span>
              <img src={calIcon(e.kind)} width={16} height={16} alt="" />
              <span className="board-ev-title" style={{ color: KIND_META[e.kind].color }}>
                {e.title}
              </span>
              {e.estimated && <span className="cal-est">{L('预计', 'Est.')}</span>}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function News({ entries, now, onClear }: { entries: BulletinEntry[]; now: number; onClear: () => void }) {
  return (
    <div className="news inset">
      {entries.length === 0 ? (
        <Empty>{L('公告栏还空着。开市、收市、价格提醒、模拟成交，镇上的人都会来这里说一声。', 'The board is quiet. Market bells, price alerts, and paper fills will be posted by townsfolk here.')}</Empty>
      ) : (
        <ul>
          {entries.map((e) => {
            const npc = NPCS[npcOf(e)];
            return (
              <li key={e.id} className={`news-item news-${e.kind}`}>
                <img className="news-npc" src={npc.img} width={32} height={32} alt="" title={npc.role} />
                <div className="news-main">
                  <div className="news-meta">
                    <b className="news-who">{npc.name}</b>
                    <span className="news-tag">
                      {dayLabel(e.at, now)} {localTime('A', e.at).hhmm}
                    </span>
                  </div>
                  <span className="news-text">{e.text}</span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {entries.length > 0 && (
        <div className="news-actions">
          <PixelButton small variant="paper" onClick={onClear}>
            {L('撕掉旧公告', 'Clear Board')}
          </PixelButton>
        </div>
      )}
    </div>
  );
}

function money(v: number) {
  return v.toLocaleString(isEn() ? 'en-US' : 'zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function Bin({ shipments }: { shipments: ShipReport[] }) {
  const [sel, setSel] = useState<string | null>(null);
  const r = shipments.find((s) => s.id === sel) ?? shipments[0] ?? null;
  const lang = getLang();
  const flavor = useMemo(() => {
    if (!r) return '';
    const best = r.items[0];
    const worst = r.items[r.items.length - 1];
    const golds = r.items.filter((i) => i.grade === 'gold').length;
    const crows = r.items.filter((i) => i.grade === 'crow').length;
    if (!r.items.length) return L('今天田里没种东西，只能看看别人家的收成了。', 'Nothing planted in this market today.');
    if (golds && !crows) return L(`好收成！${stockName(best.secid, best.name)} 长出了金星品质。`, `Bumper harvest! ${stockName(best.secid, best.name)} grew to Gold Star quality.`);
    if (crows && !golds) return L(`${stockName(worst.secid, worst.name)} 被乌鸦叼走了……明天记得插个稻草人。`, `${stockName(worst.secid, worst.name)} got pecked by crows... set a scarecrow tomorrow.`);
    if (golds && crows) return L('有的大丰收，有的被乌鸦光顾，种地就是这样。', 'Some crops thrived, some met crows—such is farm life.');
    return L('平平淡淡的一天，作物都在慢慢长。', 'A calm day on the farm; crops are growing steadily.');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r, lang]);

  if (!r) {
    return (
      <div className="news inset">
        <Empty>{L('出货箱还是空的。每个市场收市后，镇上的人会把当天的出货单放进来。', 'The Shipping Bin is empty. After each market closes, today\'s receipt will appear here.')}</Empty>
      </div>
    );
  }
  const fmtShipDate = (date: string) => monthDay(Number(date.slice(5, 7)), Number(date.slice(8)));
  return (
    <div className="bin">
      <ul className="bin-list inset">
        {shipments.slice(0, 30).map((s) => (
          <li key={s.id} className={s.id === r.id ? 'is-sel' : ''} onClick={() => setSel(s.id)}>
            <i className={`mkt mkt-${s.market}`}>{MARKET_NAMES[s.market]}</i> {fmtShipDate(s.date)}
          </li>
        ))}
      </ul>
      <div className="bin-receipt inset">
        <div className="bin-head">
          <img src={CAL_ICONS.bin} width={32} height={32} alt="" />
          <div>
            <b>
              {fmtShipDate(r.date)} · {L(`${MARKET_NAMES[r.market]}出货单`, `${MARKET_NAMES[r.market]} Shipping Receipt`)}
            </b>
            <div className="muted">{flavor}</div>
          </div>
        </div>
        <div className="bin-crops">
          {r.items.map((i) => (
            <span key={i.secid} className={`bin-crop grade-${i.grade}`} title={GRADE_LABEL[i.grade]}>
              <img src={CROP_ICONS[i.grade]} width={32} height={32} alt="" />
              <span className="bin-crop-name">{stockName(i.secid, i.name)}</span>
              <span className={dirClass(i.pct)}>{fmtPct(i.pct)}</span>
            </span>
          ))}
          {r.items.length === 0 && <span className="muted">{L('自选里没有这个市场的股票。', 'No watchlist stocks in this market.')}</span>}
        </div>
        <div className="bin-sum">
          {r.total === null ? (
            <span className="muted">
              {L(
                '还没开模拟账户；在右边「模拟交易」开一个，出货单上就会记下每天的买卖收入。',
                'No paper account yet—open one under Paper Trading on the right to log daily earnings here.',
              )}
            </span>
          ) : (
            <>
              <span>{L('模拟成交', 'Fills')} <b>{r.trades}</b>{L(' 笔', '')}</span>
              {r.trades > 0 && (
                <>
                  <span>{L('买入', 'Buy')} {money(r.buyAmount)}</span>
                  <span>{L('卖出', 'Sell')} {money(r.sellAmount)}</span>
                  <span>{L('手续费', 'Fees')} {money(r.fees)}</span>
                  <span>
                    {L('已实现', 'Realized')} <b className={dirClass(r.realized)}>{fmtChange(r.realized, 2)}</b>
                  </span>
                </>
              )}
              <span>
                {L('持仓今日', 'Today')} <b className={dirClass(r.floating)}>{fmtChange(r.floating, 2)}</b>
              </span>
              <span>
                {L('账户', 'Equity')} <b>{money(r.total)}</b> {L('元', 'CNY')}
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Diary({ now }: { now: number }) {
  const today = localTime('A', now).date;
  const [day, setDay] = useState(today);
  const [text, setText] = useStored<string>(`diary:${day}`, '');
  const pastDays = useMemo(() => {
    const days: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i) || '';
      const m = /^pelican:diary:(\d{4}-\d{2}-\d{2})$/.exec(k);
      if (m && load(`diary:${m[1]}`, '').trim()) days.push(m[1]);
    }
    if (!days.includes(today)) days.push(today);
    return days.sort().reverse();
    // 切换日期时刷新列表即可
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day, today]);

  return (
    <div className="diary">
      <div className="diary-head">
        <select className="inset" value={day} onChange={(e) => setDay(e.target.value)}>
          {pastDays.map((d) => (
            <option key={d} value={d}>
              {d === today ? L(`${d}（今天）`, `${d} (Today)`) : d}
            </option>
          ))}
        </select>
        <span className="muted">{L(`自动保存在本机 · ${text.trim().length} 字`, `Auto-saved locally · ${text.trim().length} chars`)}</span>
      </div>
      <textarea
        className="inset"
        value={text}
        placeholder={L(
          '今天看到了什么？为什么买、为什么卖、哪里做得好、哪里想改进……写下来，下个季节的自己会感谢你。',
          'What did you notice today? Why buy or sell, what went well, what to improve... Your future self next season will thank you.',
        )}
        onChange={(e) => {
          setText(e.target.value);
          window.dispatchEvent(new CustomEvent('pelican:activity', { detail: { kind: 'diary' } }));
        }}
      />
    </div>
  );
}
