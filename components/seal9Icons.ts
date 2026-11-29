/* Menu tile icons for 9 SEAL. Each one is the diagram the skill works on, drawn exactly:
 * one line thickness for every icon (worked out from the Polygon Angles construction),
 * blue for the shape and what is given, violet for what the skill is about, and no text.
 * Colours come from CSS variables so the tiles follow dark mode:
 *   --mi-tile (tile), --mi-shape (blue), --mi-accent (violet).
 * The SVG markup is built once per icon and cached. */

export type Pt = [number, number];

const R = Math.PI / 180, S36 = Math.sin(36 * R), S54 = Math.sin(54 * R), S72 = Math.sin(72 * R);
export const SC = 'var(--mi-shape, #2563eb)', AC = 'var(--mi-accent, #7c3aed)', TILE = 'var(--mi-tile, #f3f4f6)';
export const MARGIN = 8, WASH_IN = 0.18, WASH_EX = 0.25;
export const f = (x: number) => +x.toFixed(3);
export const P = (p: Pt) => `${f(p[0])} ${f(p[1])}`;
export const at = (v: Pt, r: number, a: number): Pt => [v[0] + r * Math.cos(a * R), v[1] + r * Math.sin(a * R)];
export const sub = (a: Pt, b: Pt): Pt => [a[0] - b[0], a[1] - b[1]];
export const add = (a: Pt, b: Pt, k = 1): Pt => [a[0] + b[0] * k, a[1] + b[1] * k];
export const unit = (v: Pt): Pt => { const l = Math.hypot(v[0], v[1]); return [v[0] / l, v[1] / l]; };
export const mid = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const ang = (v: Pt, p: Pt) => Math.atan2(p[1] - v[1], p[0] - v[0]) / R;
const tile = (body: string) =>
  `<svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true" focusable="false"><rect width="100" height="100" rx="16" fill="${TILE}"/>${body}</svg>`;
const bisect = (lo: number, hi: number, below: (m: number) => boolean) => {
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (below(m)) lo = m; else hi = m; }
  return (lo + hi) / 2;
};

/* ---------- Polygon Angles ----------
 * A regular pentagon, its base extended as a dashed line. The interior and exterior angles at the
 * corner share one radius (0.32 × side). The line out starts with a full gap measured from the outside
 * edge of the slanted side, has 5 equal dashes with gaps of 0.8 × dash, and the exterior arc's inner and
 * outer edges meet the top of the line exactly at the two ends of the last dash. That condition fixes the
 * line thickness, which every other icon then uses. */
const POLY = { n: 5, gam: 0.8, rho: 0.32 };
interface PolyGeom { V: Pt[]; BR: Pt; r: number; ri: number; ro: number; h: number; w: number; a: number; b: number;
  dashes: Pt[]; resid: number; box: number[]; dx: number; dy: number }
function polyBuild(RAD: number, w: number): PolyGeom {
  const V = [0, 1, 2, 3, 4].map(k => at([0, 0], RAD, -90 + 72 * k));
  const BR = V[2], side = 2 * RAD * S36, h = w / 2, r = POLY.rho * side, ri = r - h, ro = r + h, e = h / S72;
  const a = Math.sqrt(Math.max(0, ri * ri - h * h)), b = Math.sqrt(ro * ro - h * h), d = b - a, g = POLY.gam * d;
  const dashes: Pt[] = [];
  for (let i = 0; i < POLY.n; i++) { const x1 = e + g + i * (g + d); dashes.push([x1, x1 + d]); }
  const tip = h / S54, xs = [BR[0] + dashes[POLY.n - 1][1]], ys = [BR[1] + h];
  V.forEach(v => { xs.push(v[0] + v[0] / RAD * tip); ys.push(v[1] + v[1] / RAD * tip); });
  return { V, BR, r, ri, ro, h, w, a, b, dashes, resid: a - dashes[POLY.n - 1][0],
    box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], dx: 0, dy: 0 };
}
const polyFit = (w: number) => bisect(0.5, 200, m => { const G = polyBuild(m, w); return Math.max(G.box[2] - G.box[0], G.box[3] - G.box[1]) < 100 - 2 * MARGIN; });
let polyCache: PolyGeom | null = null;
function polyGeom(): PolyGeom {
  if (polyCache) return polyCache;
  const w = bisect(0.02, 12, m => polyBuild(polyFit(m), m).resid > 0);
  const G = polyBuild(polyFit(w), w);
  G.dx = 50 - (G.box[0] + G.box[2]) / 2; G.dy = 50 - (G.box[1] + G.box[3]) / 2;
  return (polyCache = G);
}
function polygonIcon(): string {
  const G = polyGeom(), { V, BR, r, ri, ro, h, w } = G, y0 = BR[1] - h, X = (x: number) => BR[0] + x, b: string[] = [];
  // exterior arc: a ring sector cut flat along the top of the line, under everything
  b.push(`<path d="M${P(at(BR, ro, 288))}A${f(ro)} ${f(ro)} 0 0 1 ${f(X(G.b))} ${f(y0)}H${f(X(G.a))}A${f(ri)} ${f(ri)} 0 0 0 ${P(at(BR, ri, 288))}Z" fill="${AC}"/>`);
  b.push(`<path d="M${P(BR)}L${P(at(BR, r, 180))}A${f(r)} ${f(r)} 0 0 1 ${P(at(BR, r, 288))}Z" fill="${SC}" fill-opacity="${WASH_IN}"/>`);
  b.push(`<path d="M${P(at(BR, h / S72, 288))}L${P(at(BR, r, 288))}A${f(r)} ${f(r)} 0 0 1 ${f(X(Math.sqrt(r * r - h * h)))} ${f(y0)}Z" fill="${AC}" fill-opacity="${WASH_EX}"/>`);
  let prev = 0;   // every gap, through the full thickness of the line, at half strength
  G.dashes.forEach(([x1, x2]) => { b.push(`<rect x="${f(X(prev))}" y="${f(y0)}" width="${f(x1 - prev)}" height="${f(w)}" fill="${AC}" fill-opacity="${WASH_EX / 2}"/>`); prev = x2; });
  G.dashes.forEach(([x1, x2]) => b.push(`<rect x="${f(X(x1))}" y="${f(y0)}" width="${f(x2 - x1)}" height="${f(w)}" fill="${SC}"/>`));
  b.push(`<path d="M${V.map(P).join('L')}Z" fill="none" stroke="${SC}" stroke-width="${f(w)}" stroke-linejoin="miter" stroke-miterlimit="10"/>`);
  b.push(`<path d="M${P(at(BR, r, 180))}A${f(r)} ${f(r)} 0 0 1 ${P(at(BR, r, 288))}" fill="none" stroke="${SC}" stroke-width="${f(w)}"/>`);
  return tile(`<g transform="translate(${f(G.dx)} ${f(G.dy)})">${b.join('')}</g>`);
}

/* ---------- drawing kit for the other icons ----------
 * Layers: 0 marks under everything (arcs, right angles), 1 washes, 2 lines, 3 marks on top (ticks, dots, arrows).
 * Every shape grows a bounding box that includes the corners of its lines, so the icon can be centred exactly. */
export class Ctx {
  L: string[][] = [[], [], [], []];
  b = [1e9, 1e9, -1e9, -1e9];
  constructor(public s: number, public W: number) {}
  p(x: number, y: number): Pt { return [x * this.s, y * this.s]; }
  ext(q: Pt, pad = 0) { const b = this.b; b[0] = Math.min(b[0], q[0] - pad); b[1] = Math.min(b[1], q[1] - pad); b[2] = Math.max(b[2], q[0] + pad); b[3] = Math.max(b[3], q[1] + pad); }
  st(col: string) { return `fill="none" stroke="${col}" stroke-width="${f(this.W)}" stroke-linejoin="miter" stroke-miterlimit="10"`; }
  seg(a: Pt, b: Pt, col = SC, layer = 2) { this.L[layer].push(`<path d="M${P(a)}L${P(b)}" ${this.st(col)}/>`); this.ext(a, this.W / 2); this.ext(b, this.W / 2); }
  poly(pts: Pt[], col = SC, layer = 2) {
    this.L[layer].push(`<path d="M${pts.map(P).join('L')}Z" ${this.st(col)}/>`);
    pts.forEach((v, i) => {
      const a = unit(sub(pts[(i + pts.length - 1) % pts.length], v)), b = unit(sub(pts[(i + 1) % pts.length], v));
      const half = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1]))) / 2, out = unit([-(a[0] + b[0]), -(a[1] + b[1])]);
      this.ext(add(v, out, (this.W / 2) / Math.sin(half)));
    });
  }
  fill(pts: Pt[], col: string, op: number) { this.L[1].push(`<path d="M${pts.map(P).join('L')}Z" fill="${col}" fill-opacity="${op}"/>`); }
  circle(c: Pt, r: number, col = SC) { this.L[2].push(`<circle cx="${f(c[0])}" cy="${f(c[1])}" r="${f(r)}" ${this.st(col)}/>`); this.ext(c, r + this.W / 2); }
  dot(c: Pt, col = SC, r = this.W * 1.5) { this.L[3].push(`<circle cx="${f(c[0])}" cy="${f(c[1])}" r="${f(r)}" fill="${col}"/>`); this.ext(c, r); }
  box(c: Pt, col = AC, h = this.W * 1.7) { this.L[3].push(`<rect x="${f(c[0] - h)}" y="${f(c[1] - h)}" width="${f(2 * h)}" height="${f(2 * h)}" fill="${col}"/>`); this.ext(c, h); }
  arc(c: Pt, r: number, a1: number, a2: number, col: string, layer = 0) {
    this.L[layer].push(`<path d="M${P(at(c, r, a1))}A${f(r)} ${f(r)} 0 ${a2 - a1 > 180 ? 1 : 0} 1 ${P(at(c, r, a2))}" ${this.st(col)}/>`);
  }
  wedge(c: Pt, r: number, a1: number, a2: number, col: string, op: number) {
    this.L[1].push(`<path d="M${P(c)}L${P(at(c, r, a1))}A${f(r)} ${f(r)} 0 ${a2 - a1 > 180 ? 1 : 0} 1 ${P(at(c, r, a2))}Z" fill="${col}" fill-opacity="${op}"/>`);
  }
  /** The angle pvq (the one under 180°): a wash and an arc, both under the lines. */
  angle(v: Pt, p: Pt, q: Pt, r: number, col: string) {
    let a1 = ang(v, p), d = ((ang(v, q) - a1) % 360 + 360) % 360;
    if (d > 180) { a1 = ang(v, q); d = 360 - d; }
    this.wedge(v, r, a1, a1 + d, col, col === AC ? WASH_EX : WASH_IN); this.arc(v, r, a1, a1 + d, col);
  }
  tick(a: Pt, b: Pt, n: number, col = AC) {
    const u = unit(sub(b, a)), nr: Pt = [-u[1], u[0]], m = mid(a, b), len = this.W * 1.9, gap = this.W * 2;
    for (let k = 0; k < n; k++) {
      const c = add(m, u, (k - (n - 1) / 2) * gap);
      this.L[3].push(`<path d="M${P(add(c, nr, len))}L${P(add(c, nr, -len))}" ${this.st(col)}/>`);
      this.ext(add(c, nr, len), this.W / 2); this.ext(add(c, nr, -len), this.W / 2);
    }
  }
  right(v: Pt, p: Pt, q: Pt, col = AC, sz = this.W * 3.2) {
    const a = unit(sub(p, v)), b = unit(sub(q, v));
    this.L[0].push(`<path d="M${P(add(v, a, sz))}L${P(add(add(v, a, sz), b, sz))}L${P(add(v, b, sz))}" ${this.st(col)}/>`);
  }
  chev(c: Pt, dir: Pt, col = SC) {
    const u = unit(dir), n: Pt = [-u[1], u[0]], h = this.W * 1.7;
    this.L[3].push(`<path d="M${P(add(add(c, u, -h / 2), n, h))}L${P(add(c, u, h / 2))}L${P(add(add(c, u, -h / 2), n, -h))}" ${this.st(col)}/>`);
    this.ext(add(c, n, h), this.W); this.ext(add(c, n, -h), this.W);
  }
  head(tip: Pt, dir: Pt, col = AC, len = this.W * 3.4) {
    const u = unit(dir), n: Pt = [-u[1], u[0]], b = add(tip, u, -len), hw = len * 0.56;
    this.L[3].push(`<path d="M${P(tip)}L${P(add(b, n, hw))}L${P(add(b, n, -hw))}Z" fill="${col}"/>`);
    this.ext(tip); this.ext(add(b, n, hw)); this.ext(add(b, n, -hw));
  }
}
/** Scale a drawing so its longer side leaves the margin, then centre it. */
export function render(draw: (c: Ctx) => void): string {
  const W = polyGeom().w;
  const size = (s: number) => { const c = new Ctx(s, W); draw(c); return Math.max(c.b[2] - c.b[0], c.b[3] - c.b[1]); };
  const c = new Ctx(bisect(0.1, 400, m => size(m) < 100 - 2 * MARGIN), W); draw(c);
  return tile(`<g transform="translate(${f(50 - (c.b[0] + c.b[2]) / 2)} ${f(50 - (c.b[1] + c.b[3]) / 2)})">${c.L.flat().join('')}</g>`);
}

const DRAW: Record<string, (c: Ctx) => void> = {
  // parallel lines, a transversal, one pair of alternate angles
  angles: c => {
    const T = c.p(1.2, 0), B = c.p(0.8, 1), L1 = c.p(0, 0), R1 = c.p(2, 0), L2 = c.p(0, 1), R2 = c.p(2, 1), r = 0.3 * c.s;
    c.seg(L1, R1); c.seg(L2, R2); c.seg(c.p(1.36, -0.4), c.p(0.64, 1.4));
    c.chev(c.p(0.3, 0), [1, 0]); c.chev(c.p(0.3, 1), [1, 0]);
    c.angle(T, L1, B, r, SC); c.angle(B, R2, T, r, AC);
  },
  // two congruent triangles (one flipped) marked side, angle, side
  tests: c => {
    ([[0, 1], [2.1, -1]] as Pt[]).forEach(([x0, k]) => {
      const A = c.p(x0, 1), B = c.p(x0 + 0.9 * k, 1), C = c.p(x0 + 0.25 * k, 0);
      c.poly([A, B, C]); c.angle(A, B, C, 0.24 * c.s, AC); c.tick(A, B, 1); c.tick(A, C, 2);
    });
  },
  // two triangles, one corner carried to its match by a ↦ arrow
  mappings: c => {
    const t1 = [c.p(0.2, 0.25), c.p(0, 1.1), c.p(0.8, 1.1)], t2 = [c.p(1.8, 0.25), c.p(2, 1.1), c.p(1.2, 1.1)];
    c.poly(t1); c.poly(t2); c.dot(t1[0], AC, c.W * 1.7); c.dot(t2[0], AC, c.W * 1.7);
    const O = c.p(1, 0.85), S = c.p(0.34, 0.1), rad = Math.hypot(S[0] - O[0], S[1] - O[1]), a1 = ang(O, S), a2 = -180 - a1, len = c.W * 3.4;
    const tip = at(O, rad, a2), base = at(O, rad, a2 - (len / rad) / R);
    c.arc(O, rad, a1, a2 - (len * 0.8 / rad) / R, AC, 3); c.head(tip, sub(tip, base), AC, len);
    c.L[3].push(`<path d="M${P(at(O, rad - c.W * 1.7, a1))}L${P(at(O, rad + c.W * 1.7, a1))}" ${c.st(AC)}/>`);
    c.ext([O[0], O[1] - rad], c.W / 2); c.ext(at(O, rad + c.W * 1.7, a1), c.W / 2);
  },
  // two triangles sharing a side, equal sides marked
  proofs: c => {
    const L = c.p(0, 0.6), T = c.p(0.75, 0), Rt = c.p(1.5, 0.6), B = c.p(0.75, 1.5);
    c.seg(T, B, AC, 1); c.poly([L, T, Rt, B]);
    c.tick(L, T, 1); c.tick(Rt, T, 1); c.tick(L, B, 2); c.tick(Rt, B, 2);
    c.fill([L, T, B], SC, WASH_IN * 0.6);
  },
  // same shape, different size (×1.75), equal angles marked
  simtests: c => {
    ([[0, 1], [0.78, 1.75]] as Pt[]).forEach(([x0, k]) => {
      const A = c.p(x0, 1), B = c.p(x0 + 0.6 * k, 1), C = c.p(x0 + 0.16 * k, 1 - 0.56 * k);
      c.poly([A, B, C]); c.angle(A, B, C, 0.17 * c.s, SC); c.angle(B, A, C, 0.17 * c.s, AC);
    });
  },
  // a line parallel to the base cuts off a similar triangle
  simfind: c => {
    const A = c.p(0.7, 0), B = c.p(0, 1.3), C = c.p(1.7, 1.3), t = 0.55, D = add(A, sub(B, A), t), E = add(A, sub(C, A), t);
    c.fill([A, D, E], AC, WASH_EX); c.seg(D, E, AC, 1); c.poly([A, B, C]);
    c.chev(mid(D, E), [1, 0], AC); c.chev(mid(B, C), [1, 0], SC);
  },
  // a 3-4-5 triangle: radius, half the chord, distance from the centre
  chords: c => {
    const O = c.p(0, 0), A = c.p(-0.8, 0.6), B = c.p(0.8, 0.6), M = c.p(0, 0.6);
    c.fill([O, A, M], AC, WASH_EX); c.right(M, O, A); c.seg(O, M, AC, 1);
    c.circle(O, c.s); c.seg(A, B); c.seg(O, A); c.tick(A, M, 1); c.tick(M, B, 1); c.dot(O);
  },
  // 120° at the centre, 60° at the circumference, on the same arc
  circles: c => {
    const O = c.p(0, 0), A = at(O, c.s, 150), B = at(O, c.s, 30), C = at(O, c.s, 270);
    c.angle(O, A, B, 0.3 * c.s, AC); c.angle(C, A, B, 0.36 * c.s, SC);
    c.circle(O, c.s); c.seg(C, A); c.seg(C, B); c.seg(O, A); c.seg(O, B); c.dot(O);
  },
  // 4 vertices, 6 edges, 4 faces (v + f = e + 2); the middle vertex has degree 3
  degrees: c => {
    const O = c.p(0, 0), V = [270, 30, 150].map(a => at(O, c.s, a));
    c.fill([O, V[1], V[2]], AC, WASH_EX); c.poly(V); V.forEach(v => c.seg(O, v, AC, 2));
    V.forEach(v => c.dot(v, SC, c.W * 1.9)); c.dot(O, AC, c.W * 2.2);
  },
  // a trail through a strip of equilateral triangles
  walks: c => {
    const h = Math.sqrt(3) / 2, A = c.p(0, h), B = c.p(0.5, 0), E = c.p(1, h), C = c.p(1.5, 0), D = c.p(2, h);
    ([[A, E], [E, D], [B, C]] as Pt[][]).forEach(([a, b]) => c.seg(a, b));
    ([[A, B], [B, E], [E, C], [C, D]] as Pt[][]).forEach(([a, b]) => {
      c.seg(a, b, AC); const u = unit(sub(b, a)); c.head(add(mid(a, b), u, c.W * 1.5), u, AC, c.W * 3);
    });
    [B, E, C].forEach(v => c.dot(v, SC, c.W * 1.9)); c.dot(A, AC, c.W * 1.9); c.dot(D, AC, c.W * 1.9);
  },
  // the shortest route between two boxed vertices
  dijkstra: c => {
    const S = c.p(0, 0.7), Pp = c.p(0.9, 0), Q = c.p(0.7, 1.3), T = c.p(1.7, 1.05), F = c.p(2.4, 0.35);
    ([[S, Pp], [Pp, F], [Pp, Q], [Pp, T]] as Pt[][]).forEach(([a, b]) => c.seg(a, b));
    ([[S, Q], [Q, T], [T, F]] as Pt[][]).forEach(([a, b]) => c.seg(a, b, AC));
    [Pp, Q, T].forEach(v => c.dot(v, SC, c.W * 1.9)); c.box(S); c.box(F);
  },
};

export const SEAL9_ICON_KEYS = ['polygons', ...Object.keys(DRAW)];
const cache: Record<string, string> = {};
/** SVG markup for a 9 SEAL menu icon, or '' if there is no icon with that key. */
export function seal9IconSvg(key: string): string {
  if (key in cache) return cache[key];
  const svg = key === 'polygons' ? polygonIcon() : DRAW[key] ? render(DRAW[key]) : '';
  return (cache[key] = svg);
}
