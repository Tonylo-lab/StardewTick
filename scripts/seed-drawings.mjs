// 生成截图用的种子数据（画图 + 指标），输出一行 JSON，供 screenshot.mjs 的 seed 参数使用
const ts = (d) => {
  const [y, m, dd] = d.split('-').map(Number);
  return Date.UTC(y, m - 1, dd) - 8 * 3600 * 1000;
};
const p = (d, v) => ({ timestamp: ts(d), value: v });
const blue = { line: { color: '#2f63b5', size: 1 }, polygon: { color: 'rgba(47, 99, 181, 0.16)', borderColor: '#2f63b5', borderSize: 1 } };
const red = { line: { color: '#d1372b', size: 2 }, polygon: { color: 'rgba(209, 55, 43, 0.16)', borderColor: '#d1372b', borderSize: 2 } };
const purple = { line: { color: '#7a4aa0', size: 1 }, polygon: { color: 'rgba(122, 74, 160, 0.16)', borderColor: '#7a4aa0', borderSize: 1 } };

const drawings = [
  { name: 'segment', points: [p('2026-10-14', 436), p('2026-12-04', 336)], styles: red },
  { name: 'fibonacciLine', points: [p('2026-10-20', 440), p('2026-12-04', 334)], styles: blue },
  { name: 'pxRect', points: [p('2026-11-04', 372), p('2026-11-24', 346)], styles: purple },
  { name: 'pxMeasure', points: [p('2026-12-04', 334.4), p('2026-12-09', 347.6)] },
  { name: 'pxText', points: [p('2026-11-12', 428)], extendData: '冲高回落，量能不足' },
  { name: 'horizontalStraightLine', points: [p('2026-11-20', 360)], styles: { line: { color: '#e08a1e', size: 1 } } },
];

const seed = {
  selected: '116.00700',
  chartView: 'day',
  indicators: { main: [{ name: 'MA' }, { name: 'BOLL' }], sub: [{ name: 'VOL' }, { name: 'MACD' }, { name: 'KDJ' }] },
  'drawings:116.00700': drawings,
};
process.stdout.write(JSON.stringify(seed));
