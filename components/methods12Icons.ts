/* Menu tile icons for 12 Methods, drawn with the same kit and line thickness as the
 * 9 SEAL icons: blue for the shape and what is given, violet for what the skill is
 * about, no text. Curves are worked out from their equations, not sketched. */
import { Ctx, Pt, render, SC, AC, WASH_IN, WASH_EX, P, sub, unit, add } from './seal9Icons';

/** Points of y = fn(x) (maths way up) for x from x0 to x1, in drawing units. */
const graph = (c: Ctx, fn: (x: number) => number, x0: number, x1: number, n = 120): Pt[] =>
  Array.from({ length: n + 1 }, (_, i) => { const x = x0 + (x1 - x0) * i / n; return c.p(x, -fn(x)); });

/** An open curve through the points (round joins keep it smooth). */
const curve = (c: Ctx, pts: Pt[], col = SC, layer = 2) => {
  c.L[layer].push(`<path d="M${pts.map(P).join('L')}" fill="none" stroke="${col}" stroke-width="${+c.W.toFixed(3)}" stroke-linejoin="round"/>`);
  pts.forEach(q => c.ext(q, c.W / 2));
};

/** A dashed line from a to b: n dashes, gaps 0.8 × dash, starting with a gap and ending on a dash. */
const dashed = (c: Ctx, a: Pt, b: Pt, n: number, col = SC, layer = 0) => {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), d = len / (1.8 * n), g = 0.8 * d, u = unit(sub(b, a));
  for (let i = 0; i < n; i++) { const s = g + i * (g + d); c.seg(add(a, u, s), add(a, u, s + d), col, layer); }
};

/** x- and y-axes through (ox, oy) with arrowheads, in maths units. */
const axes = (c: Ctx, x0: number, x1: number, y0: number, y1: number, ox = 0, oy = 0) => {
  c.seg(c.p(x0, -oy), c.p(x1, -oy)); c.head(c.p(x1 + c.W * 2.6 / c.s, -oy), [1, 0], SC, c.W * 3);
  c.seg(c.p(ox, -y0), c.p(ox, -y1)); c.head(c.p(ox, -(y1 + c.W * 2.6 / c.s)), [0, -1], SC, c.W * 3);
};

/** Shade under y = fn(x) down to y = base, from x0 to x1. */
const under = (c: Ctx, fn: (x: number) => number, x0: number, x1: number, base: number, col: string, op: number) =>
  c.fill([c.p(x0, -base), ...graph(c, fn, x0, x1, 60), c.p(x1, -base)], col, op);

const DRAW: Record<string, (c: Ctx) => void> = {
  // a hyperbola with its two asymptotes
  graphs: c => {
    const h = 0.3, k = 0.25, a = 0.2, fn = (x: number) => a / (x - h) + k;
    axes(c, -1, 1, -1, 1);
    dashed(c, c.p(h, 1.05), c.p(h, -1.05), 6); dashed(c, c.p(-1, -k), c.p(1, -k), 6);
    // each branch stops where it reaches the top or bottom of the axes (y = ±1)
    curve(c, graph(c, fn, -1, h - a / (1 + k)), AC); curve(c, graph(c, fn, h + a / (1 - k), 1), AC);
  },
  // the unit circle: the point at 60° and the triangle that gives cos and sin
  trigExact: c => {
    const O = c.p(0, 0), Pp = c.p(Math.cos(Math.PI / 3), -Math.sin(Math.PI / 3)), F = c.p(Math.cos(Math.PI / 3), 0);
    c.fill([O, F, Pp], AC, WASH_EX); c.right(F, O, Pp);
    c.seg(c.p(-1.15, 0), c.p(1.15, 0)); c.seg(c.p(0, -1.15), c.p(0, 1.15)); c.circle(O, c.s);
    c.seg(O, Pp, AC); c.seg(Pp, F, AC); c.angle(O, F, Pp, 0.26 * c.s, SC); c.dot(Pp, AC);
  },
  // y = sin x meets y = 1/2 twice in one period
  trigEqns: c => {
    const amp = 0.55, sx = 1 / Math.PI, fn = (x: number) => amp * Math.sin(x / sx);
    c.seg(c.p(0, 0), c.p(2.1, 0)); c.head(c.p(2.1 + c.W * 2.6 / c.s, 0), [1, 0], SC, c.W * 3);
    curve(c, graph(c, fn, 0, 2));
    c.seg(c.p(0, -amp / 2), c.p(2, -amp / 2), AC);
    [Math.PI / 6, 5 * Math.PI / 6].forEach(t => c.dot(c.p(t * sx, -amp / 2), AC));
  },
  // y = √(x + 0.6): the domain starts at the closed end point and runs right
  domain: c => {
    const s = -0.6, fn = (x: number) => 0.85 * Math.sqrt(x - s);
    axes(c, -1, 1, -0.35, 1.2);
    c.seg(c.p(s, 0), c.p(1, 0), AC, 3); c.head(c.p(1 + c.W * 2.6 / c.s, 0), [1, 0], AC, c.W * 3);
    curve(c, graph(c, fn, s, 0.95)); c.dot(c.p(s, 0), AC);
  },
  // a restricted parabola; its range marked on the y-axis
  range: c => {
    const fn = (x: number) => 1.5 * (x - 0.1) ** 2 - 0.5, x0 = -0.5, x1 = 0.9, ax = -0.95;
    axes(c, ax, 1.15, -0.75, 0.75, ax, -0.75);
    dashed(c, c.p(0.1, 0.5), c.p(ax, 0.5), 5); dashed(c, c.p(x1, -fn(x1)), c.p(ax, -fn(x1)), 7);
    c.seg(c.p(ax, 0.5), c.p(ax, -fn(x1)), AC, 3);
    curve(c, graph(c, fn, x0, x1));
    c.dot(c.p(x0, -fn(x0))); c.dot(c.p(0.1, 0.5), AC);
    c.L[3].push(`<circle cx="${P(c.p(x1, -fn(x1))).split(' ')[0]}" cy="${P(c.p(x1, -fn(x1))).split(' ')[1]}" r="${+(c.W * 1.5).toFixed(3)}" fill="var(--mi-tile, #f3f4f6)" stroke="${AC}" stroke-width="${+c.W.toFixed(3)}"/>`);
  },
  // a curve and its tangent at a point
  derivatives: c => {
    const fn = (x: number) => 0.55 * x ** 3 - 0.7 * x, x0 = 0.75, m = 1.65 * x0 ** 2 - 0.7, y0 = fn(x0);
    curve(c, graph(c, fn, -1.15, 1.15));
    c.seg(c.p(x0 - 0.75, -(y0 - 0.75 * m)), c.p(x0 + 0.45, -(y0 + 0.45 * m)), AC);
    c.dot(c.p(x0, -y0), AC);
  },
  // one antiderivative and two more from the family F(x) + c
  antidiff: c => {
    const F = (x: number) => 0.55 * x ** 3 - 0.7 * x;
    [-0.42, 0.42].forEach(k => curve(c, graph(c, x => F(x) + k, -1.1, 1.1), AC, 1));
    curve(c, graph(c, F, -1.1, 1.1));
  },
  // both directions: a curve with its tangent and a copy shifted by c
  mixedCalc: c => {
    const F = (x: number) => 0.55 * x ** 3 - 0.7 * x, x0 = -0.75, m = 1.65 * x0 ** 2 - 0.7, y0 = F(x0);
    curve(c, graph(c, x => F(x) + 0.5, -1.1, 1.1), AC, 1);
    curve(c, graph(c, F, -1.1, 1.1));
    c.seg(c.p(x0 - 0.4, -(y0 - 0.4 * m)), c.p(x0 + 0.7, -(y0 + 0.7 * m)), AC);
    c.dot(c.p(x0, -y0), AC);
  },
  // the bell curve, symmetric tails beyond ±1.2 sd
  normal: c => {
    const sx = 1 / 3, zc = 1.2, fn = (x: number) => Math.exp(-0.5 * (x / sx) ** 2);
    under(c, fn, -1.05, -zc * sx, 0, AC, WASH_EX); under(c, fn, zc * sx, 1.05, 0, AC, WASH_EX);
    c.seg(c.p(-zc * sx, 0), c.p(-zc * sx, -fn(zc * sx)), AC); c.seg(c.p(zc * sx, 0), c.p(zc * sx, -fn(zc * sx)), AC);
    dashed(c, c.p(0, 0), c.p(0, -1), 5);
    c.seg(c.p(-1.1, 0), c.p(1.1, 0)); curve(c, graph(c, fn, -1.05, 1.05));
  },
  // Bi(4, 1/2): bar heights 1 : 4 : 6 : 4 : 1, one value picked out
  binomial: c => {
    const hts = [1, 4, 6, 4, 1].map(v => v / 6), w = 0.34, gap = 0.08, pick = 3;
    hts.forEach((h, i) => {
      const x0 = i * (w + gap), pts: Pt[] = [c.p(x0, 0), c.p(x0, -h), c.p(x0 + w, -h), c.p(x0 + w, 0)];
      const col = i === pick ? AC : SC;
      c.fill(pts, col, i === pick ? WASH_EX : WASH_IN * 0.6);
      c.L[2].push(`<path d="M${pts.map(P).join('L')}" fill="none" stroke="${col}" stroke-width="${+c.W.toFixed(3)}" stroke-linejoin="miter"/>`);
      pts.forEach(q => c.ext(q, c.W / 2));
    });
    c.seg(c.p(-0.08, 0), c.p(5 * w + 4 * gap + 0.08, 0));
  },
  // five 95% intervals from five samples; one misses the true proportion
  sampleProp: c => {
    const centres = [-0.12, 0.22, -0.3, 0.62, 0.05], hw = 0.45, cap = 0.07;
    dashed(c, c.p(0, -0.15), c.p(0, 1.15), 7);
    centres.forEach((m, i) => {
      const y = i * 0.25, col = Math.abs(m) > hw ? AC : SC;
      c.seg(c.p(m - hw, y), c.p(m + hw, y), col);
      c.seg(c.p(m - hw, y - cap), c.p(m - hw, y + cap), col); c.seg(c.p(m + hw, y - cap), c.p(m + hw, y + cap), col);
      c.dot(c.p(m, y), col);
    });
  },
  // one interval: p-hat in the middle, the margin M marked equal either side
  margin: c => {
    const cap = 0.12, A = c.p(-1, 0), B = c.p(1, 0), M = c.p(0, 0);
    c.seg(A, B); c.seg(c.p(-1, -cap), c.p(-1, cap)); c.seg(c.p(1, -cap), c.p(1, cap));
    c.tick(A, M, 1); c.tick(M, B, 1); c.dot(M, AC, c.W * 1.9);
    const y = -0.32;   // the two margins as violet arrows above the line
    ([[0, -1], [0, 1]] as [number, number][]).forEach(([s, e]) => {
      const a = c.p(s, y), b = c.p(e, y), u = unit(sub(b, a));
      c.seg(a, add(b, u, -c.W * 2.4), AC); c.head(b, u, AC, c.W * 3);
    });
  },
};

export const METHODS12_ICON_KEYS = Object.keys(DRAW);
const cache: Record<string, string> = {};
/** SVG markup for a 12 Methods menu icon, or '' if there is no icon with that key. */
export function methods12IconSvg(key: string): string {
  if (key in cache) return cache[key];
  return (cache[key] = DRAW[key] ? render(DRAW[key]) : '');
}
