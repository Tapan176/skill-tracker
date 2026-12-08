/**
 * Build-time chart renderer for ```chart code blocks in topic Markdown.
 *
 * A chart block holds a small YAML spec (see CONTENT_SPEC.md). It is turned into inline SVG while the
 * static site is built, so charts need no JavaScript, work offline, follow the light/dark theme through
 * CSS classes (styles in app/charts.css) and scale to any screen width.
 */
import matter from "gray-matter";
import { z } from "zod";

// ---------- spec ----------

const num = z.number().finite();
const pt = z.tuple([num, num]); // [bar index, price]
const kind = z.enum(["support", "resistance", "entry", "stop", "target", "neutral", "bull", "bear"]);

const indicator = z
  .string()
  .regex(/^(sma|ema|bb|vwap|rsi|macd|atr|stoch|obv|volume)(\s+\d+(\.\d+)?)*$/, 'must look like "sma 20", "bb 20 2", "rsi 14", "macd 12 26 9", "volume"');

const candleSpec = z.object({
  type: z.literal("candles").optional(),
  title: z.string().optional(),
  caption: z.string().optional(),
  height: z.number().int().min(80).max(600).optional(),
  axis: z.boolean().optional(),
  candles: z.array(z.array(num).min(4).max(5)).min(1).max(400).optional(),
  path: z.array(z.union([num, pt])).min(2).max(60).optional(),
  bars: z.number().int().min(2).max(400).optional(),
  seed: z.number().int().optional(),
  noise: z.number().min(0).max(0.5).optional(),
  volumeBoost: z.record(z.string(), num).optional(),
  indicators: z.array(indicator).max(8).default([]),
  levels: z
    .array(z.object({ price: num, label: z.string().optional(), kind: kind.optional(), from: num.optional(), to: num.optional() }))
    .default([]),
  zones: z
    .array(z.object({ from: num, to: num, label: z.string().optional(), kind: kind.optional(), start: num.optional(), end: num.optional() }))
    .default([]),
  lines: z
    .array(z.object({ from: pt, to: pt, label: z.string().optional(), kind: kind.optional(), extend: z.boolean().optional(), dashed: z.boolean().optional() }))
    .default([]),
  marks: z
    .array(z.object({ at: num, text: z.string(), pos: z.enum(["above", "below"]).optional(), price: num.optional(), kind: kind.optional() }))
    .default([]),
  highlight: z.union([pt, z.array(pt)]).optional(),
  fib: z.object({ from: pt, to: pt, levels: z.array(num).optional() }).optional(),
  profile: z.union([z.boolean(), z.object({ bins: z.number().int().min(6).max(80).optional() })]).optional(),
  trade: z
    .object({ side: z.enum(["long", "short"]), entry: num, stop: num, target: num, from: num, to: num.optional() })
    .optional(),
});

const lineSpec = z.object({
  type: z.literal("line"),
  title: z.string().optional(),
  caption: z.string().optional(),
  height: z.number().int().min(80).max(600).optional(),
  axis: z.boolean().optional(),
  series: z
    .array(
      z.object({
        name: z.string().optional(),
        values: z.array(num).min(2).max(1000).optional(),
        path: z.array(z.union([num, pt])).min(2).max(60).optional(),
        bars: z.number().int().min(2).max(1000).optional(),
        seed: z.number().int().optional(),
        noise: z.number().min(0).max(0.5).optional(),
        fill: z.boolean().optional(),
        drawdown: z.boolean().optional(),
        kind: kind.optional(),
      }),
    )
    .min(1)
    .max(6),
  levels: z.array(z.object({ price: num, label: z.string().optional(), kind: kind.optional() })).default([]),
  marks: z.array(z.object({ at: num, text: z.string(), pos: z.enum(["above", "below"]).optional(), series: z.number().int().optional(), kind: kind.optional() })).default([]),
  xlabel: z.string().optional(),
  ylabel: z.string().optional(),
});

const leg = z.object({
  type: z.enum(["call", "put", "stock"]),
  side: z.enum(["long", "short"]),
  strike: num.optional(),
  premium: num.default(0),
  price: num.optional(),
  qty: num.default(1),
});

const payoffSpec = z.object({
  type: z.literal("payoff"),
  title: z.string().optional(),
  caption: z.string().optional(),
  height: z.number().int().min(80).max(600).optional(),
  axis: z.boolean().optional(),
  legs: z.array(leg).min(1).max(6),
  range: pt,
});

const singleSpec = z.union([lineSpec, payoffSpec, candleSpec]);
const chartSpec = z.union([
  z.object({
    title: z.string().optional(),
    caption: z.string().optional(),
    columns: z.number().int().min(1).max(4).optional(),
    panels: z.array(singleSpec).min(1).max(24),
  }),
  singleSpec,
]);

type CandleSpec = z.infer<typeof candleSpec>;
type LineSpec = z.infer<typeof lineSpec>;
type PayoffSpec = z.infer<typeof payoffSpec>;
type Single = z.infer<typeof singleSpec>;
type Kind = z.infer<typeof kind>;

interface Bar {
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
}

// ---------- helpers ----------

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const f = (n: number) => (Math.round(n * 10) / 10).toString();

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Waypoints ([price] or [bar, price]) to one target price per bar, by straight lines between points. */
function interpolate(path: (number | [number, number])[], bars: number): number[] {
  const pts = path.map((p, i) => (Array.isArray(p) ? p : ([(i * (bars - 1)) / (path.length - 1), p] as [number, number])));
  pts.sort((a, b) => a[0] - b[0]); // stable: repeated bar indexes keep their order
  const out: number[] = [];
  for (let i = 0; i < bars; i++) {
    const on = pts.filter((p) => p[0] === i);
    if (on.length) {
      out.push(on[on.length - 1][1]); // a repeated bar index means a jump; the later point wins
      continue;
    }
    const a = pts.filter((p) => p[0] < i).pop();
    const b = pts.find((p) => p[0] > i);
    out.push(!a ? b![1] : !b ? a[1] : a[1] + ((b[1] - a[1]) * (i - a[0])) / (b[0] - a[0]));
  }
  return out;
}

/** Deterministic synthetic candles that follow a waypoint path. */
function generate(spec: CandleSpec): Bar[] {
  const bars = spec.bars ?? 60;
  const target = interpolate(spec.path!, bars);
  const seen = new Set<number>();
  const gaps = new Set<number>();
  for (const p of spec.path!) if (Array.isArray(p)) (seen.has(p[0]) ? gaps.add(p[0]) : seen.add(p[0]));
  const rnd = mulberry32(spec.seed ?? 7);
  const lo = Math.min(...target);
  const hi = Math.max(...target);
  const amp = (spec.noise ?? 0.04) * Math.max(hi - lo, Math.abs(hi) * 0.02, 1e-9);
  const out: Bar[] = [];
  let e = 0;
  let prev = target[0];
  for (let i = 0; i < bars; i++) {
    e = 0.45 * e + (rnd() - 0.5) * amp;
    const c = target[i] + e;
    // A repeated bar index in `path` makes a jump in the target: open near the new level to draw a gap.
    const jump = i > 0 ? target[i] - target[i - 1] : 0;
    const o =
      i === 0
        ? c - (target[1] - target[0]) * 0.8
        : gaps.has(i)
          ? target[i] - jump * 0.08 + (rnd() - 0.5) * amp * 0.25
          : prev + (rnd() - 0.5) * amp * 0.25;
    const h = Math.max(o, c) + rnd() * amp * 0.55;
    const l = Math.min(o, c) - rnd() * amp * 0.55;
    const move = Math.abs(c - o) / (amp || 1);
    let v = 1000 * (0.7 + rnd() * 0.6 + move * 0.35);
    const boost = spec.volumeBoost?.[String(i)];
    if (boost) v *= boost;
    out.push({ o, h, l, c, v });
    prev = c;
  }
  return out;
}

function niceTicks(lo: number, hi: number, count = 5): number[] {
  const span = hi - lo || Math.abs(hi) || 1;
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= count + 0.5) ?? 10 * mag;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-9; v += step) out.push(+v.toFixed(10));
  return out;
}

function fmtPrice(v: number, step: number): string {
  const d = step >= 1 ? 0 : Math.min(4, Math.ceil(-Math.log10(step)) + (step * 10 ** Math.ceil(-Math.log10(step)) % 1 ? 1 : 0));
  return v.toFixed(d);
}

// ---------- indicators ----------

function sma(x: number[], n: number): (number | null)[] {
  let s = 0;
  return x.map((v, i) => {
    s += v - (i >= n ? x[i - n] : 0);
    return i >= n - 1 ? s / n : null;
  });
}

function ema(x: (number | null)[], n: number): (number | null)[] {
  const k = 2 / (n + 1);
  let prev: number | null = null;
  let seen = 0;
  let seed = 0;
  return x.map((v) => {
    if (v === null) return null;
    if (prev === null) {
      seed += v;
      if (++seen < n) return null;
      prev = seed / n;
      return prev;
    }
    prev = v * k + prev * (1 - k);
    return prev;
  });
}

function wilder(x: number[], n: number): (number | null)[] {
  let prev: number | null = null;
  let sum = 0;
  return x.map((v, i) => {
    if (i < n - 1) {
      sum += v;
      return null;
    }
    if (prev === null) prev = (sum + v) / n;
    else prev = (prev * (n - 1) + v) / n;
    return prev;
  });
}

function rsi(c: number[], n: number): (number | null)[] {
  const ch = c.map((v, i) => (i ? v - c[i - 1] : 0)).slice(1);
  const g = wilder(ch.map((d) => Math.max(d, 0)), n);
  const l = wilder(ch.map((d) => Math.max(-d, 0)), n);
  return [null, ...g.map((gv, i) => (gv === null || l[i] === null ? null : l[i] === 0 ? 100 : 100 - 100 / (1 + gv / l[i]!)))];
}

function stdev(x: number[], n: number): (number | null)[] {
  const m = sma(x, n);
  return x.map((_, i) => (m[i] === null ? null : Math.sqrt(x.slice(i - n + 1, i + 1).reduce((s, v) => s + (v - m[i]!) ** 2, 0) / n)));
}

// ---------- svg building ----------

interface Frame {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

const W = 480;
const PANEL_W = 200;

class Svg {
  parts: string[] = [];
  add(s: string) {
    this.parts.push(s);
  }
  line(x1: number, y1: number, x2: number, y2: number, cls: string) {
    this.add(`<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" class="${cls}"/>`);
  }
  rect(x: number, y: number, w: number, h: number, cls: string) {
    this.add(`<rect x="${f(x)}" y="${f(Math.min(y, y + h))}" width="${f(Math.max(w, 0.5))}" height="${f(Math.max(Math.abs(h), 0.5))}" class="${cls}"/>`);
  }
  text(x: number, y: number, s: string, cls: string, anchor: "start" | "middle" | "end" = "start") {
    this.add(`<text x="${f(x)}" y="${f(y)}" class="${cls}" text-anchor="${anchor}">${esc(s)}</text>`);
  }
  poly(points: [number, number][], cls: string, closed = false) {
    if (points.length < 2) return;
    const d = points.map(([x, y], i) => `${i ? "L" : "M"}${f(x)} ${f(y)}`).join("") + (closed ? "Z" : "");
    this.add(`<path d="${d}" class="${cls}"/>`);
  }
}

/** Draws a series with gaps where values are null. */
function series(svg: Svg, vals: (number | null)[], X: (i: number) => number, Y: (v: number) => number, cls: string) {
  let run: [number, number][] = [];
  vals.forEach((v, i) => {
    if (v === null || !Number.isFinite(v)) {
      svg.poly(run, cls);
      run = [];
    } else run.push([X(i), Y(v)]);
  });
  svg.poly(run, cls);
}

function kindClass(k: Kind | undefined, fallback: Kind): string {
  return `k-${k ?? fallback}`;
}

function wrap(svg: Svg, w: number, h: number, label: string, small: boolean): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${Math.round(h)}" class="chart-svg${small ? " small" : ""}" role="img" aria-label="${esc(label)}"><title>${esc(label)}</title>${svg.parts.join("")}</svg>`;
}

function priceAxis(svg: Svg, fr: Frame, lo: number, hi: number, Y: (v: number) => number, axis: boolean, count = 5) {
  const ticks = niceTicks(lo, hi, count);
  const step = ticks.length > 1 ? ticks[1] - ticks[0] : 1;
  for (const t of ticks) {
    svg.line(fr.x0, Y(t), fr.x1, Y(t), "grid");
    if (axis) svg.text(fr.x1 + 5, Y(t) + 4, fmtPrice(t, step), "axis");
  }
}

// ---------- candles ----------

function renderCandles(spec: CandleSpec, small: boolean): string {
  const data: Bar[] = spec.candles
    ? spec.candles.map(([o, h, l, c, v]) => ({ o, h: Math.max(h, o, c), l: Math.min(l, o, c), c, v: v ?? 1000 }))
    : spec.path
      ? generate(spec)
      : (() => {
          throw new Error("a candle chart needs `candles` or `path`");
        })();
  const n = data.length;
  const axis = spec.axis ?? !small;
  const w = small ? PANEL_W : W;
  const closes = data.map((d) => d.c);

  const inds = spec.indicators.map((s) => {
    const [name, ...args] = s.trim().split(/\s+/);
    return { name, args: args.map(Number), label: s.trim().toUpperCase() };
  });
  const overlays = inds.filter((i) => ["sma", "ema", "bb", "vwap"].includes(i.name));
  const panes = inds.filter((i) => !["sma", "ema", "bb", "vwap"].includes(i.name));

  const mainH = spec.height ?? (small ? 160 : 250);
  const paneH = small ? 50 : 78;
  const gap = small ? 6 : 10;
  const totalH = mainH + panes.reduce((s, p) => s + (p.name === "volume" ? paneH * 0.8 : paneH) + gap, 0) + (small ? 4 : 6);
  const right = axis ? 46 : 6;
  const fr: Frame = { x0: 6, x1: w - right, y0: small ? 8 : 12, y1: mainH - 4 };
  // With a volume profile, candles stop short of the right edge so the profile has its own space.
  const plotW = (fr.x1 - fr.x0) * (spec.profile ? 0.74 : 1);
  const slot = plotW / n;
  const X = (i: number) => fr.x0 + slot * (i + 0.5);

  // Overlay values first, so the price scale can include them.
  const ov: { label: string; vals: (number | null)[]; cls: string }[] = [];
  let ci = 0;
  for (const o of overlays) {
    const cls = `s${(ci++ % 5) + 1}`;
    if (o.name === "sma") ov.push({ label: o.label, vals: sma(closes, o.args[0] ?? 20), cls });
    else if (o.name === "ema") ov.push({ label: o.label, vals: ema(closes, o.args[0] ?? 20), cls });
    else if (o.name === "vwap") {
      let pv = 0;
      let vv = 0;
      ov.push({ label: "VWAP", vals: data.map((d) => ((pv += ((d.h + d.l + d.c) / 3) * d.v), (vv += d.v), pv / vv)), cls });
    } else if (o.name === "bb") {
      const p = o.args[0] ?? 20;
      const k = o.args[1] ?? 2;
      const m = sma(closes, p);
      const sd = stdev(closes, p);
      ov.push({ label: o.label, vals: m, cls: `${cls} dash` });
      ov.push({ label: "", vals: m.map((v, i) => (v === null ? null : v + k * sd[i]!)), cls });
      ov.push({ label: "", vals: m.map((v, i) => (v === null ? null : v - k * sd[i]!)), cls });
    }
  }

  const prices = data.flatMap((d) => [d.h, d.l]);
  ov.forEach((o) => o.vals.forEach((v) => v !== null && prices.push(v)));
  spec.levels.forEach((l) => prices.push(l.price));
  spec.zones.forEach((z) => prices.push(z.from, z.to));
  spec.lines.forEach((l) => prices.push(l.from[1], l.to[1]));
  spec.marks.forEach((m) => m.price !== undefined && prices.push(m.price));
  if (spec.fib) prices.push(spec.fib.from[1], spec.fib.to[1]);
  if (spec.trade) prices.push(spec.trade.entry, spec.trade.stop, spec.trade.target);
  let lo = Math.min(...prices);
  let hi = Math.max(...prices);
  const pad = (hi - lo || Math.abs(hi) * 0.05 || 1) * (spec.marks.length ? 0.12 : 0.06);
  lo -= pad;
  hi += pad;
  const Y = (v: number) => fr.y1 - ((v - lo) / (hi - lo)) * (fr.y1 - fr.y0);

  const svg = new Svg();
  svg.rect(0, 0, w, totalH, "bg");
  priceAxis(svg, fr, lo, hi, Y, axis, small ? 4 : 5);

  // Highlighted bar ranges.
  const hl = spec.highlight ? (Array.isArray(spec.highlight[0]) ? (spec.highlight as [number, number][]) : [spec.highlight as [number, number]]) : [];
  for (const [a, b] of hl) svg.rect(X(a) - slot / 2, fr.y0, slot * (b - a + 1), fr.y1 - fr.y0, "hl");

  // Zones.
  for (const z of spec.zones) {
    const xa = z.start !== undefined ? X(z.start) - slot / 2 : fr.x0;
    const xb = z.end !== undefined ? X(z.end) + slot / 2 : fr.x1;
    svg.rect(xa, Y(Math.max(z.from, z.to)), xb - xa, Y(Math.min(z.from, z.to)) - Y(Math.max(z.from, z.to)), `zone ${kindClass(z.kind, "neutral")}`);
    if (z.label) svg.text(xa + 4, Y(Math.max(z.from, z.to)) + 13, z.label, `lbl ${kindClass(z.kind, "neutral")}`);
  }

  // Volume profile.
  if (spec.profile) {
    const bins = typeof spec.profile === "object" ? (spec.profile.bins ?? 24) : 24;
    const bLo = Math.min(...data.map((d) => d.l));
    const bHi = Math.max(...data.map((d) => d.h));
    const size = (bHi - bLo) / bins || 1;
    const vol = new Array(bins).fill(0);
    for (const d of data) {
      const a = Math.max(0, Math.floor((d.l - bLo) / size));
      const b = Math.min(bins - 1, Math.floor((d.h - bLo) / size));
      for (let k = a; k <= b; k++) vol[k] += d.v / (b - a + 1);
    }
    const poc = vol.indexOf(Math.max(...vol));
    const total = vol.reduce((s, v) => s + v, 0);
    const inVA = new Set([poc]);
    let acc = vol[poc];
    let up = poc + 1;
    let dn = poc - 1;
    while (acc < total * 0.7 && (up < bins || dn >= 0)) {
      const vu = up < bins ? vol[up] : -1;
      const vd = dn >= 0 ? vol[dn] : -1;
      if (vu >= vd) (inVA.add(up), (acc += vu), up++);
      else (inVA.add(dn), (acc += vd), dn--);
    }
    const maxW = (fr.x1 - fr.x0) * 0.25;
    const max = vol[poc];
    vol.forEach((v, k) => {
      const yTop = Y(bLo + (k + 1) * size);
      const hgt = Y(bLo + k * size) - yTop;
      const bw = (v / max) * maxW;
      svg.rect(fr.x1 - bw, yTop + 0.5, bw, Math.max(hgt - 1, 0.5), k === poc ? "vp poc" : inVA.has(k) ? "vp va" : "vp");
    });
    const pocY = Y(bLo + (poc + 0.5) * size);
    svg.line(fr.x0, pocY, fr.x1, pocY, "lvl k-neutral dash");
    const vaHi = bLo + (Math.max(...inVA) + 1) * size;
    const vaLo = bLo + Math.min(...inVA) * size;
    const lx = fr.x1 - maxW - 6;
    svg.line(lx + 2, Y(vaHi), fr.x1, Y(vaHi), "guide");
    svg.line(lx + 2, Y(vaLo), fr.x1, Y(vaLo), "guide");
    svg.text(fr.x1 - 2, pocY - 5, "POC", "lbl k-neutral", "end");
    svg.text(fr.x1 - 2, Y(vaHi) - 4, "VAH", "lbl muted", "end");
    svg.text(fr.x1 - 2, Y(vaLo) + 13, "VAL", "lbl muted", "end");
  }

  // Trade box (entry / stop / target).
  if (spec.trade) {
    const t = spec.trade;
    const xa = X(t.from) - slot / 2;
    const xb = t.to !== undefined ? X(t.to) + slot / 2 : fr.x1;
    svg.rect(xa, Y(t.entry), xb - xa, Y(t.target) - Y(t.entry), "zone k-target");
    svg.rect(xa, Y(t.entry), xb - xa, Y(t.stop) - Y(t.entry), "zone k-stop");
    svg.line(xa, Y(t.entry), xb, Y(t.entry), "lvl k-entry");
    const risk = Math.abs(t.entry - t.stop);
    const reward = Math.abs(t.target - t.entry);
    const lx = xb - 4;
    svg.text(lx, Y(t.target) + (t.target > t.entry ? 13 : -5), `Target ${t.target}`, "lbl k-target", "end");
    svg.text(lx, Y(t.stop) + (t.stop > t.entry ? 13 : -5), `Stop ${t.stop}`, "lbl k-stop", "end");
    svg.text(lx, Y(t.entry) + (t.target > t.entry ? 13 : -5), `Entry ${t.entry} · R:R 1:${f(reward / (risk || 1))}`, "lbl k-entry", "end");
  }

  // Fibonacci retracement.
  if (spec.fib) {
    const { from, to } = spec.fib;
    const levels = spec.fib.levels ?? [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
    const step = niceTicks(lo, hi)[1] - niceTicks(lo, hi)[0] || 1;
    const xa = X(Math.min(from[0], to[0]));
    svg.line(X(from[0]), Y(from[1]), X(to[0]), Y(to[1]), "trend k-neutral dash");
    for (const lv of levels) {
      const p = to[1] - (to[1] - from[1]) * lv;
      const cls = lv === 0.618 || lv === 0.5 ? "fib key" : "fib";
      svg.line(xa, Y(p), fr.x1, Y(p), cls);
      svg.text(fr.x1 - 3, Y(p) - 3, `${+(lv * 100).toFixed(1)}%  ${fmtPrice(p, step / 10)}`, "lbl fibt", "end");
    }
  }

  // Horizontal levels.
  for (const l of spec.levels) {
    const xa = l.from !== undefined ? X(l.from) - slot / 2 : fr.x0;
    const xb = l.to !== undefined ? X(l.to) + slot / 2 : fr.x1;
    const cls = kindClass(l.kind, "neutral");
    svg.line(xa, Y(l.price), xb, Y(l.price), `lvl ${cls}`);
    if (l.label) svg.text(xa + 4, Y(l.price) - 4, l.label, `lbl ${cls}`);
  }

  // Trendlines.
  for (const l of spec.lines) {
    let [x2, y2] = l.to;
    if (l.extend) {
      const slope = (l.to[1] - l.from[1]) / (l.to[0] - l.from[0] || 1);
      const end = n - 0.5;
      y2 = l.to[1] + slope * (end - l.to[0]);
      x2 = end;
    }
    const cls = kindClass(l.kind, "neutral");
    svg.line(X(l.from[0]), Y(l.from[1]), X(x2), Y(y2), `trend ${cls}${l.dashed ? " dash" : ""}`);
    if (l.label) {
      const lx = X(l.to[0]);
      const ly = Y(l.to[1]);
      const below = l.to[1] < l.from[1] ? false : true;
      svg.text(lx, ly + (below ? 16 : -8), l.label, `lbl ${cls}`, "middle");
    }
  }

  // Candles.
  const bw = Math.max(1, Math.min(slot * 0.64, small ? 22 : 26));
  data.forEach((d, i) => {
    const x = X(i);
    const cls = d.c > d.o ? "up" : d.c < d.o ? "dn" : "flat";
    svg.line(x, Y(d.h), x, Y(d.l), `wick ${cls}`);
    const top = Y(Math.max(d.o, d.c));
    const bh = Math.max(Y(Math.min(d.o, d.c)) - top, 1.2);
    svg.rect(x - bw / 2, top, bw, bh, `body ${cls}`);
  });

  // Overlays on top of candles.
  for (const o of ov) series(svg, o.vals, X, Y, `ind ${o.cls}`);
  const legend = ov.filter((o) => o.label);
  let lx = fr.x0 + 4;
  for (const o of legend) {
    svg.text(lx, fr.y0 + 12, o.label, `lbl ${o.cls.split(" ")[0]}`);
    lx += o.label.length * 7.8 + 12;
  }

  // Marks: text with a small arrow above or below a bar.
  for (const m of spec.marks) {
    const i = Math.max(0, Math.min(n - 1, Math.round(m.at)));
    const x = X(m.at);
    const cls = kindClass(m.kind, "neutral");
    if (m.price !== undefined) {
      svg.add(`<circle cx="${f(x)}" cy="${f(Y(m.price))}" r="2.6" class="dot ${cls}"/>`);
      const rightSide = x < (fr.x0 + fr.x1) / 2;
      svg.text(x + (rightSide ? 7 : -7), Y(m.price) + 4, m.text, `lbl ${cls}`, rightSide ? "start" : "end");
      continue;
    }
    const pos = m.pos ?? (d(i).c >= d(i).o ? "below" : "above");
    if (pos === "above") {
      const y = Y(data[i].h) - 5;
      svg.add(`<path d="M${f(x)} ${f(y)}l-4 -6h8z" class="arrow ${cls}"/>`);
      svg.text(x, y - 9, m.text, `lbl ${cls}`, "middle");
    } else {
      const y = Y(data[i].l) + 5;
      svg.add(`<path d="M${f(x)} ${f(y)}l-4 6h8z" class="arrow ${cls}"/>`);
      svg.text(x, y + 19, m.text, `lbl ${cls}`, "middle");
    }
  }
  function d(i: number) {
    return data[i];
  }

  // Sub panes.
  let y = mainH + gap;
  for (const p of panes) {
    const h = p.name === "volume" ? paneH * 0.8 : paneH;
    const pf: Frame = { x0: fr.x0, x1: fr.x1, y0: y, y1: y + h };
    svg.line(pf.x0, pf.y0 - gap / 2, w, pf.y0 - gap / 2, "sep");
    const lines: { vals: (number | null)[]; cls: string }[] = [];
    let range: [number, number] | null = null;
    const guides: number[] = [];
    let bars: { vals: number[]; cls: (i: number) => string } | null = null;
    if (p.name === "rsi") {
      lines.push({ vals: rsi(closes, p.args[0] ?? 14), cls: "s1" });
      range = [0, 100];
      guides.push(70, 30);
    } else if (p.name === "macd") {
      const [a, b, s] = [p.args[0] ?? 12, p.args[1] ?? 26, p.args[2] ?? 9];
      const ea = ema(closes, a);
      const eb = ema(closes, b);
      const m = closes.map((_, i) => (ea[i] === null || eb[i] === null ? null : ea[i]! - eb[i]!));
      const sig = ema(m, s);
      const hist = m.map((v, i) => (v === null || sig[i] === null ? 0 : v - sig[i]!));
      bars = { vals: hist, cls: (i) => (hist[i] >= 0 ? "hist up" : "hist dn") };
      lines.push({ vals: m, cls: "s1" }, { vals: sig, cls: "s2" });
      guides.push(0);
    } else if (p.name === "atr") {
      const tr = data.map((d, i) => (i ? Math.max(d.h - d.l, Math.abs(d.h - data[i - 1].c), Math.abs(d.l - data[i - 1].c)) : d.h - d.l));
      lines.push({ vals: wilder(tr, p.args[0] ?? 14), cls: "s3" });
    } else if (p.name === "stoch") {
      const [k, dd] = [p.args[0] ?? 14, p.args[1] ?? 3];
      const raw = data.map((_, i) => {
        if (i < k - 1) return null;
        const win = data.slice(i - k + 1, i + 1);
        const hh = Math.max(...win.map((x) => x.h));
        const ll = Math.min(...win.map((x) => x.l));
        return hh === ll ? 50 : ((data[i].c - ll) / (hh - ll)) * 100;
      });
      const kk = raw.map((_, i) => (i < k + dd - 2 ? null : raw.slice(i - dd + 1, i + 1).reduce((s, v) => s! + v!, 0)! / dd));
      const dl = kk.map((_, i) => (i < k + 2 * dd - 3 ? null : kk.slice(i - dd + 1, i + 1).reduce((s, v) => s! + v!, 0)! / dd));
      lines.push({ vals: kk, cls: "s1" }, { vals: dl, cls: "s2" });
      range = [0, 100];
      guides.push(80, 20);
    } else if (p.name === "obv") {
      let o = 0;
      lines.push({ vals: data.map((d, i) => (i ? (o += d.c > data[i - 1].c ? d.v : d.c < data[i - 1].c ? -d.v : 0) : o)), cls: "s4" });
    } else if (p.name === "volume") {
      bars = { vals: data.map((d) => d.v), cls: (i) => `vol ${data[i].c >= data[i].o ? "up" : "dn"}` };
      range = [0, Math.max(...data.map((d) => d.v)) * 1.05];
    }
    const all = [...lines.flatMap((l) => l.vals.filter((v): v is number => v !== null)), ...(bars?.vals ?? []), ...guides];
    const [plo, phi] = range ?? [Math.min(...all), Math.max(...all)];
    const span = phi - plo || 1;
    const PY = (v: number) => pf.y1 - ((v - plo) / span) * (pf.y1 - pf.y0 - 4) - 2;
    for (const g of guides) {
      svg.line(pf.x0, PY(g), pf.x1, PY(g), "guide");
      if (axis) svg.text(pf.x1 + 5, PY(g) + 4, String(g), "axis");
    }
    if (bars) {
      const base = PY(Math.max(plo, Math.min(0, phi)));
      bars.vals.forEach((v, i) => svg.rect(X(i) - bw / 2, Math.min(base, PY(v)), bw, Math.abs(PY(v) - base), bars!.cls(i)));
    }
    for (const l of lines) series(svg, l.vals, X, PY, `ind ${l.cls}`);
    svg.text(pf.x0 + 4, pf.y0 + 12, p.label, "lbl pane");
    y += h + gap;
  }

  return wrap(svg, w, totalH, spec.title ?? "Candlestick chart", small);
}

// ---------- line ----------

function renderLine(spec: LineSpec, small: boolean): string {
  const axis = spec.axis ?? !small;
  const w = small ? PANEL_W : W;
  const h = spec.height ?? (small ? 150 : 220);
  const data = spec.series.map((s) => {
    if (s.values) return s.values;
    if (!s.path) throw new Error("each line series needs `values` or `path`");
    const bars = s.bars ?? 80;
    const target = interpolate(s.path, bars);
    const rnd = mulberry32(s.seed ?? 11);
    const amp = (s.noise ?? 0.03) * (Math.max(...target) - Math.min(...target) || 1);
    let e = 0;
    return target.map((t) => ((e = 0.5 * e + (rnd() - 0.5) * amp), t + e));
  }).map((vals, k) => {
    if (!spec.series[k].drawdown) return vals;
    // Underwater curve: % below the running peak.
    let peak = -Infinity;
    return vals.map((v) => ((peak = Math.max(peak, v)), (v / peak - 1) * 100));
  });
  const n = Math.max(...data.map((d) => d.length));
  const right = axis ? 46 : 6;
  const fr: Frame = { x0: 6, x1: w - right, y0: 12, y1: h - (spec.xlabel ? 20 : 6) };
  const all = [...data.flat(), ...spec.levels.map((l) => l.price)];
  if (spec.series.some((s) => s.fill)) all.push(0);
  let lo = Math.min(...all);
  let hi = Math.max(...all);
  const pad = (hi - lo || 1) * 0.08;
  lo -= pad;
  hi += pad;
  const X = (i: number) => fr.x0 + ((fr.x1 - fr.x0) * i) / Math.max(n - 1, 1);
  const Y = (v: number) => fr.y1 - ((v - lo) / (hi - lo)) * (fr.y1 - fr.y0);
  const svg = new Svg();
  svg.rect(0, 0, w, h, "bg");
  priceAxis(svg, fr, lo, hi, Y, axis, small ? 4 : 5);
  for (const l of spec.levels) {
    const cls = kindClass(l.kind, "neutral");
    svg.line(fr.x0, Y(l.price), fr.x1, Y(l.price), `lvl ${cls}`);
    if (l.label) svg.text(fr.x0 + 4, Y(l.price) - 4, l.label, `lbl ${cls}`);
  }
  data.forEach((vals, k) => {
    const s = spec.series[k];
    const cls = s.kind ? kindClass(s.kind, "neutral") : `s${(k % 5) + 1}`;
    if (s.fill) svg.poly([[X(0), Y(0)], ...vals.map((v, i) => [X(i), Y(v)] as [number, number]), [X(vals.length - 1), Y(0)]], `area ${cls}`, true);
    series(svg, vals, X, Y, `ind thick ${cls}`);
  });
  let lx = fr.x0 + 4;
  spec.series.forEach((s, k) => {
    if (!s.name) return;
    const cls = s.kind ? kindClass(s.kind, "neutral") : `s${(k % 5) + 1}`;
    svg.text(lx, fr.y0 + 4, s.name, `lbl ${cls}`);
    lx += s.name.length * 7.8 + 14;
  });
  for (const m of spec.marks) {
    const vals = data[m.series ?? 0];
    const i = Math.max(0, Math.min(vals.length - 1, Math.round(m.at)));
    const cls = kindClass(m.kind, "neutral");
    const x = X(m.at);
    const yv = Y(vals[i]);
    svg.add(`<circle cx="${f(x)}" cy="${f(yv)}" r="3" class="dot ${cls}"/>`);
    svg.text(x, yv + ((m.pos ?? "above") === "above" ? -8 : 17), m.text, `lbl ${cls}`, "middle");
  }
  if (spec.xlabel) svg.text((fr.x0 + fr.x1) / 2, h - 5, spec.xlabel, "lbl muted", "middle");
  return wrap(svg, w, h, spec.title ?? "Line chart", small);
}

// ---------- option payoff ----------

function payoffAt(legs: PayoffSpec["legs"], s: number): number {
  return legs.reduce((sum, l) => {
    const sign = l.side === "long" ? 1 : -1;
    let v: number;
    if (l.type === "stock") v = s - (l.price ?? 0);
    else {
      const k = l.strike ?? 0;
      const intrinsic = l.type === "call" ? Math.max(s - k, 0) : Math.max(k - s, 0);
      v = intrinsic - l.premium;
    }
    return sum + sign * v * l.qty;
  }, 0);
}

function renderPayoff(spec: PayoffSpec, small: boolean): string {
  const axis = spec.axis ?? !small;
  const w = small ? PANEL_W : W;
  const h = spec.height ?? (small ? 150 : 230);
  const [a, b] = spec.range;
  const N = 240;
  const xs = Array.from({ length: N + 1 }, (_, i) => a + ((b - a) * i) / N);
  const ys = xs.map((s) => payoffAt(spec.legs, s));
  const right = axis ? 46 : 6;
  const fr: Frame = { x0: 6, x1: w - right, y0: 12, y1: h - (axis ? 22 : 6) };
  let lo = Math.min(0, ...ys);
  let hi = Math.max(0, ...ys);
  const pad = (hi - lo || 1) * 0.12;
  lo -= pad;
  hi += pad;
  const X = (s: number) => fr.x0 + ((s - a) / (b - a)) * (fr.x1 - fr.x0);
  const Y = (v: number) => fr.y1 - ((v - lo) / (hi - lo)) * (fr.y1 - fr.y0);
  const svg = new Svg();
  svg.rect(0, 0, w, h, "bg");
  priceAxis(svg, fr, lo, hi, Y, axis, 4);
  if (axis) {
    const xt = niceTicks(a, b, 5);
    const step = xt[1] - xt[0];
    for (const t of xt) svg.text(X(t), h - 6, fmtPrice(t, step), "axis", "middle");
  }
  // Profit and loss areas.
  const pos: [number, number][] = [[X(a), Y(0)], ...xs.map((s, i) => [X(s), Y(Math.max(ys[i], 0))] as [number, number]), [X(b), Y(0)]];
  const neg: [number, number][] = [[X(a), Y(0)], ...xs.map((s, i) => [X(s), Y(Math.min(ys[i], 0))] as [number, number]), [X(b), Y(0)]];
  svg.poly(pos, "area k-bull", true);
  svg.poly(neg, "area k-bear", true);
  svg.line(fr.x0, Y(0), fr.x1, Y(0), "zero");
  // Strikes.
  const strikes = [...new Set(spec.legs.filter((l) => l.type !== "stock").map((l) => l.strike!))];
  strikes.sort((p, q) => p - q);
  let lastX = -Infinity;
  let row = 0;
  for (const k of strikes) {
    svg.line(X(k), fr.y0, X(k), fr.y1, "guide");
    // Stagger labels of strikes that sit close together so they don't overlap.
    row = X(k) - lastX < (small ? 34 : 40) ? row + 1 : 0;
    lastX = X(k);
    svg.text(X(k), fr.y0 + 2 + row * 13, small ? String(k) : `K ${k}`, "lbl muted", "middle");
  }
  svg.poly(xs.map((s, i) => [X(s), Y(ys[i])] as [number, number]), "ind thick payoff");
  // Breakevens.
  for (let i = 1; i <= N; i++) {
    if ((ys[i - 1] < 0 && ys[i] >= 0) || (ys[i - 1] >= 0 && ys[i] < 0 && ys[i - 1] !== 0)) {
      const s = xs[i - 1] + ((xs[i] - xs[i - 1]) * (0 - ys[i - 1])) / (ys[i] - ys[i - 1]);
      svg.add(`<circle cx="${f(X(s))}" cy="${f(Y(0))}" r="3.2" class="dot k-entry"/>`);
      svg.text(X(s), Y(0) + 16, `BE ${f(s)}`, "lbl k-entry", "middle");
    }
  }
  return wrap(svg, w, h, spec.title ?? "Option payoff at expiry", small);
}

// ---------- entry points ----------

function renderSingle(spec: Single, small: boolean): string {
  if (spec.type === "line") return renderLine(spec, small);
  if (spec.type === "payoff") return renderPayoff(spec, small);
  return renderCandles(spec as CandleSpec, small);
}

const inline = (s: string) =>
  esc(s)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/`([^`]+)`/g, "<code>$1</code>");

/** Parses a chart block's YAML. Throws with a readable message when the spec is invalid. */
export function parseChart(src: string): z.infer<typeof chartSpec> {
  let data: unknown;
  try {
    data = matter(`---\n${src}\n---\n`).data;
  } catch (e) {
    throw new Error(`invalid YAML: ${(e as Error).message.split("\n")[0]}`);
  }
  const r = chartSpec.safeParse(data);
  if (!r.success) {
    const issue = r.error.issues[0];
    // Unions report a generic error; surface the most specific nested issue.
    const deep = (issue as { errors?: { path: PropertyKey[]; message: string }[][] }).errors?.flat().sort((x, y) => y.path.length - x.path.length)[0];
    const i = deep ?? issue;
    throw new Error(`${i.path.join(".") || "(spec)"}: ${i.message}`);
  }
  return r.data;
}

/** Renders a ```chart block to an HTML <figure> with inline SVG. */
export function renderChart(src: string): string {
  const spec = parseChart(src);
  const caption = (title?: string, cap?: string) =>
    title || cap ? `<figcaption>${title ? `<strong>${inline(title)}</strong>` : ""}${title && cap ? " " : ""}${cap ? inline(cap) : ""}</figcaption>` : "";
  if ("panels" in spec) {
    const cols = spec.columns ?? Math.min(spec.panels.length, 3);
    const cells = spec.panels
      .map(
        (p) =>
          `<div class="chart-panel"><div data-pagefind-ignore>${renderSingle(p, true)}</div>${p.title ? `<div class="chart-panel-title">${inline(p.title)}</div>` : ""}${p.caption ? `<div class="chart-panel-cap">${inline(p.caption)}</div>` : ""}</div>`,
      )
      .join("");
    return `<figure class="chart chart-grid" style="--cols:${cols}"><div class="chart-panels">${cells}</div>${caption(spec.title, spec.caption)}</figure>`;
  }
  return `<figure class="chart"><div class="chart-wrap" data-pagefind-ignore>${renderSingle(spec, false)}</div>${caption(spec.title, spec.caption)}</figure>`;
}

/** Finds ```chart blocks in Markdown (for validation). */
export const CHART_BLOCK_RE = /^```chart[^\n]*\n([\s\S]*?)\n```[ \t]*$/gm;
