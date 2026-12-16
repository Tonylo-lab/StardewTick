# 🐔 StardewTick · 鹈鹕镇交易所

<p align="center">
  <a href="README.md">English</a> | <b>简体中文</b>
</p>

> 一个田园像素风的开源桌面看盘软件，献给同时喜欢种田和看盘的玩家。

![StardewTick 主界面](docs/screenshot-main-zh.png)

打开它，就像走进小镇里的一间木头交易所：自选股挂在左边的木框里，中间的纸面上画着像素风的分时线和 K 线，右边是本地模拟交易和持仓记录，底下是带每日委托与出货箱的小镇公告栏，窗口最下面还有一只小鸡在四季草地上散步。

而它看的是**真实行情**：A 股、港股、美股，以及币安、Bybit、OKX 加密货币现货都支持。

---

## ✨ 功能

| | |
|---|---|
| 📈 **真实行情** | A 股（沪/深/北交所、指数、ETF）、港股、美股的实时报价 |
| 🔍 **快速搜索** | 支持代码、中文名、拼音首字母，例如 `gzmt` → 贵州茅台、`AAPL` → 苹果 |
| 🪙 **加密货币现货** | 币安优先，同时支持 Bybit、OKX；在「全部」或「加密」分类搜索 `BTC`，按交易所 Logo 区分交易对；支持 24/7 行情、UTC 分时、日/周/月 K 和价格提醒（仅看盘，不连接交易账户） |
| ✕ **指标快速删除** | 悬浮在指标名称上显示「×」，单击即删除并保存；主图、副图和收起的图例均可使用 |
| 🖍 **像素分时图** | 低分辨率画布 + 最近邻放大，线条是真正的像素块；带均价线、昨收线、成交量和十字光标 |
| 🕯 **K 线** | 日 / 周 / 月 K，前复权；滚轮缩放、拖动平移 |
| 📊 **30 个指标 + 可点击图例** | 盘面自带可收起的 HTML 图例，直接点击指标名就能修改参数、增减均线条数（MA/EMA/VOL/RSI 等）、单独设置每条线的颜色和粗细、隐藏或删除；也可打开指标面板搜索全部 30 个指标 |
| ✏️ **28 种画图工具** | 仿 TradingView 左侧工具栏，分 6 组：趋势线/射线/通道、水平/垂直线、斐波那契回撤/扩展、矩形/圆/三角形/画笔、ABCD/XABCD/三浪/五浪、文字/注释/价格区间测量；支持磁吸、连续绘图、锁定、隐藏，按股票自动保存 |
| 🎨 **画图样式栏** | 单击已画图形弹出浮动样式栏，可改颜色（含自定义取色）、粗细（1–4px）、实线/虚线/点线、形状填充、文字字号 |
| 🧽 **滚轮橡皮擦** | 像 TradingView 一样按住鼠标滚轮（中键）拖动即可擦除画图，指标不受影响 |
| 📏 **Shift 临时测量** | 普通光标下按住 `Shift` 单击 K 线主图，即可实时预览价差、涨跌幅、K 线根数与时长，再点一次定格，不占用画图列表 |
| ⭐ **收藏工具栏** | 在工具菜单里点星星收藏常用工具，会出现在可拖动的浮动工具条上（普通模式下限制在 K 线盘面内拖动，专注模式下可拖到窗口任意位置） |
| 🔲 **专注看盘** | 一键（或按 `F`）隐藏标题牌、木框与状态栏，让纯净盘面铺满整个窗口；`Esc` 退出，`↑` `↓` 切换股票 |
| 🧾 **本地模拟交易** | 用虚拟资金挂限价单 / 市价单练手：A 股整手与 T+1、佣金与印花税、港美股参考汇率折算、完整模拟账本（**只有本地模拟交易，不连接任何券商**） |
| 📅 **小镇日历** | 收录美联储议息（FOMC）、中美宏观数据与重要会议、三地休市、期指交割日、联网获取的个股财报日、换季与小镇节日，并支持自己记事 |
| 📋 **告示板委托** | 每天抽取 3 个鼓励好习惯的委托（写看盘日记、巡田看自选、翻日历、不追高下市价单等），完成可得爱心并累计连续天数 |
| 📦 **出货箱** | 每个市场收市后自动生成当天出货单，按涨跌把自选股评为金星品质 / 长势不错 / 普普通通 / 有点蔫了 / 被乌鸦叼走，并汇总当日模拟交易盈亏 |
| 💬 **镇民留言** | 原创小镇居民为你播报开市收市、价格提醒、模拟成交、委托奖励、线路恢复，以及林奶奶的防频繁交易与深夜休息提醒 |
| 🍂 **整套四季主题** | 春、夏、秋、冬完整换装（木框、纸面色调、地板、草地、标题牌及可开关的樱花瓣/树叶/枫叶/雪花飘落动画），支持跟随日历自动换季 |
| 🌏 **三地集市** | A 股、港股、美股的开市/休市/节假日状态与当地时间，以及可点击查看的上证、恒指、标普 500 |
| 🔔 **价格提醒 & 手动持仓** | 涨到 / 跌到目标价时响铃、弹系统通知并贴到公告栏；支持手动记录真实持仓估算盈亏 |
| 📔 **看盘日记** | 每天一页，自动保存在本机 |
| 📌 **迷你模式** | 一键缩成置顶小窗，挂在桌面角落盯盘 |
| 🌐 **中英文双语界面** | 在「设置」中可随时切换简体中文 / English，首次启动自动跟随系统语言 |
| 🎵 **8-bit 音效 & 演示模式** | WebAudio 实时合成像素音效（可关闭）、红涨绿跌 / 绿涨红跌切换，以及完全离线的虚构小镇公司演示模式 |

### 📸 界面预览

![四季主题对比](docs/screenshot-seasons.png)

![专注看盘：多指标、自定义样式画图与样式栏](docs/screenshot-focus.png)

<table>
<tr>
<td><img src="docs/screenshot-calendar.png" alt="小镇日历" /></td>
<td><img src="docs/screenshot-paper.png" alt="模拟交易账本" /></td>
</tr>
<tr>
<td><img src="docs/screenshot-shipping.png" alt="出货箱" /></td>
<td><img src="docs/screenshot-intraday.png" alt="像素分时与镇民留言" /></td>
</tr>
<tr>
<td><img src="docs/screenshot-indicators.png" alt="指标面板" /></td>
<td><img src="docs/screenshot-settings.png" alt="设置与语言切换" /></td>
</tr>
</table>

<p align="center">
  <img src="docs/screenshot-mini.png" alt="迷你模式" width="240" />
</p>

---

### ⌨️ 快捷键与操作

| 操作 | 作用 |
|---|---|
| `F` | 进入 / 退出专注看盘（隐藏标题牌、木框与状态栏，铺满窗口） |
| `Shift + 单击` | K 线图临时测量（移动光标预览，再单击定格，点别处或按 `Esc` 清除） |
| `Esc` | 清除临时测量 → 取消正在画的图形 → 取消选中画图 → 退出专注看盘 |
| 按住滚轮拖动 | 橡皮擦：擦掉划过的画图（不会擦掉指标，锁定的画图也不擦） |
| 单击画图 | 选中并弹出样式栏：颜色（含自定义）、粗细、实线/虚线/点线、填充、字号 |
| `Delete` / `Backspace` | 删除选中的画图 |
| 双击文字 / 注释 | 修改标注文字 |
| `↑` `↓` | 在自选股之间切换 |

---

## 📦 下载使用

到 [Releases](https://github.com/Tonylo-lab/StardewTick/releases) 下载 `StardewTick-x.y.z-portable.exe`，双击即可运行，无需安装。

当前版本 **v0.1.1** · [更新日志](CHANGELOG.md)。设置中仅显示实盘 / 演示模式，股票行情线路由程序自动管理。交易所接口的可用性取决于网络与地区，行情可能延迟。

> Windows 可能提示“未知发布者”，因为这个开源小项目没有购买代码签名证书。点“更多信息 → 仍要运行”即可。

---

## 🛠 从源码运行

需要 [Node.js](https://nodejs.org/) 20 以上和 [pnpm](https://pnpm.io/)。

```bash
pnpm install        # 安装依赖（国内网络会通过 .npmrc 里的镜像下载 Electron）
pnpm dev            # 开发模式，界面改动会热更新
pnpm test           # 运行单元测试（离线，测试行情解析与数据清洗逻辑）
pnpm e2e            # 端到端测试：用真实鼠标/键盘事件测试画图、橡皮擦、样式栏、收藏栏、专注模式（需联网）
pnpm e2e:measure    # 端到端测试：测试 Shift 临时测量与无边框专注看盘模式（需联网）
pnpm e2e:market     # 端到端测试：BTC 交易所搜索、设置和指标悬浮删除（需联网）
pnpm typecheck      # TypeScript 类型检查
pnpm dist           # 打包成 Windows 免安装 exe，输出到 release/
```

其它脚本：

```bash
pnpm build && pnpm start                               # 用打包后的界面启动
pnpm build && node scripts/screenshot.mjs out.png      # 截一张窗口截图
python scripts/gen_assets.py                           # 重新生成基础像素素材（需要 Pillow）
python scripts/gen_tool_icons.py                       # 重新生成画图工具栏图标
python scripts/gen_season_assets.py                    # 重新生成四季边框、地板与飘落物素材
python scripts/gen_town_assets.py                      # 重新生成镇民头像、作物与日历图标
```

截图和端到端测试默认使用临时的独立数据目录，不会改动你平时使用的自选、画图等数据。

```bash
# 截图辅助参数（仅用于截图/调试）
#   seed={...}                                    启动前写入本地存储（值为 null 表示删除）
#   open=focus|mini|settings|indicators|calendar  直接打开某个界面或弹窗
#   flyout=lines                                  展开某组画图工具
#   debug                                         把图表实例挂到 window.__chart
```

---

## 🗂 项目结构

```
electron/
  main.cjs              主进程：无边框窗口、IPC、迷你模式、截图/测试脚本驱动
  preload.cjs           向界面暴露的安全接口（contextIsolation + sandbox）
  i18n.cjs              主进程双语模块（随界面语言 IPC 同步）
  market.cjs            行情服务：多数据源自动切换、冷却、缓存
  calendar.cjs          财报日联网获取（东方财富 A 股预约披露 / Nasdaq 美股财报日）
  sanitize.cjs          异常 0 价与脏数据清洗
  symbols.cjs           证券代码规则（统一使用“市场编号.代码”格式）与全球指数映射
  providers/
    tencent.cjs         腾讯财经适配器
    eastmoney.cjs       东方财富适配器
src/renderer/
  App.tsx               顶层状态管理：轮询、提醒、模拟撮合、每日委托、出货箱、日历、主题
  components/           界面组件（自选、分时图、K 线、可点击图例、画图工具栏、指标面板、
                        行情详情、模拟交易与账本、三地集市、公告栏、小镇日历、设置、四季飘落……）
  lib/
    i18n.ts             中英文双语工具与常用标的中英文名映射
    marketClock.ts      三地交易时段、含节假日的开市判断、分时横轴
    holidays.ts         美股休市规则 + A 股/港股公历节日与预计农历节日
    calendar.ts         FOMC、中美宏观数据、休市、交割日、财报与换季日程
    paper.ts            本地模拟交易撮合引擎（费率、T+1、挂单、估值）
    quests.ts           每日委托池与按日固定抽题
    shipping.ts         收市出货单生成与作物评级
    town.ts             小镇原创居民设定
    drawingTools.ts     28 种画图工具目录、分组与样式读写
    overlays.ts         12 个自定义画图工具（箭头、形状、斐波那契扩展、测量、波浪……）
    measure.ts          Shift 临时测量的数值与时长格式化
    eraser.ts           滚轮橡皮擦的几何命中检测
    indicators.ts       30 个指标目录与 3 个自定义指标（ATR、唐奇安通道、ENE）
    demo.ts             演示模式的虚构小镇公司与随机游走行情
    sound.ts            8-bit WebAudio 音效合成
  assets/               原创像素素材与字体
scripts/                开发启动、像素素材生成、截图与端到端测试脚本
test/                   离线单元测试
```

### 想加一个画图工具、指标或数据源？

- **画图工具**：在 `src/renderer/lib/overlays.ts` 里实现 `createPointFigures`，在 `drawingTools.ts` 加入分组，在 `eraser.ts` 补上命中检测，并在 `scripts/gen_tool_icons.py` 画一个 16×16 图标。
- **指标**：在 `src/renderer/lib/indicators.ts` 里用 `registerIndicator` 写好计算，并补上中英文目录信息。
- **数据源**：在 `electron/providers/` 新建适配器实现 `search / quotes / trends / kline`（返回格式见 `src/renderer/types.ts`），并在 `electron/market.cjs` 注册即可。

---

## 📡 关于行情数据

- 行情来自**腾讯财经**和**东方财富**的公开网页接口。它们**不是官方开放 API**，字段和可用性可能随时变化。
- 默认优先使用腾讯（对频繁刷新更宽容），失败时自动切换到东方财富并进入冷却期。状态栏会显示当前使用的线路。
- 开市状态已接入**美股（NYSE/Nasdaq）休市规则**以及 **A 股、港股的公历固定节日**（包含已知半日市提前收盘）；A 股、港股的农历节日与调休在日历中标为「预计」，具体请以交易所公告及盘面行情时间为准。
- 美股为延时行情。

> ⚠️ **免责声明**：本软件仅供学习与娱乐，显示的数据可能延迟、缺失或错误，**不构成任何投资建议**。本软件**只有本地的模拟交易，不连接任何券商**，也不涉及真实证券账户或资金。

---

## 🎨 关于美术与版权

- 本项目是《星露谷物语》（*Stardew Valley*）玩家自制的非商业同人看盘工具，界面风格致敬这款游戏；**不代表 ConcernedApe 或游戏官方，与官方没有任何关联，也未获得其背书**。
- 仓库中的全部像素素材（边框、按钮、图标、镇民头像、作物、四季地板与飘落物、小鸡、应用图标）均由 `scripts/` 中的 Python 脚本原创绘制，**不包含任何游戏原版素材**。
- 请贡献者也只提交原创或明确允许再分发的素材，不要提交从游戏中提取的图片、音乐或字体。
- 字体使用 [Fusion Pixel Font](https://github.com/TakWolf/fusion-pixel-font)（SIL Open Font License 1.1）。
- 图表使用 [KLineChart](https://github.com/klinecharts/KLineChart)（Apache License 2.0）。

---

## 🌱 想一起种点什么？

欢迎 Issue 和 PR！一些可以继续扩展的方向：

- 🎨 更多原创像素主题：雨天、夜晚、节日装饰
- 🐄 更多小动物，比如开市时出来晒太阳的奶牛
- 📊 更多技术指标与画线工具
- 🍎 macOS / Linux 打包与自动发布
- 🌐 更多行情数据源

## 📄 许可证

[MIT](LICENSE)
