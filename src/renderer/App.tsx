import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BulletinBoard } from './components/BulletinBoard';
import { ChartPanel } from './components/ChartPanel';
import { DetailPanel } from './components/DetailPanel';
import { Ground } from './components/Ground';
import type { ChartColors } from './components/IntradayChart';
import { BOARD_INDEXES, MarketBoard } from './components/MarketBoard';
import { SeasonFx } from './components/SeasonFx';
import { SettingsDialog } from './components/SettingsDialog';
import { StatusBar, type ConnState } from './components/StatusBar';
import { TitleBar } from './components/TitleBar';
import { Watchlist } from './components/Watchlist';
import { createApi, hasBridge } from './lib/api';
import { DEMO_WATCHLIST } from './lib/demo';
import { CalendarDialog } from './components/CalendarDialog';
import { fmtPct, fmtPrice, uid } from './lib/format';
import { L, getLang, initialLang, setLang, stockName } from './lib/i18n';
import { MARKET_NAMES, currentSeason, isTrading, localTime, marketState, type MarketState } from './lib/marketClock';
import { setSoundEnabled, sfx } from './lib/sound';
import { load, useStored } from './lib/storage';
import { matchOrders, valuation, type PaperAccount } from './lib/paper';
import { readActivity, setActivityNamespace, track } from './lib/activity';
import { EMPTY_QUESTS, drawQuests, questById, type QuestCtx, type QuestState } from './lib/quests';
import { buildReport, type ShipReport } from './lib/shipping';
import { pick, type NpcId } from './lib/town';
import {
  BIG_COMPANIES,
  addDays,
  earningsEvents,
  eventsBetween,
  noteEvents,
  type CalEvent,
  type CalNote,
  type EarningsItem,
} from './lib/calendar';
import type { Alert, BulletinEntry, Holding, Market, Quote, Settings, WatchItem } from './types';

const DEFAULT_SETTINGS: Settings = {
  colorMode: 'redUp',
  season: 'auto',
  sound: true,
  dataSource: 'auto',
  refreshSec: 5,
  uiScale: 1,
  chicken: true,
  seasonFx: true,
  language: initialLang(),
};

/** 图表网格线跟随季节纸面色调 */
const SEASON_GRID = { spring: '#eccab8', summer: '#ddd18c', fall: '#e6ba80', winter: '#c8d8e4' } as const;

const DEFAULT_WATCH: WatchItem[] = [
  { secid: '1.000001', code: '000001', name: '上证指数', market: 'A' },
  { secid: '1.600519', code: '600519', name: '贵州茅台', market: 'A' },
  { secid: '1.510300', code: '510300', name: '沪深300ETF', market: 'A' },
  { secid: '116.00700', code: '00700', name: '腾讯控股', market: 'HK' },
  { secid: '105.AAPL', code: 'AAPL', name: '苹果', market: 'US' },
];

/**
 * 合并新报价：数据源偶尔会在开盘瞬间给出“空”价格（0 或缺失），
 * 这时沿用上一次的有效价格，避免界面闪成 0 / -- 再跳回来。
 */
function mergeQuote(prev: Quote | undefined, q: Quote): Quote {
  const valid = (v: number | null | undefined) => typeof v === 'number' && Number.isFinite(v) && v > 0;
  const clean: Quote = {
    ...q,
    price: valid(q.price) ? q.price : null,
    high: valid(q.high) ? q.high : null,
    low: valid(q.low) ? q.low : null,
    open: valid(q.open) ? q.open : null,
  };
  if (clean.price === null && prev && valid(prev.price)) {
    return { ...clean, price: prev.price, change: prev.change, pct: prev.pct, high: clean.high ?? prev.high, low: clean.low ?? prev.low };
  }
  return clean;
}

const RED = '#d1372b';
const GREEN = '#1f8f4a';

export default function App() {
  const [rawSettings, setSettings] = useStored<Settings>('settings', DEFAULT_SETTINGS);
  const settings = useMemo(() => ({ ...DEFAULT_SETTINGS, ...rawSettings }), [rawSettings]);
  // 渲染前同步当前语言，让所有子组件调用 L() 时读到最新值
  setLang(settings.language);
  const demo = !hasBridge || settings.dataSource === 'demo';
  const api = useMemo(() => createApi(demo), [demo]);
  const ns = demo ? 'demo:' : ''; // 演示模式使用独立的存储空间

  const [watch, setWatch] = useStored<WatchItem[]>(`${ns}watch`, demo ? DEMO_WATCHLIST : DEFAULT_WATCH);
  const [selected, setSelected] = useStored<string | null>(`${ns}selected`, null);
  const [holdings, setHoldings] = useStored<Record<string, Holding>>(`${ns}holdings`, {});
  const [alerts, setAlerts] = useStored<Record<string, Alert>>(`${ns}alerts`, {});
  const [bulletin, setBulletin] = useStored<BulletinEntry[]>(`${ns}bulletin`, []);
  const [paper, setPaper] = useStored<PaperAccount | null>(`${ns}paper`, null);
  const [extraItem, setExtraItem] = useState<WatchItem | null>(null);

  const [quotes, setQuotes] = useState<Record<string, Quote>>({});
  const [conn, setConn] = useState<ConnState>({ lastOk: null, error: null, source: null, failures: 0 });
  const [tick, setTick] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [mini, setMini] = useState(false);
  const [focus, setFocus] = useState(() => new URLSearchParams(location.search).get('open') === 'focus');
  const toggleFocus = useCallback(() => {
    sfx.select();
    setFocus((f) => !f);
  }, []);
  const [showSettings, setShowSettings] = useState(() => new URLSearchParams(location.search).get('open') === 'settings');

  // ---------- 设置生效 ----------
  useEffect(() => {
    window.pelican?.setLanguage?.(settings.language);
  }, [settings.language]);
  useEffect(() => setSoundEnabled(settings.sound), [settings.sound]);
  useEffect(() => {
    if (hasBridge && !demo) void window.pelican!.market.setSource(settings.dataSource);
  }, [settings.dataSource, demo]);
  useEffect(() => {
    window.pelican?.win.setZoom(settings.uiScale);
  }, [settings.uiScale]);
  useEffect(() => {
    setQuotes({});
    setConn({ lastOk: null, error: null, source: null, failures: 0 });
    setExtraItem(null);
  }, [demo]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(t);
  }, []);

  const post = useCallback(
    (kind: BulletinEntry['kind'], text: string, npc?: NpcId) => {
      setBulletin((list) => [{ id: uid(), at: Date.now(), kind, text, npc }, ...list].slice(0, 80));
    },
    [setBulletin],
  );
  setActivityNamespace(ns);

  // 首次使用时贴一张欢迎公告
  const welcomed = useRef<string | null>(null);
  useEffect(() => {
    if (welcomed.current === ns) return;
    welcomed.current = ns;
    // 直接读存储：切换模式的这一帧里 bulletin 还是旧模式的数据
    if (load<BulletinEntry[]>(`${ns}bulletin`, []).length === 0) {
      post(
        'info',
        demo
          ? L(
              '欢迎来到 StardewTick（鹈鹕镇交易所）！现在是演示模式，这些公司和价格都是虚构的。去「设置」里可以切换到真实行情。',
              'Welcome to StardewTick! You are in Demo Mode with fictional town companies. Open Settings to switch to live quotes.',
            )
          : L(
              '欢迎来到 StardewTick（鹈鹕镇交易所）！在左上角搜索股票代码、名称或拼音首字母，就能把它加进自选。告示板上每天都有新委托，记得去看看。',
              'Welcome to StardewTick! Search symbols or names in the top-left to build your watchlist, and check the Bulletin Board for daily quests.',
            ),
        'mayor',
      );
    }
    // 只在切换模式时检查一次
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demo]);

  // ---------- 行情轮询 ----------
  // 有挂单/持仓的股票即使不在自选里也要拉行情，否则挂单永远不会成交、市值也算不出来
  const paperIds = useMemo(
    () =>
      [
        ...new Set([
          ...(paper?.orders ?? []).filter((o) => o.status === 'open').map((o) => o.secid),
          ...Object.keys(paper?.positions ?? {}),
        ]),
      ]
        .sort()
        .join(','),
    [paper],
  );
  const secids = useMemo(() => {
    const ids = watch.map((w) => w.secid);
    if (extraItem) ids.push(extraItem.secid);
    if (paperIds) ids.push(...paperIds.split(','));
    if (!demo) ids.push(...Object.values(BOARD_INDEXES).map((i) => i.secid));
    return [...new Set(ids)];
  }, [watch, extraItem, demo, paperIds]);
  const secidsKey = secids.join(',');
  const marketsWatched = useMemo(() => {
    const set = new Set<Market>([...watch.map((w) => w.market), ...(extraItem ? [extraItem.market] : [])]);
    return [...set];
  }, [watch, extraItem]);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let failures = 0;
    const ids = secidsKey ? secidsKey.split(',') : [];
    const run = async () => {
      if (ids.length) {
        try {
          const r = await api.quotes(ids);
          if (stopped) return;
          failures = 0;
          setQuotes((prev) => {
            const next = { ...prev };
            for (const q of r.data) next[q.secid] = mergeQuote(prev[q.secid], q);
            return next;
          });
          setConn({ lastOk: Date.now(), error: null, source: r.source, failures: 0 });
          setTick((t) => t + 1);
        } catch (e) {
          if (stopped) return;
          failures += 1;
          const msg = e instanceof Error ? e.message : String(e);
          setConn((c) => ({ ...c, error: msg, failures }));
        }
      }
      if (stopped) return;
      const anyOpen = ids.some(id => id.startsWith('crypto:')) || (['A', 'HK', 'US'] as const).some((m) => isTrading(m));
      const hidden = document.visibilityState === 'hidden';
      let delay = anyOpen && !hidden ? settings.refreshSec : 60;
      if (failures > 0) delay = Math.min(120, Math.max(delay, 5) * 2 ** Math.min(failures - 1, 4));
      timer = setTimeout(run, delay * 1000);
    };
    void run();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [api, secidsKey, settings.refreshSec]);

  // 连接中断 / 恢复写进公告栏（只在状态变化时写一次）
  const connBroken = useRef(false);
  useEffect(() => {
    if (demo) return;
    if (conn.failures >= 2 && !connBroken.current) {
      connBroken.current = true;
      post(
        'warn',
        L(
          `行情线路断了（${conn.error}），我去修修。界面上的价格停在最后一次更新的时刻。`,
          `Quote line dropped (${conn.error})—I'm working on it. Displayed prices are from the last update.`,
        ),
        'smith',
      );
    } else if (conn.failures === 0 && conn.lastOk && connBroken.current) {
      connBroken.current = false;
      post('info', L('线路修好啦，行情又通了。', 'Line fixed! Live quotes are flowing again.'), 'smith');
    }
  }, [conn, demo, post]);

  // ---------- 开市/收市公告 ----------
  const prevStates = useRef<Partial<Record<Market, MarketState>>>({});
  useEffect(() => {
    for (const m of marketsWatched) {
      const st = marketState(m, now);
      const prev = prevStates.current[m];
      prevStates.current[m] = st;
      if (!prev || prev === st) continue;
      const seed = `${m}:${localTime(m, now).date}:${st}`;
      const npc: NpcId = m === 'US' ? 'fisher' : 'mayor';
      if (st === 'open' && prev !== 'lunch') {
        post(
          'market',
          m === 'US'
            ? pick(
                [
                  L('美股开盘啦，大洋那头的船队出港了。', 'US markets are open—the fleet across the sea has set sail.'),
                  L('钟声响了，美股开盘。今晚的海面看着还算平静。', 'The opening bell rings for US stocks. Calm seas tonight.'),
                  L('美股开盘了，我在码头替你盯着。', 'US session started. I will keep watch from the pier.'),
                ],
                seed,
              )
            : pick(
                [
                  L(`${MARKET_NAMES[m]}开市啦，集市热闹起来了。`, `${MARKET_NAMES[m]} market is open—the square is bustling!`),
                  L(`${MARKET_NAMES[m]}开门了，今天也要好好照看你的田。`, `${MARKET_NAMES[m]} doors are open. Tend your crops well today.`),
                  L(`敲锣！${MARKET_NAMES[m]}开市。`, `Clang! ${MARKET_NAMES[m]} session has begun.`),
                ],
                seed,
              ),
          npc,
        );
      } else if (st === 'open' && prev === 'lunch') {
        post('market', L(`${MARKET_NAMES[m]}下午场开始。`, `${MARKET_NAMES[m]} afternoon session started.`), npc);
      } else if (st === 'lunch') {
        post(
          'market',
          pick(
            [
              L(`${MARKET_NAMES[m]}午间休市，去吃个饭吧。`, `${MARKET_NAMES[m]} lunch break—grab a bite to eat!`),
              L(`${MARKET_NAMES[m]}午休了，起来走动走动，喝口水。`, `${MARKET_NAMES[m]} is at lunch. Stretch your legs and hydrate.`),
            ],
            seed,
          ),
          npc,
        );
      } else if (st === 'closed' && prev === 'open') {
        post(
          'market',
          m === 'US'
            ? L('美股收盘，船都回港了。出货单我放进出货箱了，记得去看看。', 'US market closed—all ships back in port. Your shipping receipt is in the bin.')
            : L(
                `${MARKET_NAMES[m]}收市了，辛苦了。今天的出货单已经放进出货箱，记得写写看盘日记。`,
                `${MARKET_NAMES[m]} closed for the day. Today's receipt is in the Shipping Bin—don't forget your journal.`,
              ),
          npc,
        );
      }
    }
  }, [now, marketsWatched, post]);

  // ---------- 出货箱：每个市场收市后生成当天的出货单 ----------
  const [shipments, setShipments] = useStored<ShipReport[]>(`${ns}shipments`, []);
  useEffect(() => {
    for (const m of marketsWatched) {
      if (marketState(m, now) !== 'closed') continue;
      const date = localTime(m, now).date;
      if (shipments.some((s) => s.market === m && s.date === date)) continue;
      // 需要拿到“今天”的行情才生成（节假日、还没刷新到行情时跳过）
      const fresh = watch.some((w) => w.market === m && quotes[w.secid]?.time && localTime(m, quotes[w.secid]!.time!).date === date);
      if (!fresh) continue;
      const report = buildReport(m, date, watch, quotes, paper, paper ? valuation(paper, quotes).total : null);
      setShipments((list) => [report, ...list.filter((s) => s.id !== report.id)].slice(0, 90));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, quotes, marketsWatched]);

  // ---------- 价格提醒 ----------
  useEffect(() => {
    const fired: Array<{ secid: string; side: 'above' | 'below'; q: Quote; target: number }> = [];
    for (const [secid, a] of Object.entries(alerts)) {
      const q = quotes[secid];
      if (!q || q.price === null) continue;
      if (a.above != null && q.price >= a.above) fired.push({ secid, side: 'above', q, target: a.above });
      if (a.below != null && q.price <= a.below) fired.push({ secid, side: 'below', q, target: a.below });
    }
    if (fired.length === 0) return;
    setAlerts((prev) => {
      const next = { ...prev };
      for (const f of fired) {
        const a = { ...next[f.secid] };
        delete a[f.side];
        if (a.above == null && a.below == null) delete next[f.secid];
        else next[f.secid] = a;
      }
      return next;
    });
    sfx.bell();
    for (const f of fired) {
      const label = stockName(f.secid, f.q.name, f.q);
      const text = L(
        `${label} ${f.side === 'above' ? '涨到' : '跌到'}了 ${fmtPrice(f.q.price, f.q.precision)}（提醒价 ${fmtPrice(f.target, f.q.precision)}，${fmtPct(f.q.pct)}）`,
        `${label} ${f.side === 'above' ? 'rose to' : 'fell to'} ${fmtPrice(f.q.price, f.q.precision)} (target ${fmtPrice(f.target, f.q.precision)}, ${fmtPct(f.q.pct)})`,
      );
      post('alert', L(`叮咚，有你的信！${text}`, `Ding-dong, mail for you! ${text}`), 'postman');
      try {
        new Notification(L('StardewTick · 价格提醒', 'StardewTick · Price Alert'), { body: text, silent: true });
      } catch {
        /* 通知不可用时忽略 */
      }
    }
  }, [quotes, alerts, setAlerts, post]);

  // ---------- 模拟交易撮合 ----------
  useEffect(() => {
    if (!paper || !paper.orders.some((o) => o.status === 'open')) return;
    const { account, filled } = matchOrders(paper, quotes);
    if (filled.length === 0 && account === paper) return;
    setPaper(account);
    for (const o of filled) {
      if (o.status === 'filled') {
        sfx.fill();
        const px = fmtPrice(o.fillPrice, quotes[o.secid]?.precision ?? 2);
        const label = stockName(o.secid, o.name, quotes[o.secid]);
        post(
          'trade',
          o.side === 'buy'
            ? L(
                `你要的货到了：买入 ${label} ${o.qty} 股，成交价 ${px}，手续费 ${(o.fee ?? 0).toFixed(2)} 元。我替你收进仓库了。`,
                `Order filled: Bought ${o.qty} sh ${label} @ ${px} (fee ${(o.fee ?? 0).toFixed(2)} CNY). Safely stored in the silo.`,
              )
            : L(
                `卖掉啦：${label} ${o.qty} 股，成交价 ${px}${o.pnl != null ? `，这笔${o.pnl >= 0 ? '赚了' : '亏了'} ${Math.abs(o.pnl).toFixed(2)} 元` : ''}。`,
                `Sold ${o.qty} sh ${label} @ ${px}${o.pnl != null ? ` (${o.pnl >= 0 ? 'profit' : 'loss'} ${Math.abs(o.pnl).toFixed(2)} CNY)` : ''}.`,
              ),
          'shopkeeper',
        );
      } else if (o.status === 'rejected') {
        sfx.error();
        const label = stockName(o.secid, o.name, quotes[o.secid]);
        post(
          'warn',
          L(
            `这张单子办不了：${o.side === 'buy' ? '买入' : '卖出'} ${label} ${o.qty} 股（${o.note ?? '条件不满足'}）。`,
            `Order rejected: ${o.side === 'buy' ? 'Buy' : 'Sell'} ${o.qty} sh ${label} (${o.note ?? 'conditions not met'}).`,
          ),
          'shopkeeper',
        );
      }
    }
    // 只在行情更新时撮合
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quotes]);

  // ---------- 自选操作 ----------
  const selectedItem =
    watch.find((w) => w.secid === selected) ?? (extraItem && extraItem.secid === selected ? extraItem : null) ?? watch[0] ?? null;

  const addItem = useCallback(
    (item: WatchItem) => {
      setWatch((list) => (list.some((w) => w.secid === item.secid) ? list : [...list, item]));
      setSelected(item.secid);
      if (extraItem?.secid === item.secid) setExtraItem(null);
    },
    [setWatch, setSelected, extraItem],
  );
  const removeItem = useCallback(
    (secid: string) => {
      setWatch((list) => list.filter((w) => w.secid !== secid));
      if (selected === secid) setSelected(null);
    },
    [setWatch, selected, setSelected],
  );
  const reorder = useCallback(
    (from: number, to: number) => {
      setWatch((list) => {
        const next = [...list];
        const [m] = next.splice(from, 1);
        next.splice(to, 0, m);
        return next;
      });
    },
    [setWatch],
  );

  // 方向键切换自选（不在输入框里时）
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || showSettings) return;
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      const idx = watch.findIndex((w) => w.secid === selectedItem?.secid);
      const next = watch[Math.max(0, Math.min(watch.length - 1, idx + (e.key === 'ArrowDown' ? 1 : -1)))];
      if (next && next.secid !== selectedItem?.secid) {
        sfx.select();
        setSelected(next.secid);
        e.preventDefault();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [watch, selectedItem, setSelected, showSettings]);

  // ---------- 今日活动（告示板委托用） ----------
  const [activityVer, setActivityVer] = useState(0);
  useEffect(() => {
    const on = () => setActivityVer((v) => v + 1);
    window.addEventListener('pelican:activity', on);
    return () => window.removeEventListener('pelican:activity', on);
  }, []);
  useEffect(() => {
    if (selectedItem) track('visit', selectedItem.secid);
  }, [selectedItem?.secid]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- 告示板：每日委托 ----------
  const [questState, setQuestState] = useStored<QuestState>(`${ns}quests`, EMPTY_QUESTS);
  const todayStr = localTime('A', now).date;
  const questCtx: QuestCtx = useMemo(
    () => ({
      date: todayStr,
      activity: readActivity(todayStr),
      diaryLen: load<string>(`diary:${todayStr}`, '').replace(/\s/g, '').length,
      paper,
      watch,
      now,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [todayStr, activityVer, paper, watch, now],
  );
  // 新的一天抽新委托
  useEffect(() => {
    // 任务池调整过（比如去掉了某个委托）时也重新抽
    if (questState.date === todayStr && questState.ids.length && questState.ids.every((id) => questById(id))) return;
    const ids = drawQuests(questCtx);
    setQuestState((s) => ({ ...EMPTY_QUESTS, ...s, date: todayStr, ids, done: s.date === todayStr ? s.done.filter((id) => ids.includes(id)) : [] }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [todayStr]);
  // 检查完成情况并发奖励
  useEffect(() => {
    if (questState.date !== todayStr) return;
    const newly = questState.ids.filter((id) => !questState.done.includes(id) && questById(id)?.done(questCtx));
    if (!newly.length) return;
    const done = [...questState.done, ...newly];
    const full = questState.ids.every((id) => done.includes(id));
    const yesterday = addDays(todayStr, -1);
    setQuestState((s) => ({
      ...s,
      done,
      stars: s.stars + newly.length + (full ? 1 : 0),
      streak: full ? (s.lastFull === yesterday ? s.streak + 1 : 1) : s.streak,
      lastFull: full ? todayStr : s.lastFull,
    }));
    sfx.coin();
    for (const id of newly) {
      const q = questById(id)!;
      post('quest', L(`委托「${q.title}」完成了，谢谢你！送你一颗心。`, `Quest "${q.title}" complete—thank you! Here's a heart.`), q.npc as NpcId);
    }
    if (full) {
      post(
        'quest',
        L('咕咕！（今天的委托全部完成，小鸡围着你转了三圈。）', 'Cluck cluck! (All daily quests done—the chicken spins around you three times.)'),
        'chicken',
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questCtx]);
  const lang = getLang();
  const questViews = useMemo(
    () =>
      questState.ids
        .map((id) => questById(id))
        .filter((q): q is NonNullable<typeof q> => !!q)
        .map((def) => ({ def, done: questState.done.includes(def.id), progress: def.progress?.(questCtx) ?? '' })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [questState, questCtx, lang],
  );

  // ---------- 林奶奶的冷静提醒 ----------
  const [grannyAt, setGrannyAt] = useStored<number>(`${ns}grannyAt`, 0);
  useEffect(() => {
    const times = questCtx.activity.orderTimes.filter((t) => Date.now() - t < 10 * 60_000);
    if (times.length >= 5 && Date.now() - grannyAt > 3600_000) {
      setGrannyAt(Date.now());
      post(
        'warn',
        L(
          '孩子，十分钟里下了好几张单子了。歇一歇，喝口茶，想清楚了再来。',
          'Dear, that is a lot of orders in ten minutes. Have some tea, catch your breath, and think it through.',
        ),
        'granny',
      );
    }
    // 深夜还开着（且不是美股交易时段）
    const hour = new Date(now).getHours();
    if (hour >= 1 && hour < 5 && marketState('US', now) !== 'open' && localTime('A', grannyAt).date !== todayStr) {
      setGrannyAt(Date.now());
      post('info', L('这么晚了还不睡呀？行情明天还在，身体要紧。', 'Still up so late? The market will be here tomorrow—get some rest.'), 'granny');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activityVer, now]);

  // ---------- 小镇日历 ----------
  const [showCalendar, setShowCalendar] = useState(() => new URLSearchParams(location.search).get('open') === 'calendar');
  const [calNotes, setCalNotes] = useStored<CalNote[]>('calNotes', []);
  const [earningsCache, setEarningsCache] = useStored<{ date: string; key: string; items: EarningsItem[]; at?: number; failed?: number }>('earningsCache', {
    date: '',
    key: '',
    items: [],
  });
  const earningsKey = useMemo(
    () => `${lang}:${[...new Set([...watch.filter(w => w.market !== 'CRYPTO').map((w) => w.secid), ...BIG_COMPANIES.map((b) => b.secid)])].sort().join(',')}`,
    [watch, lang],
  );
  useEffect(() => {
    const bridge = window.pelican?.market;
    if (demo || !bridge?.earnings) return;
    // 每天刷新一次；上次有获取失败的，过 30 分钟再补
    const fresh = earningsCache.date === todayStr && earningsCache.key === earningsKey;
    if (fresh && !(earningsCache.failed && Date.now() - (earningsCache.at ?? 0) > 30 * 60_000)) return;
    const names = new Map<string, string>([
      ...BIG_COMPANIES.map((b) => [b.secid, b.name] as const),
      ...watch.map((w) => [w.secid, stockName(w.secid, w.name)] as const),
    ]);
    const secidList = earningsKey.slice(lang.length + 1).split(',').filter(Boolean);
    let cancelled = false;
    void bridge
      .earnings(secidList.map((secid) => ({ secid, name: names.get(secid) ?? secid })))
      .then((r) => {
        if (cancelled || !r.ok || !r.data) return;
        // 部分失败时保留上次拿到的那些
        const got = new Set(r.data.items.map((i) => i.secid));
        const kept = r.data.failed ? earningsCache.items.filter((i) => !got.has(i.secid)) : [];
        setEarningsCache({ date: todayStr, key: earningsKey, items: [...r.data.items, ...kept], at: Date.now(), failed: r.data.failed });
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demo, todayStr, earningsKey, Math.floor(now / (30 * 60_000))]);
  const calExtra = useMemo(
    () => [...earningsEvents(earningsCache.items, new Set(watch.map((w) => w.secid))), ...noteEvents(calNotes)],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [earningsCache, calNotes, watch, lang],
  );
  const upcoming = useMemo(
    () =>
      eventsBetween(todayStr, addDays(todayStr, 14), calExtra)
        .filter((e) => e.kind !== 'expiry' || e.important)
        // 今天已经过去的就不列了
        .filter((e) => !(e.date === todayStr && e.time && e.time < localTime('A', now).hhmm))
        .slice(0, 14),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [todayStr, calExtra, Math.floor(now / 60_000), lang],
  );
  const openCalendar = useCallback(() => {
    sfx.select();
    setShowCalendar(true);
    track('calendar');
  }, []);
  // 每天第一次打开时，镇长念一下今明两天的大事
  const [briefDate, setBriefDate] = useStored<string>(`${ns}calBrief`, '');
  useEffect(() => {
    if (briefDate === todayStr) return;
    const tomorrow = addDays(todayStr, 1);
    const evs = eventsBetween(todayStr, tomorrow, calExtra).filter((e) => e.important);
    setBriefDate(todayStr);
    if (!evs.length) return;
    const fmt = (e: CalEvent) =>
      L(
        `${e.date === todayStr ? '今天' : '明天'}${e.time ? ` ${e.time}` : ''} ${e.title}${e.estimated ? '（预计）' : ''}`,
        `${e.date === todayStr ? 'Today' : 'Tomorrow'}${e.time ? ` ${e.time}` : ''} ${e.title}${e.estimated ? ' (est.)' : ''}`,
      );
    post(
      'calendar',
      L(
        `日程提醒：${evs.slice(0, 4).map(fmt).join('；')}${evs.length > 4 ? ` 等 ${evs.length} 件事` : ''}。详情翻翻日历。`,
        `Upcoming: ${evs.slice(0, 4).map(fmt).join('; ')}${evs.length > 4 ? ` (+${evs.length - 4} more)` : ''}. Check the Calendar for details.`,
      ),
      'mayor',
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [todayStr, calExtra]);

  // ---------- 主题 ----------
  const season = settings.season === 'auto' ? currentSeason(now) : settings.season;
  const up = settings.colorMode === 'redUp' ? RED : GREEN;
  const down = settings.colorMode === 'redUp' ? GREEN : RED;
  const colors: ChartColors = useMemo(
    () => ({
      up,
      down,
      line: '#2f63b5',
      avg: '#e08a1e',
      grid: SEASON_GRID[season],
      base: '#9a6a3c',
      fill: 'rgba(47, 99, 181, 0.12)',
    }),
    [up, down, season],
  );

  const toggleMini = async () => {
    const next = !mini;
    if (window.pelican) await window.pelican.win.setMini(next);
    setMini(next);
  };

  // 截图/调试用：?open=mini 启动即进入迷你模式
  useEffect(() => {
    if (new URLSearchParams(location.search).get('open') === 'mini') void toggleMini();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const style = { '--up': up, '--down': down } as React.CSSProperties;

  if (mini) {
    return (
      <div className={`app is-mini season-${season}`} style={style}>
        <TitleBar mini demo={demo} onToggleMini={toggleMini} onOpenSettings={() => setShowSettings(true)} />
        <div className="mini-body panel">
          <Watchlist
            compact
            api={api}
            items={watch}
            quotes={quotes}
            selected={selectedItem?.secid ?? null}
            onSelect={setSelected}
            onAdd={addItem}
            onRemove={removeItem}
            onReorder={reorder}
          />
        </div>
        <StatusBar conn={conn} now={now} refreshSec={settings.refreshSec} />
      </div>
    );
  }

  return (
    <div className={`app season-${season} ${focus ? 'is-focus' : ''}`} style={style}>
      {/* 专注看盘：去掉标题牌、木框和状态栏，只留盘面 */}
      {!focus && (
        <TitleBar mini={false} demo={demo} onToggleMini={toggleMini} onOpenSettings={() => setShowSettings(true)} onOpenCalendar={openCalendar} />
      )}
      <main className={`layout ${focus ? 'is-focus' : ''}`}>
        <Watchlist
          api={api}
          items={watch}
          quotes={quotes}
          selected={selectedItem?.secid ?? null}
          onSelect={setSelected}
          onAdd={addItem}
          onRemove={removeItem}
          onReorder={reorder}
        />
        <ChartPanel
          key={`${demo ? 'demo' : 'live'}-${lang}`}
          api={api}
          item={selectedItem}
          quote={selectedItem ? quotes[selectedItem.secid] ?? null : null}
          colors={colors}
          tick={tick}
          focus={focus}
          onToggleFocus={toggleFocus}
          watch={watch}
          onSelect={setSelected}
        />
        <DetailPanel
          item={selectedItem}
          quote={selectedItem ? quotes[selectedItem.secid] ?? null : null}
          quotes={quotes}
          holding={selectedItem ? holdings[selectedItem.secid] ?? null : null}
          alert={selectedItem ? alerts[selectedItem.secid] ?? null : null}
          paper={paper}
          onPaper={setPaper}
          onHolding={(h) =>
            selectedItem &&
            setHoldings((all) => {
              const next = { ...all };
              if (h) next[selectedItem.secid] = h;
              else delete next[selectedItem.secid];
              return next;
            })
          }
          onAlert={(a) =>
            selectedItem &&
            (a && track('alert'),
            setAlerts((all) => {
              const next = { ...all };
              if (a) next[selectedItem.secid] = a;
              else delete next[selectedItem.secid];
              return next;
            }))
          }
        />
        <MarketBoard
          quotes={quotes}
          now={now}
          demo={demo}
          onPick={(secid, market, name) => {
            sfx.select();
            track('market');
            if (!watch.some((w) => w.secid === secid)) setExtraItem({ secid, code: secid.split('.')[1], name, market });
            setSelected(secid);
          }}
        />
        <BulletinBoard
          entries={bulletin}
          now={now}
          onClear={() => setBulletin([])}
          quests={questViews}
          stars={questState.stars}
          streak={questState.streak}
          upcoming={upcoming}
          onOpenCalendar={openCalendar}
          shipments={shipments}
          onViewShipping={() => track('shipping')}
        />
      </main>
      {!focus && <StatusBar conn={conn} now={now} refreshSec={settings.refreshSec} />}
      {!focus && <Ground chicken={settings.chicken} />}
      {settings.seasonFx && !focus && <SeasonFx season={season} />}
      {showSettings && <SettingsDialog settings={settings} onChange={setSettings} onClose={() => setShowSettings(false)} />}
      {showCalendar && (
        <CalendarDialog
          extra={calExtra}
          notes={calNotes}
          onNotes={setCalNotes}
          now={now}
          onClose={() => setShowCalendar(false)}
          onPickStock={(secid, name) => {
            const market = secid.startsWith('116.') ? 'HK' : /^10[567]\./.test(secid) ? 'US' : 'A';
            if (!watch.some((w) => w.secid === secid)) setExtraItem({ secid, code: secid.split('.')[1], name, market });
            setSelected(secid);
            setShowCalendar(false);
          }}
        />
      )}
    </div>
  );
}
