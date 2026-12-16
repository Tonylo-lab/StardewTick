# 🐔 StardewTick

<p align="center">
  <b>English</b> | <a href="README.zh-CN.md">简体中文</a>
</p>

> A cozy, pixel-art open-source desktop stock viewer inspired by *Stardew Valley* — built for folks who love both farming and watching the markets.

![StardewTick Main Interface](docs/screenshot-main-en.png)

Open it and step into a warm wooden town exchange: your watchlist hangs on the left timber frame, crisp pixel charts sit on parchment in the middle, paper trading sits on the right, a town bulletin board with daily quests and a shipping bin rests below, and a tiny pixel chicken strolls across the seasonal grass at the bottom.

And behind the cozy pixel art is **real market data** across **China A-shares, Hong Kong, US stocks, and Binance / Bybit / OKX crypto spot markets**.

---

## ✨ Features

| | |
|---|---|
| 📈 **Real Market Quotes** | Live quotes for China A-shares (SSE / SZSE / BSE, indexes, ETFs), Hong Kong stocks, and US stocks |
| 🔍 **Fast Search** | Search by ticker, Chinese name, or pinyin initials (e.g. `AAPL`, `00700`, `gzmt`) |
| 🪙 **Crypto Spot Markets** | Binance first, plus Bybit and OKX. Search `BTC` in All or Crypto to see exchange-logo-labelled pairs, with 24/7 quotes, UTC intraday charts, daily/weekly/monthly candles and price alerts — view-only, no trading-account connection |
| ✕ **Quick Indicator Removal** | Hover over an indicator name to reveal its close button; one click removes and saves the change, including sub-panes and collapsed legends |
| 🖍 **Pixel Intraday Chart** | Low-res canvas with nearest-neighbor scaling for true pixel-block lines, VWAP, previous-close line, volume bars, and crosshair |
| 🕯 **K-Line Charts** | Daily / Weekly / Monthly forward-adjusted candlesticks with scroll zoom and drag pan |
| 📊 **30 Indicators + Interactive Legend** | Click any indicator right on the K-line legend to edit periods, add/remove lines (MA/EMA/VOL/RSI/BIAS/WR), customize per-line colors & widths, toggle visibility, or remove — or open the searchable 30-indicator catalog |
| ✏️ **28 Drawing Tools** | TradingView-style left toolbar in 6 groups: trendlines/rays/channels, horizontal/vertical lines, Fibonacci retracement/extension, shapes/brush, ABCD/XABCD/Elliott waves, text/callout/price range measure — with magnet snap, continuous drawing, lock, hide, and per-symbol auto-save |
| 🎨 **Drawing Style Bar** | Click any drawing to pop up its style bar: preset & custom colors, line width (1–4px), solid / dashed / dotted lines, shape fill toggle, and font size |
| 🧽 **Middle-Click Eraser** | Hold the mouse wheel (middle button) and drag across drawings to erase them — indicators stay untouched |
| 📏 **Shift-Click Measure** | Hold `Shift` and click on the K-line chart to quickly preview price delta, percentage change, bar count, and duration without saving a drawing |
| ⭐ **Floating Favorites Bar** | Star your favorite drawing tools to pin them on a draggable floating bar (constrained within the chart pane in normal mode, free anywhere in focus mode) |
| 🔲 **Focus Mode** | Press `F` (or click Focus) to hide the title bar, wooden frames, and status bar so the chart fills the entire window; `Esc` to exit, `↑` `↓` to cycle through your watchlist |
| 🧾 **Local Paper Trading** | Practice with virtual funds: limit & market orders, CN 100-share lots & T+1 settlement, commission & stamp duty, reference FX conversion, and full order ledger — **strictly local, never connects to any broker** |
| 📅 **Town Calendar** | FOMC meetings, US & CN macro releases, exchange holidays, futures expiry, online earnings schedules (A-shares & US), seasonal transitions, and custom local notes |
| 📋 **Bulletin Board Quests** | 3 daily quests encouraging healthy market habits (journaling, reviewing watchlist, checking macro calendar, not chasing market orders) with hearts and streaks |
| 📦 **Shipping Bin** | End-of-day harvest receipt per market grading your watchlist crops (Gold Star / Thriving / Steady / Wilted / Crow Attack) alongside daily paper-trading P&L |
| 💬 **Villager Messages** | Original townsfolk announce market bells, price alerts, paper fills, quest rewards, connection recovery, and Granny Lin's cool-down reminders |
| 🍂 **Full Four-Season Themes** | Complete Spring / Summer / Fall / Winter visual themes (wood frames, parchment tint, floor tiles, ground, plaques, and toggleable falling petals, leaves, or snow) that can follow the calendar automatically |
| 🌏 **Global Markets Board** | Live open/closed/holiday status and local clocks for CN, HK, and US exchanges, plus clickable SSE, HSI, and S&P 500 indexes |
| 🔔 **Price Alerts & Manual Holdings** | One-shot above/below price alerts with bell SFX & desktop notifications; manual position tracker for real holdings |
| 📔 **Market Journal** | Daily auto-saved trading diary stored locally |
| 📌 **Mini Mode** | Shrink into a compact always-on-top corner widget |
| 🌐 **Bilingual UI** | Switch between **English** and **简体中文** anytime in Settings (auto-detects system language on first run) |
| 🎵 **8-bit Sound FX & Demo Mode** | Real-time WebAudio chiptune sound effects (toggleable), Red-Up / Green-Up color switch, and a 100% offline Demo Mode with fictional town companies |

### 📸 Gallery

![Four-Season Themes Comparison](docs/screenshot-seasons.png)

![Focus Mode with Styled Drawings & Multi-Indicators](docs/screenshot-focus.png)

<table>
<tr>
<td><img src="docs/screenshot-calendar-en.png" alt="Town Calendar" /></td>
<td><img src="docs/screenshot-paper.png" alt="Paper Trading Ledger" /></td>
</tr>
<tr>
<td><img src="docs/screenshot-shipping.png" alt="Shipping Bin" /></td>
<td><img src="docs/screenshot-intraday.png" alt="Pixel Intraday & Villager Messages" /></td>
</tr>
<tr>
<td><img src="docs/screenshot-indicators.png" alt="Indicator Catalog" /></td>
<td><img src="docs/screenshot-settings.png" alt="Settings & Language Switch" /></td>
</tr>
</table>

<p align="center">
  <img src="docs/screenshot-mini.png" alt="Mini Always-on-Top Mode" width="240" />
</p>

---

### ⌨️ Shortcuts & Controls

| Action | Effect |
|---|---|
| `F` | Toggle Focus Mode (borderless full-window chart) |
| `Shift + Click` | Quick temporary measure on K-line chart (move to preview, click again to freeze, click elsewhere or `Esc` to clear) |
| `Esc` | Clear measurement → Cancel active drawing → Deselect drawing → Exit Focus Mode |
| Hold Middle Mouse & Drag | Eraser: wipe drawings you brush over (ignores indicators and locked drawings) |
| Click Drawing | Select drawing and show its floating style bar (color, width, solid/dashed/dotted, fill, font size) |
| `Delete` / `Backspace` | Delete selected drawing |
| Double-click Text / Callout | Edit annotation text |
| `↑` `↓` | Switch between watchlist stocks |

---

## 📦 Download

Go to [Releases](https://github.com/Tonylo-lab/StardewTick/releases) and download `StardewTick-x.y.z-portable.exe` (Windows x64 portable — double-click to run, no installer needed).

Current version: **v0.1.1** · [Changelog](CHANGELOG.md). Settings show Live / Demo mode only; stock quote routing is managed internally. Exchange availability depends on your network and region, and quotes may be delayed.

> Windows SmartScreen may warn about an "Unknown publisher" because this open-source hobby project does not purchase a commercial code-signing certificate. Click **More info → Run anyway** to launch.

---

## 🛠 Run from Source

Requires [Node.js](https://nodejs.org/) 20+ and [pnpm](https://pnpm.io/).

```bash
pnpm install        # Install dependencies
pnpm dev            # Development mode with hot reload
pnpm test           # Run offline unit tests (quote & parser logic)
pnpm e2e            # End-to-end test for drawing, eraser, styles, favorites bar & focus mode (online)
pnpm e2e:measure    # End-to-end test for Shift-click quick measurement & borderless focus mode (online)
pnpm e2e:market     # End-to-end test for BTC venue search, settings & hover-to-remove indicators (online)
pnpm typecheck      # TypeScript type check
pnpm dist           # Build Windows portable exe into release/
```

Other scripts:

```bash
pnpm build && pnpm start                               # Launch built app
pnpm build && node scripts/screenshot.mjs out.png      # Capture a window screenshot
python scripts/gen_assets.py                           # Regenerate base pixel assets (requires Pillow)
python scripts/gen_tool_icons.py                       # Regenerate drawing toolbar icons
python scripts/gen_season_assets.py                    # Regenerate 4-season textures & particles
python scripts/gen_town_assets.py                      # Regenerate town NPCs, crops & calendar icons
```

Screenshots and E2E tests use a temporary `userData` directory by default so they never touch your personal watchlist, drawings, or paper account.

```bash
# Debug / screenshot query parameters:
#   seed={...}                                    Pre-populate localStorage keys before boot
#   open=focus|mini|settings|indicators|calendar  Open a specific view/dialog on launch
#   flyout=lines                                  Expand a drawing tool group on launch
#   debug                                         Expose KLineChart instance on window.__chart
```

---

## 🗂 Project Structure

```
electron/
  main.cjs              Main process: frameless window, IPC, mini mode, screenshot harness
  preload.cjs           Secure renderer bridge (contextIsolation + sandbox)
  i18n.cjs              Main-process bilingual helper synced with renderer language
  market.cjs            Market data service: multi-provider failover, cooldown, caching
  calendar.cjs          Online earnings date fetcher (EastMoney A-share filings & Nasdaq US)
  sanitize.cjs          Zero-price & malformed OHLC quote/bar sanitizer
  symbols.cjs           Unified symbol format ("marketCode.ticker") & index map
  providers/
    tencent.cjs         Tencent Finance adapter
    eastmoney.cjs       EastMoney adapter
src/renderer/
  App.tsx               Top-level state: quote polling, alerts, paper matching, quests, shipping, theme
  components/           UI panels (Watchlist, ChartPanel, KlineChart, ChartLegend, IntradayChart,
                        DrawingToolbar, IndicatorDialog, DetailPanel, PaperTrade, MarketBoard,
                        BulletinBoard, CalendarDialog, SettingsDialog, SeasonFx, Ground...)
  lib/
    i18n.ts             Bilingual zh/en helper & known symbol display names
    marketClock.ts      CN/HK/US sessions, holiday-aware market status, intraday axis
    holidays.ts         NYSE/Nasdaq rules + CN/HK public & projected lunar holidays
    calendar.ts         FOMC, macro data, holidays, expiry, earnings & seasonal events
    paper.ts            Local paper-trading engine (order matching, fees, T+1, valuation)
    quests.ts           Daily quest pool & deterministic daily draw
    shipping.ts         End-of-day harvest receipt & crop grading
    town.ts             Original townsfolk personas
    drawingTools.ts     28 drawing tools, groups & style helpers
    overlays.ts         12 custom KLineChart overlays (arrow, shapes, fib ext, measure, waves...)
    measure.ts          Shift-click temporary measurement calculations & formatting
    eraser.ts           Hit-testing geometry for middle-click wheel eraser
    indicators.ts       30-indicator catalog + custom ATR, Donchian Channel & ENE
    demo.ts             Offline demo companies & random-walk simulator
    sound.ts            8-bit WebAudio chiptune synthesizer
  assets/               Generated pixel art & Fusion Pixel Font
scripts/                Dev launcher, asset generators, screenshot & E2E scripts
test/                   Offline unit tests
```

### Extending StardewTick

- **Add a drawing tool**: Implement `createPointFigures` in `src/renderer/lib/overlays.ts`, register it in `src/renderer/lib/drawingTools.ts`, add eraser geometry in `src/renderer/lib/eraser.ts`, and draw a 16×16 icon in `scripts/gen_tool_icons.py`.
- **Add an indicator**: Register it with `registerIndicator` and add catalog metadata in `src/renderer/lib/indicators.ts`.
- **Add a data provider**: Add a module in `electron/providers/` implementing `search / quotes / trends / kline` matching `src/renderer/types.ts`, then register it in `electron/market.cjs`.

---

## 📡 About Market Data

- Quotes are fetched from public web endpoints of **Tencent Finance** and **EastMoney**. They are **not official open APIs**, and fields or availability may change at any time.
- Tencent is preferred by default (more tolerant of frequent polling) with automatic fallback and cooldown on failures.
- Market open/closed status accounts for **US exchange holidays (NYSE/Nasdaq rules)** and **CN/HK fixed public holidays** (including half-day early closes). Lunar holiday dates for CN/HK are shown as estimates in the calendar — please refer to official exchange notices and the quote timestamp in the header.
- US stock quotes are delayed.

> ⚠️ **Disclaimer**: This software is for learning and entertainment only. Displayed market data may be delayed, incomplete, or inaccurate and **does not constitute investment advice**. StardewTick provides **local paper trading only** — it never connects to any brokerage or executes real-money trades.

---

## 🎨 Art & Copyright

- StardewTick is a **non-commercial fan-made project** inspired by *Stardew Valley*. It is **not affiliated with, endorsed by, or representative of ConcernedApe or the official game**.
- All pixel art assets in this repository (frames, buttons, icons, townsfolk portraits, crops, seasonal tiles, particles, chicken, app icon) are **100% original and generated procedurally via Python scripts** in `scripts/` — **zero game assets are included**.
- Contributors must also submit only original or properly licensed assets; please do not submit images, audio, or fonts extracted from any game.
- Font: [Fusion Pixel Font](https://github.com/TakWolf/fusion-pixel-font) (SIL Open Font License 1.1).
- Charting: [KLineChart](https://github.com/klinecharts/KLineChart) (Apache License 2.0).

---

## 🌱 Contributing

Issues and Pull Requests are welcome! Some ideas to grow together:

- 🎨 More original pixel themes: rainy day, night mode, festival decorations
- 🐄 More farm critters (e.g. a cow sunbathing when markets open)
- 📊 More technical indicators and drawing tools
- 🍎 macOS / Linux packaging & CI releases
- 🌐 Additional market data providers

## 📄 License

[MIT](LICENSE)
