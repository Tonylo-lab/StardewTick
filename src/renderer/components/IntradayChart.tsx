import { useEffect, useMemo, useRef, useState } from 'react';
import { fmtPct, fmtPrice, fmtVolume } from '../lib/format';
import { L as T } from '../lib/i18n';
import { axisTicks, slotCount, slotOf } from '../lib/marketClock';
import type { Trends } from '../types';

/** 一个“像素”对应的 CSS 像素数。画布用低分辨率绘制再放大，得到真正的像素风线条。 */
const PIX = 2;

export interface ChartColors {
  up: string;
  down: string;
  line: string;
  avg: string;
  grid: string;
  base: string;
  fill: string;
}

interface Layout {
  w: number;
  h: number;
  priceTop: number;
  priceH: number;
  volTop: number;
  volH: number;
}

function layoutOf(w: number, h: number): Layout {
  const priceTop = 4;
  const volH = Math.max(12, Math.floor(h * 0.22));
  const volTop = h - volH - 1;
  const priceH = volTop - priceTop - 8;
  return { w, h, priceTop, priceH, volTop, volH };
}

/** Bresenham 画线：每个点都是一个完整的像素块，不做抗锯齿 */
function pixelLine(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) {
  x0 = Math.round(x0);
  y0 = Math.round(y0);
  x1 = Math.round(x1);
  y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    ctx.fillRect(x0, y0, 1, 1);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x0 += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y0 += sy;
    }
  }
}

function dashedH(ctx: CanvasRenderingContext2D, y: number, w: number, on = 2, off = 2) {
  for (let x = 0; x < w; x += on + off) ctx.fillRect(x, Math.round(y), on, 1);
}

function dashedV(ctx: CanvasRenderingContext2D, x: number, top: number, bottom: number) {
  for (let y = top; y < bottom; y += 4) ctx.fillRect(Math.round(x), y, 1, 2);
}

export function IntradayChart({ data, colors }: { data: Trends | null; colors: ChartColors }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [hoverSlot, setHoverSlot] = useState<number | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      setSize({ w: Math.floor(el.clientWidth / PIX), h: Math.floor(el.clientHeight / PIX) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const model = useMemo(() => {
    if (!data || data.preClose === null) return null;
    const market = data.market;
    const total = slotCount(market);
    const pts: Array<{ slot: number; price: number; avg: number | null; volume: number; t: string }> = [];
    for (const p of data.points) {
      if (p.price === null) continue;
      const slot = slotOf(market, p.t);
      if (slot === null) continue;
      const prev = pts[pts.length - 1];
      if (prev && prev.slot === slot) {
        // 同一槽位（如 13:00 与 11:30 合并）累加成交量，价格取后者
        prev.price = p.price;
        prev.avg = p.avg;
        prev.volume += p.volume ?? 0;
      } else {
        pts.push({ slot, price: p.price, avg: p.avg, volume: p.volume ?? 0, t: p.t });
      }
    }
    const pre = data.preClose;
    let dev = pre * 0.002;
    for (const p of pts) {
      dev = Math.max(dev, Math.abs(p.price - pre));
      if (p.avg !== null) dev = Math.max(dev, Math.abs(p.avg - pre));
    }
    dev *= 1.08;
    // 开盘集合竞价那一分钟的量往往是平时的几十倍，按 97 分位数定刻度，超出的柱子顶格显示
    const vols = pts.map((p) => p.volume).sort((a, b) => a - b);
    const p97 = vols.length ? vols[Math.floor(0.97 * (vols.length - 1))] : 0;
    const maxVol = Math.min(vols[vols.length - 1] ?? 0, p97 * 1.6) || vols[vols.length - 1] || 1;
    return { market, total, pts, pre, lo: pre - dev, hi: pre + dev, maxVol, precision: data.precision };
  }, [data]);

  const L = layoutOf(size.w, size.h);
  const xOf = (slot: number) => (model ? Math.round((slot * (L.w - 1)) / (model.total - 1)) : 0);
  const yOf = (v: number) => (model ? L.priceTop + Math.round(((model.hi - v) / (model.hi - model.lo)) * L.priceH) : 0);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv || size.w < 20 || size.h < 40) return;
    cv.width = size.w;
    cv.height = size.h;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, size.w, size.h);

    // 网格
    ctx.fillStyle = colors.grid;
    for (const f of [0, 0.25, 0.75, 1]) dashedH(ctx, L.priceTop + f * L.priceH, L.w);
    dashedH(ctx, L.volTop, L.w);
    if (model) for (const t of axisTicks(model.market).slice(1, -1)) dashedV(ctx, xOf(t.slot), L.priceTop, L.volTop + L.volH);
    // 昨收线
    ctx.fillStyle = colors.base;
    dashedH(ctx, L.priceTop + 0.5 * L.priceH, L.w, 4, 2);

    if (!model || model.pts.length === 0) return;
    const { pts } = model;

    // 价格线下方的淡色填充：每一列只画一次（半透明色重复叠加会出现条纹）
    ctx.fillStyle = colors.fill;
    const colY = new Map<number, number>();
    for (let i = 0; i < pts.length; i++) {
      const x0 = xOf(pts[i].slot);
      const x1 = i + 1 < pts.length ? xOf(pts[i + 1].slot) : x0 + 1;
      const y = yOf(pts[i].price);
      for (let x = x0; x < Math.max(x1, x0 + 1); x++) colY.set(x, y);
    }
    for (const [x, y] of colY) ctx.fillRect(x, y, 1, L.priceTop + L.priceH - y + 1);

    // 成交量柱
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const prevPrice = i > 0 ? pts[i - 1].price : model.pre;
      ctx.fillStyle = p.price >= prevPrice ? colors.up : colors.down;
      const vh = Math.max(1, Math.min(L.volH - 1, Math.round((p.volume / model.maxVol) * (L.volH - 2))));
      ctx.fillRect(xOf(p.slot), L.volTop + L.volH - vh, 1, vh);
    }

    // 均价线
    ctx.fillStyle = colors.avg;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1].avg;
      const b = pts[i].avg;
      if (a !== null && b !== null) pixelLine(ctx, xOf(pts[i - 1].slot), yOf(a), xOf(pts[i].slot), yOf(b));
    }
    // 价格线
    ctx.fillStyle = colors.line;
    for (let i = 1; i < pts.length; i++) {
      pixelLine(ctx, xOf(pts[i - 1].slot), yOf(pts[i - 1].price), xOf(pts[i].slot), yOf(pts[i].price));
    }
    // 最新价的小方块
    const last = pts[pts.length - 1];
    ctx.fillStyle = colors.line;
    ctx.fillRect(xOf(last.slot) - 1, yOf(last.price) - 1, 3, 3);

    // 十字光标
    if (hoverSlot !== null) {
      const hp = nearest(pts, hoverSlot);
      if (hp) {
        ctx.fillStyle = colors.base;
        const x = xOf(hp.slot);
        for (let y = 0; y < L.h; y += 2) ctx.fillRect(x, y, 1, 1);
        const y = yOf(hp.price);
        for (let xx = 0; xx < L.w; xx += 2) ctx.fillRect(xx, y, 1, 1);
        ctx.fillStyle = colors.line;
        ctx.fillRect(x - 1, y - 1, 3, 3);
      }
    }
    // xOf / yOf 依赖 size 与 model，已在依赖中
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model, size, hoverSlot, colors]);

  const hp = model && hoverSlot !== null ? nearest(model.pts, hoverSlot) : null;
  const ticks = model ? axisTicks(model.market) : [];

  return (
    <div className="intraday">
      <div
        className="intraday-canvas"
        ref={wrapRef}
        onMouseMove={(e) => {
          if (!model) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const x = (e.clientX - rect.left) / PIX;
          setHoverSlot(Math.round((x / Math.max(1, L.w - 1)) * (model.total - 1)));
        }}
        onMouseLeave={() => setHoverSlot(null)}
      >
        <canvas ref={canvasRef} style={{ width: size.w * PIX, height: size.h * PIX }} />
        {model && (
          <>
            <div className="axis-y axis-left">
              {[model.hi, (model.hi + model.pre) / 2, model.pre, (model.lo + model.pre) / 2, model.lo].map((v, i) => (
                <span key={i} className={i < 2 ? 'up' : i > 2 ? 'down' : 'flat'} style={{ top: (L.priceTop + (i / 4) * L.priceH) * PIX }}>
                  {fmtPrice(v, model.precision)}
                </span>
              ))}
            </div>
            <div className="axis-y axis-right">
              {[model.hi, model.pre, model.lo].map((v, i) => (
                <span key={i} className={i === 0 ? 'up' : i === 2 ? 'down' : 'flat'} style={{ top: (L.priceTop + (i / 2) * L.priceH) * PIX }}>
                  {fmtPct(((v - model.pre) / model.pre) * 100)}
                </span>
              ))}
            </div>
          </>
        )}
        {hp && model && (
          <div className={`chart-tip ${hoverSlot! > model.total / 2 ? 'left' : 'right'}`}>
            <div>{hp.t}</div>
            <div>
              {T('价', 'Px')} <b className={hp.price >= model.pre ? 'up' : 'down'}>{fmtPrice(hp.price, model.precision)}</b>
            </div>
            <div>
              {T('幅', 'Chg')} <b className={hp.price >= model.pre ? 'up' : 'down'}>{fmtPct(((hp.price - model.pre) / model.pre) * 100)}</b>
            </div>
            {hp.avg !== null && (
              <div>
                {T('均', 'Avg')} {fmtPrice(hp.avg, model.precision)}
              </div>
            )}
            <div>
              {T('量', 'Vol')} {fmtVolume(hp.volume, model.market)}
            </div>
          </div>
        )}
        {model && model.pts.length === 0 && (
          <div className="chart-empty">
            {T('今天还没开市，等开市后这里会画出分时走势', 'Market has not opened yet—intraday chart will appear once trading begins')}
          </div>
        )}
      </div>
      <div className="axis-x">
        {ticks.map((t, i) => (
          <span
            key={i}
            style={{ left: `${(t.slot / ((model?.total ?? 2) - 1)) * 100}%` }}
            className={i === 0 ? 'first' : i === ticks.length - 1 ? 'last' : ''}
          >
            {t.label}
          </span>
        ))}
      </div>
      <div className="intraday-legend">
        <span className="lg lg-line">{T('价格', 'Price')}</span>
        <span className="lg lg-avg">{T('均价', 'Avg')}</span>
        {data?.date && <span className="lg-date">{data.date}</span>}
      </div>
    </div>
  );
}

function nearest<T extends { slot: number }>(pts: T[], slot: number): T | null {
  if (pts.length === 0) return null;
  let best = pts[0];
  for (const p of pts) {
    if (Math.abs(p.slot - slot) < Math.abs(best.slot - slot)) best = p;
    if (p.slot > slot) break;
  }
  return best;
}
