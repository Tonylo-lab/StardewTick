/**
 * 指标目录。KLineChart 自带 27 个指标，这里补充 3 个常用的：
 * ATR（真实波幅）、DC（唐奇安通道）、ENE（轨道线）。
 * （AVP 需要成交额数据，K 线接口不一定提供，所以不列出。）
 */
import { registerIndicator, type KLineData } from 'klinecharts';
import { L, isEn } from './i18n';

export type IndicatorPane = 'main' | 'sub';

type CatKey = 'trend' | 'osc' | 'vol' | 'volatility' | 'sentiment';
const CAT_LABEL: Record<CatKey, [string, string]> = {
  trend: ['趋势', 'Trend'],
  osc: ['摆动', 'Oscillator'],
  vol: ['量能', 'Volume'],
  volatility: ['波动', 'Volatility'],
  sentiment: ['情绪', 'Sentiment'],
};

export interface IndicatorMeta {
  name: string;
  readonly cn: string;
  /** 搜索用的原始中英文名 */
  cnRaw: string;
  enRaw: string;
  pane: IndicatorPane;
  defaults: number[];
  readonly paramNames: string[];
  readonly desc: string;
  descRaw: string;
  descEnRaw: string;
  readonly category: string;
  /** 线条数量可以自由增减（每个参数对应一条线），例如 MA 想放几根就放几根 */
  variable?: { min: number; max: number; readonly label: string };
}

/** 可变条数指标的上限 */
export const MAX_LINES = 10;

function ind(
  name: string,
  cnRaw: string,
  enRaw: string,
  pane: IndicatorPane,
  defaults: number[],
  zhParams: string[],
  enParams: string[],
  descRaw: string,
  descEnRaw: string,
  cat: CatKey,
  variable?: { min: number; max: number; zhLabel: string; enLabel: string },
): IndicatorMeta {
  return {
    name,
    cnRaw,
    enRaw,
    descRaw,
    descEnRaw,
    get cn() { return L(cnRaw, enRaw); },
    pane,
    defaults,
    get paramNames() { return isEn() ? enParams : zhParams; },
    get desc() { return L(descRaw, descEnRaw); },
    get category() { return L(CAT_LABEL[cat][0], CAT_LABEL[cat][1]); },
    ...(variable
      ? {
          variable: {
            min: variable.min,
            max: variable.max,
            get label() { return L(variable.zhLabel, variable.enLabel); },
          },
        }
      : {}),
  };
}

export const INDICATORS: IndicatorMeta[] = [
  // ---- 主图 ----
  ind('MA', '移动平均线', 'Moving Average', 'main', [5, 10, 30, 60], ['周期1', '周期2', '周期3', '周期4'], ['P1', 'P2', 'P3', 'P4'], '最常用的趋势线，收盘价的 N 日简单平均。条数可以自由增减。', 'Simple N-bar moving average of close price. Add or remove lines freely.', 'trend', { min: 1, max: MAX_LINES, zhLabel: 'MA', enLabel: 'MA' }),
  ind('EMA', '指数移动平均', 'Exponential MA', 'main', [6, 12, 20], ['周期1', '周期2', '周期3'], ['P1', 'P2', 'P3'], '对近期价格加权更高，比 MA 反应更快。条数可以自由增减。', 'Weights recent prices more heavily than MA. Add or remove lines freely.', 'trend', { min: 1, max: MAX_LINES, zhLabel: 'EMA', enLabel: 'EMA' }),
  ind('SMA', '平滑移动平均', 'Smoothed MA', 'main', [12, 2], ['周期', '权重'], ['Period', 'Weight'], '带权重的平滑均线。', 'Weighted smoothed moving average.', 'trend'),
  ind('BOLL', '布林带', 'Bollinger Bands', 'main', [20, 2], ['周期', '标准差倍数'], ['Period', 'StdDev'], '中轨为均线，上下轨为若干倍标准差，用来看波动区间。', 'Middle MA with upper/lower bands at N standard deviations.', 'volatility'),
  ind('ENE', '轨道线', 'Envelope', 'main', [10, 11, 9], ['周期', '上轨%', '下轨%'], ['Period', 'Upper %', 'Lower %'], '均线上下按固定百分比画出轨道。', 'Fixed-percentage upper and lower channels around a moving average.', 'volatility'),
  ind('DC', '唐奇安通道', 'Donchian Channel', 'main', [20], ['周期'], ['Period'], 'N 日最高价与最低价构成的通道，海龟交易法的经典工具。', 'Highest high and lowest low over N bars—the classic Turtle Trading channel.', 'trend'),
  ind('SAR', '抛物线转向', 'Parabolic SAR', 'main', [2, 2, 20], ['起始加速', '步长', '最大加速'], ['Start', 'Step', 'Max'], '在 K 线上方/下方打点，用来跟踪止损和趋势反转。', 'Dots above/below candles to trail stops and spot reversals.', 'trend'),
  ind('BBI', '多空指标', 'Bull & Bear Index', 'main', [3, 6, 12, 24], ['周期1', '周期2', '周期3', '周期4'], ['P1', 'P2', 'P3', 'P4'], '多条均线的平均值，价格在其上方偏多。', 'Composite average of four MAs; bullish when price stays above.', 'trend'),
  // ---- 副图 ----
  ind('VOL', '成交量', 'Volume', 'sub', [5, 10, 20], ['均量1', '均量2', '均量3'], ['MA1', 'MA2', 'MA3'], '成交量柱及均量线。均量线条数可以自由增减。', 'Volume bars with moving averages. Add or remove MA lines freely.', 'vol', { min: 0, max: MAX_LINES, zhLabel: '均量', enLabel: 'VMA' }),
  ind('MACD', '指数平滑异同', 'MACD', 'sub', [12, 26, 9], ['短周期', '长周期', '信号周期'], ['Fast', 'Slow', 'Signal'], 'DIF、DEA 与柱状图，判断趋势强弱与金叉死叉。', 'DIF, DEA, and histogram for trend momentum and crossovers.', 'trend'),
  ind('KDJ', '随机指标', 'Stochastic KDJ', 'sub', [9, 3, 3], ['周期', 'K 平滑', 'D 平滑'], ['Period', 'K Smooth', 'D Smooth'], '衡量收盘价在近期高低区间中的位置，判断超买超卖。', 'Measures close within recent high-low range to gauge overbought/oversold.', 'osc'),
  ind('RSI', '相对强弱', 'Relative Strength Index', 'sub', [6, 12, 24], ['周期1', '周期2', '周期3'], ['P1', 'P2', 'P3'], '一段时间内涨幅占总波动的比例，70 以上超买、30 以下超卖。', 'Momentum oscillator; typically >70 overbought, <30 oversold.', 'osc', { min: 1, max: MAX_LINES, zhLabel: 'RSI', enLabel: 'RSI' }),
  ind('BIAS', '乖离率', 'Bias Ratio', 'sub', [6, 12, 24], ['周期1', '周期2', '周期3'], ['P1', 'P2', 'P3'], '价格偏离均线的百分比。', 'Percentage deviation of price from its moving average.', 'osc', { min: 1, max: MAX_LINES, zhLabel: 'BIAS', enLabel: 'BIAS' }),
  ind('CCI', '顺势指标', 'Commodity Channel Index', 'sub', [20], ['周期'], ['Period'], '价格偏离统计平均的程度，常用 ±100 作为界线。', 'Deviation from typical price mean; ±100 often marks extremes.', 'osc'),
  ind('WR', '威廉指标', 'Williams %R', 'sub', [6, 10, 14], ['周期1', '周期2', '周期3'], ['P1', 'P2', 'P3'], '与 KDJ 类似的超买超卖指标（数值方向相反）。', 'Overbought/oversold momentum oscillator similar to inverted KDJ.', 'osc', { min: 1, max: MAX_LINES, zhLabel: 'WR', enLabel: 'WR' }),
  ind('DMI', '趋向指标', 'Directional Movement', 'sub', [14, 6], ['周期', 'ADX 平滑'], ['Period', 'ADX'], '+DI、-DI 与 ADX，判断趋势方向和强度。', '+DI, -DI, and ADX measuring trend direction and strength.', 'trend'),
  ind('DMA', '平行线差', 'Different of MA', 'sub', [10, 50, 10], ['短周期', '长周期', '平均周期'], ['Fast', 'Slow', 'Signal'], '两条均线之差及其均线。', 'Difference between fast and slow MAs plus its signal line.', 'trend'),
  ind('TRIX', '三重指数平滑', 'Triple EMA Oscillator', 'sub', [12, 9], ['周期', '信号周期'], ['Period', 'Signal'], '过滤短期波动的长线指标。', 'Long-term momentum oscillator filtering short-term noise.', 'trend'),
  ind('MTM', '动量', 'Momentum', 'sub', [12, 6], ['周期', '均线周期'], ['Period', 'MA'], '当前价与 N 日前价格之差。', 'Difference between current price and price N bars ago.', 'osc'),
  ind('ROC', '变动率', 'Rate of Change', 'sub', [12, 6], ['周期', '均线周期'], ['Period', 'MA'], '当前价相对 N 日前价格的涨跌百分比。', 'Percentage price change over N bars.', 'osc'),
  ind('AO', '动量震荡', 'Awesome Oscillator', 'sub', [5, 34], ['短周期', '长周期'], ['Fast', 'Slow'], 'Bill Williams 的 Awesome Oscillator，中点价两条均线之差。', "Bill Williams' Awesome Oscillator: 5-bar vs 34-bar midpoint SMA.", 'osc'),
  ind('ATR', '真实波幅', 'Average True Range', 'sub', [14], ['周期'], ['Period'], '平均真实波幅，衡量波动大小，常用于设置止损距离。', 'Measures market volatility; commonly used for stop-loss sizing.', 'volatility'),
  ind('OBV', '能量潮', 'On-Balance Volume', 'sub', [30], ['均线周期'], ['MA'], '按涨跌累计成交量，观察资金流向。', 'Cumulative volume flow tracking buying vs selling pressure.', 'vol'),
  ind('VR', '成交量比率', 'Volume Ratio', 'sub', [26, 6], ['周期', '均线周期'], ['Period', 'MA'], '上涨日与下跌日成交量之比。', 'Ratio of up-day volume to down-day volume.', 'vol'),
  ind('PVT', '价量趋势', 'Price Volume Trend', 'sub', [], [], [], '按涨跌幅加权累计成交量。', 'Cumulative volume weighted by percentage price change.', 'vol'),
  ind('EMV', '简易波动', 'Ease of Movement', 'sub', [14, 9], ['周期', '均线周期'], ['Period', 'MA'], '结合价格变动与成交量，衡量上涨/下跌的难易程度。', 'Relates price change to volume to show ease of movement.', 'vol'),
  ind('BRAR', '情绪指标', 'BRAR Sentiment', 'sub', [26], ['周期'], ['Period'], 'BR 人气指标与 AR 意愿指标。', 'Buying/selling willingness (AR) and popularity (BR) indicators.', 'sentiment'),
  ind('CR', '能量指标', 'CR Energy', 'sub', [26, 10, 20, 40, 60], ['周期', '均线1', '均线2', '均线3', '均线4'], ['Period', 'MA1', 'MA2', 'MA3', 'MA4'], '以中间价衡量多空力量。', 'Gauges bull-bear strength relative to typical midpoint price.', 'sentiment'),
  ind('PSY', '心理线', 'Psychological Line', 'sub', [12, 6], ['周期', '均线周期'], ['Period', 'MA'], 'N 日内上涨天数的占比。', 'Percentage of up bars over the past N periods.', 'sentiment'),
];

export function indicatorMeta(name: string) {
  return INDICATORS.find((i) => i.name === name);
}

export interface ActiveIndicator {
  name: string;
  /** 用户自定义参数；不填使用默认值 */
  params?: number[];
  /** 每条线的颜色（按线的顺序）；不填用默认配色 */
  colors?: string[];
  /** 线宽 1–3 */
  width?: number;
  /** 暂时隐藏（保留设置） */
  hidden?: boolean;
}

/** 指标线默认配色（条数可变的指标超出后循环使用） */
export const LINE_COLORS = ['#e08a1e', '#3d7fc4', '#b4469a', '#3f9a54', '#8a5a32', '#d1372b', '#2aa7a0', '#7a4aa0', '#c2a020', '#4a4a4a'];

export function lineColor(ind: ActiveIndicator, i: number) {
  return ind.colors?.[i] || LINE_COLORS[i % LINE_COLORS.length];
}

export interface IndicatorConfig {
  main: ActiveIndicator[];
  sub: ActiveIndicator[];
}

export const DEFAULT_INDICATORS: IndicatorConfig = {
  main: [{ name: 'MA' }],
  sub: [{ name: 'VOL' }, { name: 'MACD' }],
};

export const MAX_SUB = 5;

// ---------- 自定义指标 ----------
function sma(values: number[], n: number, i: number) {
  if (i < n - 1) return undefined;
  let s = 0;
  for (let k = i - n + 1; k <= i; k++) s += values[k];
  return s / n;
}

let registered = false;
export function registerPixelIndicators() {
  if (registered) return;
  registered = true;

  registerIndicator<{ tr?: number; atr?: number }, number>({
    name: 'ATR',
    shortName: 'ATR',
    calcParams: [14],
    precision: 3,
    figures: [
      { key: 'tr', title: 'TR: ', type: 'line' },
      { key: 'atr', title: 'ATR: ', type: 'line' },
    ],
    calc: (list: KLineData[], ind) => {
      const n = ind.calcParams[0] ?? 14;
      const trs = list.map((k, i) => {
        const pc = i > 0 ? list[i - 1].close : k.close;
        return Math.max(k.high - k.low, Math.abs(k.high - pc), Math.abs(k.low - pc));
      });
      return list.map((_, i) => ({ tr: trs[i], atr: sma(trs, n, i) }));
    },
  });

  registerIndicator<{ up?: number; mid?: number; dn?: number }, number>({
    name: 'DC',
    shortName: 'DC',
    series: 'price',
    precision: 2,
    calcParams: [20],
    shouldOhlc: true,
    figures: [
      { key: 'up', title: 'UP: ', type: 'line' },
      { key: 'mid', title: 'MID: ', type: 'line' },
      { key: 'dn', title: 'DN: ', type: 'line' },
    ],
    calc: (list: KLineData[], ind) => {
      const n = ind.calcParams[0] ?? 20;
      return list.map((_, i) => {
        if (i < n - 1) return {};
        let hi = -Infinity;
        let lo = Infinity;
        for (let k = i - n + 1; k <= i; k++) {
          hi = Math.max(hi, list[k].high);
          lo = Math.min(lo, list[k].low);
        }
        return { up: hi, mid: (hi + lo) / 2, dn: lo };
      });
    },
  });

  registerIndicator<{ up?: number; mid?: number; dn?: number }, number>({
    name: 'ENE',
    shortName: 'ENE',
    series: 'price',
    precision: 2,
    calcParams: [10, 11, 9],
    shouldOhlc: true,
    figures: [
      { key: 'up', title: 'UPPER: ', type: 'line' },
      { key: 'mid', title: 'ENE: ', type: 'line' },
      { key: 'dn', title: 'LOWER: ', type: 'line' },
    ],
    calc: (list: KLineData[], ind) => {
      const [n = 10, m1 = 11, m2 = 9] = ind.calcParams;
      const closes = list.map((k) => k.close);
      return list.map((_, i) => {
        const mid = sma(closes, n, i);
        if (mid === undefined) return {};
        return { up: mid * (1 + m1 / 100), mid, dn: mid * (1 - m2 / 100) };
      });
    },
  });
}
