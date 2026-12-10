import { useEffect, useMemo, useState } from 'react';
import { KIND_META, addDays, eventsBetween, todayBJ, weekday, ymd, type CalEvent, type CalKind, type CalNote } from '../lib/calendar';
import { uid } from '../lib/format';
import { L, getLang, monthDay, weekdayLong, weekdayShort, yearMonth } from '../lib/i18n';
import { MARKET_NAMES } from '../lib/marketClock';
import { sfx } from '../lib/sound';
import { useStored } from '../lib/storage';
import { Icon, PixelButton } from './ui';
import { CAL_ICONS, calIcon } from './calIcons';

const SEASON_CLASS = ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'fall', 'fall', 'fall', 'winter'] as const;
const SEASON_LABEL: Record<(typeof SEASON_CLASS)[number], [string, string]> = {
  spring: ['春', 'Spr'],
  summer: ['夏', 'Sum'],
  fall: ['秋', 'Fall'],
  winter: ['冬', 'Win'],
};
// 周一到周日对应的 weekday 编号（0=周日）
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

export function CalendarDialog({
  extra,
  notes,
  onNotes,
  onClose,
  onPickStock,
  now,
}: {
  /** 联网拿到的财报、用户记事等 */
  extra: CalEvent[];
  notes: CalNote[];
  onNotes: (n: CalNote[]) => void;
  onClose: () => void;
  onPickStock: (secid: string, name: string) => void;
  now: number;
}) {
  const today = todayBJ(now);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selected, setSelected] = useState(today);
  const [hidden, setHidden] = useStored<CalKind[]>('calendarHidden', ['expiry']);
  const [draft, setDraft] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && (e.target as HTMLElement)?.tagName !== 'INPUT') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const [y, m] = month.split('-').map(Number);
  const first = ymd(y, m, 1);
  const lead = (weekday(first) + 6) % 7; // 周一开头
  const gridStart = addDays(first, -lead);
  const cells = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const gridEnd = cells[cells.length - 1];

  const lang = getLang();
  const events = useMemo(() => eventsBetween(gridStart, gridEnd, extra), [gridStart, gridEnd, extra, lang]);
  const visible = events.filter((e) => !hidden.includes(e.kind));
  const byDay = useMemo(() => {
    const map = new Map<string, CalEvent[]>();
    for (const e of visible) map.set(e.date, [...(map.get(e.date) ?? []), e]);
    return map;
  }, [visible]);
  const dayEvents = byDay.get(selected) ?? [];
  const selectedNotes = notes.filter((n) => n.date === selected);

  const shift = (delta: number) => {
    sfx.select();
    const d = new Date(Date.UTC(y, m - 1 + delta, 1));
    const next = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    setMonth(next);
    setSelected(today.startsWith(next) ? today : `${next}-01`);
  };

  const addNote = () => {
    const t = draft.trim();
    if (!t) return;
    sfx.coin();
    onNotes([...notes, { id: uid(), date: selected, title: t.slice(0, 60) }]);
    setDraft('');
  };

  const [sy, sm, sd] = selected.split('-').map(Number);
  const seasonPair = SEASON_LABEL[SEASON_CLASS[m - 1]];

  return (
    <div className="modal-mask" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal panel modal-wide cal-modal cal-${SEASON_CLASS[m - 1]}`} role="dialog" aria-label={L('小镇日历', 'Town Calendar')}>
        <header className="panel-head">
          <h2 className="panel-title">
            <img className="px-icon" src={CAL_ICONS.calendar} width={16} height={16} alt="" /> {L('小镇日历', 'Town Calendar')}
          </h2>
          <PixelButton small variant="red" title={L('关闭', 'Close')} onClick={onClose}>
            <Icon name="x" size={10} />
          </PixelButton>
        </header>
        <div className="panel-body cal-body">
          <section className="cal-left">
            <div className="cal-banner">
              <PixelButton small variant="paper" onClick={() => shift(-1)} title={L('上个月', 'Previous month')}>
                ◀
              </PixelButton>
              <div className="cal-title">
                <span className="cal-season">{L(seasonPair[0], seasonPair[1])}</span>
                {yearMonth(y, m)}
              </div>
              <PixelButton small variant="paper" onClick={() => shift(1)} title={L('下个月', 'Next month')}>
                ▶
              </PixelButton>
              {!today.startsWith(month) && (
                <PixelButton
                  small
                  onClick={() => {
                    setMonth(today.slice(0, 7));
                    setSelected(today);
                  }}
                >
                  {L('今天', 'Today')}
                </PixelButton>
              )}
            </div>
            <div className="cal-grid">
              {WEEK_ORDER.map((w) => (
                <div key={w} className="cal-wk">
                  {weekdayShort(w)}
                </div>
              ))}
              {cells.map((d) => {
                const evs = byDay.get(d) ?? [];
                const inMonth = d.startsWith(month);
                const closed = evs.some((e) => e.kind === 'holiday' && e.market === 'A' && !e.half);
                const important = evs.some((e) => e.important && e.kind !== 'holiday');
                const icons = [...new Set(evs.map((e) => e.kind))].slice(0, 4);
                return (
                  <button
                    type="button"
                    key={d}
                    className={[
                      'cal-cell',
                      inMonth ? '' : 'is-out',
                      d === today ? 'is-today' : '',
                      d === selected ? 'is-sel' : '',
                      d < today ? 'is-past' : '',
                      weekday(d) === 0 || weekday(d) === 6 ? 'is-weekend' : '',
                      closed ? 'is-closed' : '',
                      important ? 'is-important' : '',
                    ].join(' ')}
                    onClick={() => {
                      sfx.click();
                      setSelected(d);
                    }}
                    title={evs.map((e) => `${e.time ? e.time + ' ' : ''}${e.title}`).join('\n')}
                  >
                    <span className="cal-num">{Number(d.slice(8))}</span>
                    <span className="cal-icons">
                      {icons.map((k) => (
                        <img key={k} src={calIcon(k)} width={16} height={16} alt="" draggable={false} />
                      ))}
                      {new Set(evs.map((e) => e.kind)).size > 4 && <i>+</i>}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="cal-legend">
              {(Object.keys(KIND_META) as CalKind[]).map((k) => {
                const off = hidden.includes(k);
                return (
                  <button
                    type="button"
                    key={k}
                    className={`cal-chip ${off ? 'is-off' : ''}`}
                    title={off ? L('点击显示', 'Click to show') : L('点击隐藏', 'Click to hide')}
                    onClick={() => setHidden(off ? hidden.filter((x) => x !== k) : [...hidden, k])}
                  >
                    <img src={calIcon(k)} width={16} height={16} alt="" />
                    {KIND_META[k].label}
                  </button>
                );
              })}
            </div>
          </section>
          <section className="cal-right">
            <div className="cal-day-title">
              {monthDay(sm, sd)} · {weekdayLong(weekday(selected))}
              {selected === today && <span className="cal-today-tag">{L('今天', 'Today')}</span>}
              <span className="muted">{sy}</span>
            </div>
            <ul className="cal-events inset">
              {dayEvents.length === 0 && <li className="muted cal-empty">{L('这天没什么特别的安排，安心种地。', 'Nothing scheduled—enjoy a peaceful day on the farm.')}</li>}
              {dayEvents.map((e) => (
                <li key={e.id} className={`cal-ev cal-ev-${e.kind}`}>
                  <img src={calIcon(e.kind)} width={16} height={16} alt="" />
                  <div className="cal-ev-body">
                    <div className="cal-ev-title">
                      {e.time && <span className="cal-time">{e.time}</span>}
                      <b>{e.title}</b>
                      {e.market && e.kind !== 'holiday' && <i className={`mkt mkt-${e.market}`}>{MARKET_NAMES[e.market]}</i>}
                      {e.estimated && (
                        <span className="cal-est" title={L('按惯例推算，以官方公布为准', 'Estimated from historical schedule; confirm officially')}>
                          {L('预计', 'Est.')}
                        </span>
                      )}
                    </div>
                    {e.desc && <div className="muted">{e.desc}</div>}
                    {e.flavor && <div className="cal-flavor">{e.flavor}</div>}
                    <div className="cal-ev-actions">
                      {e.secid && (
                        <button type="button" className="paper-link" onClick={() => onPickStock(e.secid!, e.title.split(' ')[0])}>
                          {L('看看这只', 'View chart')}
                        </button>
                      )}
                      {e.kind === 'note' && (
                        <button
                          type="button"
                          className="paper-link"
                          onClick={() => {
                            sfx.trash();
                            onNotes(notes.filter((n) => `note-${n.id}` !== e.id));
                          }}
                        >
                          {L('删除', 'Delete')}
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <form
              className="cal-add"
              onSubmit={(e) => {
                e.preventDefault();
                addNote();
              }}
            >
              <input
                className="inset"
                value={draft}
                placeholder={L(`在 ${monthDay(sm, sd)} 记一笔…`, `Add a note for ${monthDay(sm, sd)}...`)}
                maxLength={60}
                onChange={(e) => setDraft(e.target.value)}
              />
              <PixelButton small type="submit" disabled={!draft.trim()}>
                {L('记下', 'Add')}
              </PixelButton>
            </form>
            {selectedNotes.length > 0 && <div className="muted">{L('记事只保存在本机。', 'Notes are saved locally.')}</div>}
            <div className="cal-foot muted">
              {L(
                '时间均为北京时间。FOMC 日程来自美联储官网；标「预计」的按惯例推算，个股财报联网获取（A 股预约披露、美股财报日），以官方公告为准。',
                'Times shown in Beijing Time (UTC+8). FOMC dates follow the Federal Reserve schedule; items marked "Est." are projections; earnings dates are fetched online.',
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
