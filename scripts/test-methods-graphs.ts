/* Checks the 12 Methods pages that show graphs: Graphs, Domain and Range.
 * Each answer is worked out a second, separate way: the equation text is
 * read back into a function and compared with what is drawn.
 * Run with: npm run test:methods   (N=… sets the number of questions per page) */
import { generateProblem } from '../utils/gameLogic';
import { GameMode, GraphParams, MathProblem } from '../types';
import { graphValue, viewFor, looksSame, graphPieces, verticalAsymptotes, GraphView } from '../utils/methodsGraph';

let checks = 0, failures = 0;
const fail = (msg: string) => { failures++; if (failures <= 25) console.log('FAIL', msg); };
const ok = (cond: boolean, msg: string) => { checks++; if (!cond) fail(msg); };
const N = Number(process.env.N || 3000);

/** Turn the LaTeX after "y =" into a JavaScript function of x. */
function readEquation(latex: string): (x: number) => number {
  let s = latex.replace(/^.*?y\s*=\s*/, '');
  const group = (src: string, i: number) => { // contents of {...} starting at src[i] === '{'
    let depth = 0;
    for (let j = i; j < src.length; j++) {
      if (src[j] === '{') depth++;
      else if (src[j] === '}' && --depth === 0) return { inner: src.slice(i + 1, j), end: j + 1 };
    }
    throw new Error('unbalanced ' + src);
  };
  const expand = (src: string): string => {
    let out = '';
    for (let i = 0; i < src.length;) {
      if (src.startsWith('\\frac', i)) {
        const a = group(src, i + 5), b = group(src, a.end);
        out += `((${expand(a.inner)})/(${expand(b.inner)}))`; i = b.end;
      } else if (src.startsWith('\\sqrt', i)) {
        const a = group(src, i + 5); out += `Math.sqrt(${expand(a.inner)})`; i = a.end;
      } else if (src.startsWith('e^{', i)) {
        const a = group(src, i + 2); out += `Math.exp(${expand(a.inner)})`; i = a.end;
      } else if (src.startsWith('\\log_e', i)) { out += 'Math.log'; i += 6; }
      else if (/^\\(sin|cos|tan)/.test(src.slice(i))) { out += 'Math.' + src.slice(i + 1, i + 4); i += 4; }
      else if (src[i] === '^') {
        if (src[i + 1] === '{') { const a = group(src, i + 1); out += `**(${expand(a.inner)})`; i = a.end; }
        else { out += '**' + src[i + 1]; i += 2; }
      } else { out += src[i]; i++; }
    }
    return out;
  };
  s = expand(s).replace(/\s+/g, '');
  s = s.replace(/(\d)(x|M|\()/g, '$1*$2').replace(/\)(\(|x|M)/g, ')*$1');
  s = s.replace(/(^|[=(*/+])-(?=[xM(])/g, '$1-1*');
  // eslint-disable-next-line no-new-func
  return new Function('x', `return ${s};`) as (x: number) => number;
}

const sameFunction = (f: (x: number) => number, p: GraphParams, view: GraphView) => {
  let compared = 0;
  for (let i = 0; i < 300; i++) {
    const x = view.x[0] + (view.x[1] - view.x[0]) * (i + 0.31) / 300;
    const a = f(x), b = graphValue(p, x);
    if (!Number.isFinite(a) || !Number.isFinite(b)) { if (Number.isFinite(a) !== Number.isFinite(b)) return false; continue; }
    if (Math.abs(a - b) > 1e-6 * Math.max(1, Math.abs(a))) return false;
    compared++;
  }
  return compared > 20;
};

const inView = (v: GraphView, x: number, y: number) => x >= v.x[0] && x <= v.x[1] && y >= v.y[0] && y <= v.y[1];

// ---------- Graphs: pick the graph that matches the equation ----------
const typeCount: Record<string, number> = {};
for (let n = 0; n < N; n++) {
  const pr = generateProblem(GameMode.METHODS_GRAPHS) as MathProblem;
  const opts = pr.options as GraphParams[];
  const tag = `graphs #${n} "${pr.question}"`;
  ok(opts.length === 4, `${tag}: ${opts.length} cards`);
  const view = opts[0].view!;
  ok(opts.every(o => o.view === view), `${tag}: cards do not share one window`);
  ok(!pr.question.includes('(x)^'), `${tag}: writes (x)`);
  const f = readEquation(pr.question);
  const matches = opts.map(o => sameFunction(f, o, view));
  ok(matches[Number(pr.answer)], `${tag}: the marked card is not the equation's graph`);
  ok(matches.filter(Boolean).length === 1, `${tag}: ${matches.filter(Boolean).length} cards match the equation`);
  for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++)
    ok(!looksSame(opts[i], opts[j], view), `${tag}: cards ${i} and ${j} look the same`);
  const right = opts[Number(pr.answer)];
  typeCount[right.type] = (typeCount[right.type] || 0) + 1;
  // Key features of the right graph are on screen.
  if (right.type === 'hyperbola' || right.type === 'truncus') ok(inView(view, right.h, right.k), `${tag}: asymptotes off the grid`);
  if (right.type === 'exponential') ok(right.k > view.y[0] && right.k < view.y[1], `${tag}: asymptote off the grid`);
  if (right.type === 'sqrt' || right.type === 'quadratic' || right.type === 'cubic') ok(inView(view, right.h, right.k), `${tag}: start/turning point off the grid`);
  for (const o of opts) {
    let shown = 0, total = 0;
    for (const piece of graphPieces(o, view)) for (const [x, y] of piece) { total++; if (inView(view, x, y)) shown++; }
    ok(shown > 20, `${tag}: a card shows almost none of its graph`);
  }
  if (right.type === 'tan') ok(verticalAsymptotes(right, view.x[0], view.x[1]).length > 0, `${tag}: tan graph with no asymptote on screen`);
  // Every dashed vertical line is where the function blows up, and every
  // blow-up has one: find them separately by scanning for cos(mx) = 0 or x = h.
  for (const o of opts) {
    const drawn = verticalAsymptotes(o, view.x[0], view.x[1]);
    const found: number[] = [];
    if (o.type === 'hyperbola' || o.type === 'truncus') found.push(o.h);
    if (o.type === 'tan') {
      const steps = 20000;
      for (let i = 0; i < steps; i++) {
        const x = view.x[0] + (view.x[1] - view.x[0]) * i / steps, x2 = view.x[0] + (view.x[1] - view.x[0]) * (i + 1) / steps;
        if ((Math.cos(o.h * x) < 0) !== (Math.cos(o.h * x2) < 0)) found.push((x + x2) / 2);
      }
    }
    ok(drawn.length === found.length && drawn.every((x, i) => Math.abs(x - found[i]) < 1e-3),
      `${tag}: ${o.type} asymptotes drawn at ${drawn.map(x => x.toFixed(2))}, should be ${found.map(x => x.toFixed(2))}`);
  }
}
ok(Object.keys(typeCount).length === 10, `only ${Object.keys(typeCount).length} graph types appeared`);

// ---------- Maximal domain ----------
const parseDomain = (s: string): ((x: number) => boolean) | null => {
  let m = s.match(/^\\mathbb\{R\} \\setminus \\\{(-?\d+)\\\}$/);
  if (m) { const v = +m[1]; return x => x !== v; }
  if (s === '\\mathbb{R}') return () => true;
  m = s.match(/^([[(])(-?\d+), \\infty\)$/);
  if (m) { const v = +m[2], closed = m[1] === '['; return x => (closed ? x >= v : x > v); }
  m = s.match(/^\(-\\infty, (-?\d+)([\])])$/);
  if (m) { const v = +m[1], closed = m[2] === ']'; return x => (closed ? x <= v : x < v); }
  return null;
};
for (let n = 0; n < N; n++) {
  const pr = generateProblem(GameMode.YEAR12_MAXIMAL_DOMAIN) as MathProblem;
  const opts = pr.options as string[];
  const tag = `domain #${n} "${pr.question}"`;
  ok(!pr.question.includes('ln_e'), `${tag}: writes ln_e`);
  ok(opts.length === 4 && new Set(opts).size === 4, `${tag}: options ${JSON.stringify(opts)}`);
  const parsed = opts.map(parseDomain);
  ok(parsed.every(Boolean), `${tag}: an option is not a domain: ${JSON.stringify(opts)}`);
  const f = readEquation(pr.question);
  const xs: number[] = [];
  for (let x = -10; x <= 10; x += 0.25) xs.push(x);
  const truth = (x: number) => Number.isFinite(f(x));
  const agrees = (p: (x: number) => boolean) => xs.every(x => p(x) === truth(x));
  const right = parsed[Number(pr.answer)];
  ok(!!right && agrees(right), `${tag}: marked answer ${opts[Number(pr.answer)]} is not the domain`);
  ok(parsed.filter(p => p && agrees(p)).length === 1, `${tag}: more than one option is the domain`);
  if (pr.graph) ok(sameFunction(f, pr.graph, viewFor([pr.graph])), `${tag}: the drawn graph is not the equation`);
}

// ---------- Range of a restricted function ----------
const parseRange = (s: string) => {
  const m = s.match(/^([[(])(-?\d+), (-?\d+)([\])])$/);
  return m ? { lo: +m[2], hi: +m[3], loIn: m[1] === '[', hiIn: m[4] === ']' } : null;
};
for (let n = 0; n < N; n++) {
  const pr = generateProblem(GameMode.YEAR12_RANGE) as MathProblem;
  const g = pr.graph!;
  const dc = g.domainContext!;
  const opts = pr.options as string[];
  const tag = `range #${n} ${pr.question} ${JSON.stringify(g)}`;
  ok(opts.length === 4 && new Set(opts).size === 4, `${tag}: options ${JSON.stringify(opts)}`);
  ok(!pr.question.includes('(x)^'), `${tag}: writes (x)`);
  if (pr.question.includes('y =')) ok(sameFunction(readEquation(pr.question.split('\\text{ on')[0]), g, viewFor([g])), `${tag}: drawn graph is not the equation`);
  // Extremes happen at an end point or the turning point, so check those.
  const s = dc.startX!, e = dc.endX!;
  const cands = [{ y: graphValue(g, s), inc: !dc.startOpen }, { y: graphValue(g, e), inc: !dc.endOpen }];
  if (g.type === 'quadratic' && g.h > s && g.h < e) cands.push({ y: g.k, inc: true });
  const lo = Math.min(...cands.map(c => c.y)), hi = Math.max(...cands.map(c => c.y));
  const want = { lo, hi, loIn: cands.some(c => c.y === lo && c.inc), hiIn: cands.some(c => c.y === hi && c.inc) };
  const got = parseRange(opts[Number(pr.answer)]);
  ok(!!got && got.lo === want.lo && got.hi === want.hi && got.loIn === want.loIn && got.hiIn === want.hiIn,
    `${tag}: marked ${opts[Number(pr.answer)]}, should be ${want.loIn ? '[' : '('}${lo}, ${hi}${want.hiIn ? ']' : ')'}`);
  ok(Math.abs(lo) <= 8 && Math.abs(hi) <= 8, `${tag}: range goes beyond ±8`);
  const view = viewFor([g]);
  ok(inView(view, s, graphValue(g, s)) && inView(view, e, graphValue(g, e)), `${tag}: an end point is off the grid`);
}

console.log(`Graph types seen: ${JSON.stringify(typeCount)}`);
console.log(`${checks} checks, ${failures} failures`);
if (failures) process.exit(1);
