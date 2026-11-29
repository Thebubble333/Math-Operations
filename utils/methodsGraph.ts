// Pure maths for the 12 Methods graphs: function values, asymptotes, the
// viewing window, the plotted pieces and a "do these two graphs look the
// same?" check. No React here, so scripts/test-methods-graphs.ts can run it.

import { GraphParams } from '../types';

export interface GraphView {
  x: [number, number];
  y: [number, number];
  /** Trig graphs: x ticks every pi/2, labelled at multiples of pi. */
  pi?: boolean;
}

const TRIG = ['sin', 'cos', 'tan'];
export const isTrig = (p: GraphParams) => TRIG.includes(p.type);

/** y-value of the graph at x (NaN outside the function's domain). */
export const graphValue = (p: GraphParams, x: number): number => {
  const { a, h, k } = p;
  switch (p.type) {
    case 'linear': return a * (x - h) + k;
    case 'quadratic': return a * (x - h) ** 2 + k;
    case 'cubic': return a * (x - h) ** 3 + k;
    case 'hyperbola': return x === h ? NaN : a / (x - h) + k;
    case 'truncus': return x === h ? NaN : a / (x - h) ** 2 + k;
    case 'sqrt': return x < h ? NaN : a * Math.sqrt(x - h) + k;
    case 'exponential': return a * Math.exp(h * x) + k;
    case 'sin': return a * Math.sin(h * x) + k;
    case 'cos': return a * Math.cos(h * x) + k;
    case 'tan': return a * Math.tan(h * x) + k;
  }
};

/** Vertical asymptotes inside [x0, x1]. For tan(mx): mx = pi/2 + n*pi. */
export const verticalAsymptotes = (p: GraphParams, x0: number, x1: number): number[] => {
  if (p.type === 'hyperbola' || p.type === 'truncus') return p.h > x0 && p.h < x1 ? [p.h] : [];
  if (p.type === 'tan') {
    const m = Math.abs(p.h);
    const out: number[] = [];
    const nLo = Math.ceil((x0 * m - Math.PI / 2) / Math.PI);
    const nHi = Math.floor((x1 * m - Math.PI / 2) / Math.PI);
    for (let n = nLo; n <= nHi; n++) {
      const x = (Math.PI / 2 + n * Math.PI) / m;
      if (x > x0 && x < x1) out.push(x);
    }
    return out;
  }
  return [];
};

export const horizontalAsymptote = (p: GraphParams): number | null =>
  p.type === 'hyperbola' || p.type === 'truncus' || p.type === 'exponential' ? p.k : null;

/** The x-interval actually drawn (a restricted domain, or the whole window). */
export const drawnDomain = (p: GraphParams, view: GraphView): [number, number] => {
  let lo = view.x[0], hi = view.x[1];
  const dc = p.domainContext;
  if (dc?.startX !== undefined && dc.startX !== null) lo = Math.max(lo, dc.startX);
  if (dc?.endX !== undefined && dc.endX !== null) hi = Math.min(hi, dc.endX);
  if (p.type === 'sqrt') lo = Math.max(lo, p.h);
  return [lo, hi];
};

/**
 * The curve as lists of [x, y] points, broken at every vertical asymptote.
 * Points beyond the window are clamped a little outside it, so the clip
 * path trims the curve cleanly at the frame edge.
 */
export const graphPieces = (p: GraphParams, view: GraphView, samples = 480): [number, number][][] => {
  const [lo, hi] = drawnDomain(p, view);
  if (!(hi > lo)) return [];
  const span = view.y[1] - view.y[0];
  const yLo = view.y[0] - span, yHi = view.y[1] + span;
  const cuts = [lo, ...verticalAsymptotes(p, lo, hi), hi];
  const pieces: [number, number][][] = [];
  const gap = (view.x[1] - view.x[0]) * 1e-4;
  for (let i = 0; i + 1 < cuts.length; i++) {
    const s = cuts[i] + (i === 0 ? 0 : gap);
    const e = cuts[i + 1] - (i + 1 === cuts.length - 1 ? 0 : gap);
    const n = Math.max(8, Math.ceil(samples * (e - s) / (view.x[1] - view.x[0])));
    const pts: [number, number][] = [];
    for (let j = 0; j <= n; j++) {
      // Denser sampling near the ends of a piece, where asymptotes make the curve steep.
      const t = j / n;
      const u = i === 0 && i + 1 === cuts.length - 1 ? t : 0.5 - 0.5 * Math.cos(Math.PI * t);
      const x = s + (e - s) * u;
      const y = graphValue(p, x);
      if (!Number.isFinite(y)) continue;
      pts.push([x, Math.min(yHi, Math.max(yLo, y))]);
    }
    if (pts.length > 1) pieces.push(pts);
  }
  return pieces;
};

/** Window that shows every graph in the list (the 4 cards share one window). */
export const viewFor = (graphs: GraphParams[]): GraphView => {
  if (graphs.every(isTrig)) {
    let top = 1, bottom = -1;
    for (const g of graphs) {
      top = Math.max(top, g.k + Math.abs(g.a));
      bottom = Math.min(bottom, g.k - Math.abs(g.a));
    }
    return { x: [-2 * Math.PI, 2 * Math.PI], y: [Math.floor(bottom) - 1, Math.ceil(top) + 1], pi: true };
  }
  const xs = [-6, 6], ys = [-6, 6];
  for (const g of graphs) {
    const dc = g.domainContext;
    if (!dc) continue;
    for (const x of [dc.startX, dc.endX]) {
      if (x === undefined || x === null) continue;
      xs.push(x);
      const y = graphValue(g, x);
      if (Number.isFinite(y)) ys.push(y);
    }
  }
  // Grow past ±6 only when an end point needs it, keeping one unit of room.
  const lo = (v: number[]) => { const m = Math.min(...v); return m < -6 ? Math.floor(m) - 1 : -6; };
  const hi = (v: number[]) => { const m = Math.max(...v); return m > 6 ? Math.ceil(m) + 1 : 6; };
  return { x: [lo(xs), hi(xs)], y: [lo(ys), hi(ys)] };
};

/** Major grid step for a span of units (1, 2 or 5). */
export const niceStep = (span: number) => (span <= 14 ? 1 : span <= 28 ? 2 : 5);

/**
 * Do two graphs look the same in this window? Compares the drawn heights
 * (clamped to just outside the window) at many x-values, and whether each
 * graph exists there.
 */
export const looksSame = (p: GraphParams, q: GraphParams, view: GraphView, tol = 0.4): boolean => {
  const [x0, x1] = view.x;
  const yLo = view.y[0] - 0.5, yHi = view.y[1] + 0.5;
  const clamp = (y: number) => Math.min(yHi, Math.max(yLo, y));
  const [pl, ph] = drawnDomain(p, view), [ql, qh] = drawnDomain(q, view);
  const n = 400;
  for (let i = 0; i <= n; i++) {
    const x = x0 + (x1 - x0) * (i + 0.37) / (n + 1);
    const yp = x >= pl && x <= ph ? graphValue(p, x) : NaN;
    const yq = x >= ql && x <= qh ? graphValue(q, x) : NaN;
    const ep = Number.isFinite(yp), eq = Number.isFinite(yq);
    if (ep !== eq) return false;
    if (ep && Math.abs(clamp(yp) - clamp(yq)) > tol) return false;
  }
  return true;
};

/** Tick label for a trig x-value that is a multiple of pi (e.g. "−2π", "π"). */
export const piLabel = (x: number): string => {
  const n = Math.round(x / Math.PI);
  if (n === 0) return '0';
  const sign = n < 0 ? '−' : '';
  return `${sign}${Math.abs(n) === 1 ? '' : Math.abs(n)}π`;
};

export const minus = (n: number) => (n < 0 ? `−${-n}` : `${n}`);
