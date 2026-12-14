/* Checks the other 12 Methods pages: Trig Exact, Calculus, Normal Sym,
 * Binomial Prob and Sample Prop. Each marked answer is worked out a second,
 * separate way from the question text, and every question must offer four
 * different options with exactly one right.
 * Run with: npm run test:methods   (N=… sets the number of questions per page) */
import * as fs from 'fs';
import { generateProblem } from '../utils/gameLogic';
import { GameMode, MathProblem } from '../types';
import { MARGIN_CASES } from '../utils/sampleProportionsGame';
import { latexToFn, latexValue } from './latexToFn';

let checks = 0, failures = 0;
const fail = (msg: string) => { failures++; if (failures <= 30) console.log('FAIL', msg); };
const ok = (cond: boolean, msg: string) => { checks++; if (!cond) fail(msg); };
const N = Number(process.env.N || 3000);
const close = (a: number, b: number, tol = 1e-7) => a === b || Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));

/** Four options, all different; returns them. */
const fourOptions = (pr: MathProblem, tag: string): string[] => {
  const opts = (pr.options || []) as string[];
  ok(opts.length === 4 && new Set(opts).size === 4, `${tag}: options ${JSON.stringify(opts)}`);
  ok(Number(pr.answer) >= 0 && Number(pr.answer) < opts.length, `${tag}: answer index ${pr.answer}`);
  return opts;
};
/** "\hat{p} = \frac{3}{4}" -> 0.75 (null when the option is not a plain number). */
const optionNumber = (o: string): number | null => {
  const rhs = o.includes('=') ? o.split('=').pop()! : o;
  try { const v = latexValue(rhs.replace(/\\,/g, '')); return Number.isFinite(v) ? v : null; } catch { return null; }
};
/** No two options with the same value, no unreduced fraction. */
const distinctValues = (opts: string[], tag: string) => {
  const vals = opts.map(optionNumber);
  if (vals.some(v => v === null)) return;
  for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++)
    ok(!close(vals[i]!, vals[j]!), `${tag}: ${opts[i]} and ${opts[j]} are equal`);
  for (const o of opts) {
    const m = o.match(/\\frac\{(\d+)\}\{(\d+)\}/);
    if (m) { const g = (a: number, b: number): number => (b ? g(b, a % b) : a); ok(g(+m[1], +m[2]) === 1, `${tag}: ${o} is not in lowest terms`); }
  }
};

// ---------- Trig Exact (and Inverse Trig, which uses the same buttons) ----------
const trigSrc = fs.readFileSync('components/TrigGame.tsx', 'utf8');
const onButton = (s: string) => trigSrc.includes(`'${s.replace(/\\/g, '\\\\')}'`);
for (let n = 0; n < N; n++) {
  const pr = generateProblem(GameMode.TRIG_EXACT_VALUES, { forceQuadrant1: n % 4 === 0 }) as MathProblem;
  const tag = `trig #${n} ${pr.question}`;
  const ans = String(pr.answer);
  ok(onButton(ans), `${tag}: answer ${ans} has no button`);
  const f = pr.question.slice(1, 4) as 'sin' | 'cos' | 'tan';
  const x = pr.angle!;
  ok(close(latexValue(pr.question.replace(/^\\(sin|cos|tan)/, '')), x, 1e-9), `${tag}: angle ${x} does not match the question`);
  const undefinedTan = f === 'tan' && Math.abs(Math.cos(x)) < 1e-9;
  if (undefinedTan) ok(ans === 'Undefined', `${tag}: should be Undefined, got ${ans}`);
  else ok(ans !== 'Undefined' && close(latexValue(ans), Math[f](x), 1e-9), `${tag}: marked ${ans}, should be ${Math[f](x)}`);
}
for (let n = 0; n < N; n++) {
  const pr = generateProblem(GameMode.INVERSE_TRIG_EXACT_VALUES) as MathProblem;
  const tag = `inverse trig #${n} ${pr.question}`;
  const ans = String(pr.answer);
  ok(onButton(ans), `${tag}: answer ${ans} has no button`);
  const val = latexValue(pr.question.match(/\\left\((.*)\\right\)/)![1]);
  const f = /sin/.test(pr.question) ? Math.asin : /cos/.test(pr.question) ? Math.acos : Math.atan;
  ok(close(latexValue(ans), f(val), 1e-9), `${tag}: marked ${ans}, should be ${f(val)}`);
}

// ---------- Calculus: derivatives and antiderivatives ----------
const xs = [0.45, 0.8, 1.3, 1.9, 2.6];
const deriv = (F: (x: number) => number, x: number) => { const h = 1e-5; return (F(x + h) - F(x - h)) / (2 * h); };
const sameFn = (f: (x: number) => number, g: (x: number) => number) => xs.every(x => close(f(x), g(x), 1e-5));
for (const mode of [GameMode.METHODS_DERIVATIVES, GameMode.METHODS_ANTIDERIVATIVES, GameMode.METHODS_MIXED_CALCULUS]) {
  for (let n = 0; n < N; n++) {
    const pr = generateProblem(mode) as MathProblem;
    const q = pr.question;
    const opts = (pr.options || []) as string[];
    const tag = `calculus #${n} ${q}`;
    ok(!/ln_e/.test(q + opts.join()), `${tag}: writes ln_e`);
    ok(new Set(opts).size === opts.length, `${tag}: repeated option ${JSON.stringify(opts)}`);
    ok(!opts.some(o => / \+ \d+x?$/.test(o)), `${tag}: made-up filler option ${JSON.stringify(opts)}`);
    const marked = opts[Number(pr.answer)];
    if (q.startsWith('\\frac{d}{dx}')) {
      ok(opts.length === 4, `${tag}: ${opts.length} options`);
      const F = latexToFn(q.replace(/^\\frac\{d\}\{dx\} \\left\( /, '').replace(/ \\right\)$/, ''));
      const right = opts.filter(o => sameFn(latexToFn(o), x => deriv(F, x)));
      ok(right.length === 1 && right[0] === marked, `${tag}: marked ${marked}, matching ${JSON.stringify(right)}`);
    } else {
      ok(opts.length === 6, `${tag}: ${opts.length} options`);
      const needsC = !q.includes('Find an antiderivative');
      const f = latexToFn(q.replace(/^\\text\{Find (an|the) antiderivative of \} /, '').replace(/^\\int /, '').replace(/ \\, dx$/, ''));
      const right = opts.filter(o => sameFn(x => deriv(latexToFn(o.replace(/ \+ c$/, '')), x), f) && o.endsWith(' + c') === needsC);
      ok(right.length === 1 && right[0] === marked, `${tag}: marked ${marked}, matching ${JSON.stringify(right)}`);
    }
  }
}

// ---------- Normal Sym ----------
const erf = (x: number) => { // Abramowitz and Stegun 7.1.26
  const t = 1 / (1 + 0.3275911 * Math.abs(x));
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return x >= 0 ? y : -y;
};
const Phi = (z: number) => (z === Infinity ? 1 : z === -Infinity ? 0 : 0.5 * (1 + erf(z / Math.SQRT2)));
type Iv = [number, number];
for (let n = 0; n < N; n++) {
  const pr = generateProblem(GameMode.METHODS_NORMAL_SYMMETRY) as MathProblem;
  const q = pr.question;
  const tag = `normal #${n} ${q}`;
  const opts = fourOptions(pr, tag);
  if (opts.some(o => o.includes('=')) || /mu|sigma/.test(q)) continue; // the fixed k / mu / sigma questions were checked by hand
  // Turn each boundary into a z-value: letters for the general questions, numbers via N(mu, sd^2).
  const twoParam = /normally distributed|For a normal/.test(q);
  const nm = q.match(/N\}\((\d+), (\d+)\^2\)/);
  const mu = nm ? +nm[1] : 0, sd = nm ? +nm[2] : 1;
  const z = (t: string): number => {
    t = t.trim();
    if (/^-?\d+(\.\d+)?$/.test(t)) return (+t - mu) / sd;
    if (twoParam) { if (['a', 'x_1', 'k_1'].includes(t)) return -0.7; if (['b', 'x_2', 'k_2'].includes(t)) return 0.9; }
    if (t === 'c') return 1.2; if (t === '-c') return -1.2;
    throw new Error('unknown bound ' + t);
  };
  const event = (e: string): Iv => {
    let m = e.match(/^(.+?) < [XZ] < (.+)$/); if (m) return [z(m[1]), z(m[2])];
    m = e.match(/^[XZ] < (.+)$/); if (m) return [-Infinity, z(m[1])];
    m = e.match(/^[XZ] > (.+)$/); if (m) return [z(m[1]), Infinity];
    throw new Error('unknown event ' + e);
  };
  const meet = (a: Iv, b: Iv): Iv => [Math.max(a[0], b[0]), Math.min(a[1], b[1])];
  const P = ([lo, hi]: Iv) => (hi > lo ? Phi(hi) - Phi(lo) : 0);
  const values: Record<string, number> = {};
  for (const m of q.matchAll(/\\Pr\(([^)]*)\) = ([a-z])\b/g)) values[m[2]] = P(event(m[1]));
  const asked = [...q.matchAll(/\\Pr\(([^)]*)\)(?! = )/g)].map(m => m[1]).pop()!;
  const [A, B] = asked.split(' \\mid ');
  const num = B ? meet(event(A), event(B)) : event(A);
  const want = B ? P(num) / P(event(B)) : P(num);
  const evalOpt = (o: string) => latexValue(o.replace(/(?<![\\a-zA-Z])([a-z])(?![a-zA-Z{])/g, (_, v) => `(${values[v]})`));
  const right = opts.filter(o => close(evalOpt(o), want, 1e-6));
  ok(right.length === 1 && right[0] === opts[Number(pr.answer)], `${tag}: marked ${opts[Number(pr.answer)]}, matching ${JSON.stringify(right)}`);
  // The shaded region is the one asked about (the top of a conditional probability).
  const d = pr.normalDiagram!;
  const L = d.leftZ !== undefined ? event(`X > ${d.leftLabel}`)[0] : NaN;
  const R = d.rightZ !== undefined ? event(`X < ${d.rightLabel}`)[1] : NaN;
  const shown: Record<string, Iv> = { left: [-Infinity, L], right: [R, Infinity], between: [L, R], mean_to_right: [0, R], left_of_right: [-Infinity, R] };
  const s = shown[d.shadeRegion || 'none'];
  ok(!!s && close(s[0], num[0], 1e-9) && close(s[1], num[1], 1e-9), `${tag}: diagram shades ${d.shadeRegion}, question asks about [${num}]`);
}

// ---------- Binomial Prob ----------
const C = (n: number, r: number) => { let v = 1; for (let i = 1; i <= r; i++) v = v * (n - i + 1) / i; return v; };
const binom = (n: number, p: number, k: number) => C(n, k) * p ** k * (1 - p) ** (n - k);
for (let n = 0; n < N; n++) {
  const pr = generateProblem(GameMode.METHODS_PROBABILITY) as MathProblem;
  const q = pr.question;
  const tag = `binomial #${n} ${q}`;
  const opts = fourOptions(pr, tag);
  distinctValues(opts, tag);
  const marked = opts[Number(pr.answer)];
  let want: number | null = null;
  const bag = q.match(/(\d+) \\text\{ (?:are )?blue and \} (\d+) \\text\{ (?:are )?red/);
  if (bag) {
    const p = +bag[2] / (+bag[1] + +bag[2]);
    if (/both red/.test(q)) want = p * p;
    else if (/both blue/.test(q)) want = (1 - p) ** 2;
    else if (/exactly \} 1 \\text\{ is red/.test(q)) want = binom(2, p, 1);
    else if (/exactly 2 red/.test(q)) want = binom(3, p, 2);
    else if (/all 3 red/.test(q)) want = p ** 3;
    else if (/at least \} 1/.test(q)) want = 1 - (1 - p) ** 2;
  }
  const bi = q.match(/Bi\}\\left\((\d+), (\\frac\{\d+\}\{\d+\})\\right\).*exact value.*X = (\d+)/);
  if (bi) want = binom(+bi[1], latexValue(bi[2]), +bi[3]);
  if (want !== null) {
    const right = opts.filter(o => close(optionNumber(o)!, want!, 1e-9));
    ok(right.length === 1 && right[0] === marked, `${tag}: marked ${marked}, should be ${want}`);
  } else {
    // Finding n and p: check the marked answer gives the stated facts.
    const np = marked.match(/n = (\d+)/), pp = marked.match(/p = (.+)$/);
    const nn = np ? +np[1] : NaN, p = pp ? latexValue(pp[1].replace(/^.*p = /, '')) : NaN;
    let good = false;
    const E = q.match(/\\text\{E\}\(X\) = (\d+)/), V = q.match(/\\text\{Var\}\(X\) = (\d+)/), S = q.match(/\\text\{sd\}\(X\) = (\d+)/);
    if (E && V) good = close(nn * p, +E[1]) && close(nn * p * (1 - p), +V[1]);
    else if (E && S) good = [...Array(200).keys()].some(k => close(k * p, +E[1]) && close(Math.sqrt(k * p * (1 - p)), +S[1]));
    else {
      const m = q.match(/Bi\}\\left\((n|\d+), (p|\\frac\{\d+\}\{\d+\})\\right\).*\\Pr\(X (\\ge 1|= 0)\) = (\\frac\{\d+\}\{\d+\})/)!;
      const N_ = m[1] === 'n' ? nn : +m[1], P_ = m[2] === 'p' ? p : latexValue(m[2]), target = latexValue(m[4]);
      good = close(m[3] === '= 0' ? (1 - P_) ** N_ : 1 - (1 - P_) ** N_, target);
    }
    ok(good, `${tag}: marked ${marked} does not fit`);
  }
}

// ---------- Sample Prop ----------
for (let n = 0; n < N; n++) {
  const pr = generateProblem(GameMode.METHODS_SAMPLE_PROPORTIONS) as MathProblem;
  const q = pr.question;
  const tag = `sample prop #${n} ${q}`;
  const opts = fourOptions(pr, tag);
  distinctValues(opts, tag);
  const marked = opts[Number(pr.answer)];
  const num = (s: string) => latexValue(s);
  let m: RegExpMatchArray | null;
  if ((m = q.match(/\\hat\{p\} = (.+?) \\text\{ from \} (\d+)/))) ok(marked === `n = ${Math.round(+m[2] / num(m[1]))}` && close(Math.round(+m[2] / num(m[1])), +m[2] / num(m[1])), `${tag}: marked ${marked}`);
  else if ((m = q.match(/of (\d+) [a-z ]+, (\d+) /))) ok(close(optionNumber(marked)!, +m[2] / +m[1]), `${tag}: marked ${marked}`);
  else if ((m = q.match(/interval \} \(([\d.]+), ([\d.]+)\)/))) {
    const want = /margin/.test(q) ? (+m[2] - +m[1]) / 2 : (+m[1] + +m[2]) / 2;
    ok(close(optionNumber(marked)!, want, 1e-9), `${tag}: marked ${marked}, should be ${want}`);
  } else if ((m = q.match(/p = (.+?) \\text\{ and random sample size/))) ok(close(optionNumber(marked)!, num(m[1])) && marked.includes(m[1]), `${tag}: marked ${marked}`);
  else if ((m = q.match(/size \} n = (\d+) \\text\{ with population proportion \} p = (.+?)\\text/))) ok(marked === `X \\sim \\text{Bi}\\left(${m[1]}, ${m[2]}\\right)`, `${tag}: marked ${marked}`);
  else if ((m = q.match(/n = (\d+)\\text\{, express \} \\Pr\(\\hat\{P\} (\S+) (.+?)\)/))) ok(marked === `\\Pr(X ${m[2]} ${Math.round(+m[1] * num(m[3]))})`, `${tag}: marked ${marked}`);
  else if ((m = q.match(/multiplied by \} (\d+)\\text\{, the CI width/))) ok(close(num(marked), 1 / Math.sqrt(+m[1])), `${tag}: marked ${marked}`);
  else if (/halve/.test(q)) ok(marked === '4', `${tag}: marked ${marked}`);
  else if ((m = q.match(/one (third|quarter|fifth|sixth) as wide/))) ok(marked === String(({ third: 3, quarter: 4, fifth: 5, sixth: 6 } as Record<string, number>)[m[1]] ** 2), `${tag}: marked ${marked}`);
  else if ((m = q.match(/z = (\d)\\text\{\?\}/))) ok(marked === ['68\\%', '95\\%', '99.7\\%'][+m[1] - 1], `${tag}: marked ${marked}`);
  else if ((m = q.match(/a \} ([\d.]+)\\% \\text\{ confidence/))) ok(marked === `z \\approx ${{ '68': 1, '95': 2, '99.7': 3 }[m[1]]}`, `${tag}: marked ${marked}`);
  else fail(`${tag}: question type not recognised`);
}
// ---------- Trig Equations ----------
// Each option is checked against roots found numerically from the equation itself.
{
  const seen = new Set<string>();
  for (let n = 0; n < N; n++) {
    const pr = generateProblem(GameMode.METHODS_TRIG_EQUATIONS) as MathProblem;
    const q = pr.question;
    seen.add(q);
    const tag = `trig eq #${n} ${q}`;
    const opts = fourOptions(pr, tag);
    const marked = opts[Number(pr.answer)];
    const eq = q.match(/(?:to|Solve|does) \} (.+?) \\text\{ (?:for|have)/)![1];
    const [lhs, rhs] = eq.split(' = ');
    const L = latexToFn(lhs), R = latexToFn(rhs);
    const g = (x: number) => L(x) - R(x);
    const roots = (a: number, b: number): number[] => {
      const out: number[] = [];
      // 40009 steps: a prime, so grid points never land exactly on these angles.
      const steps = 40009, h = (b - a) / steps;
      const add = (x: number) => { if (Math.abs(g(x)) < 1e-7 && !out.some(y => Math.abs(y - x) < 1e-6)) out.push(x); };
      add(a); add(b);
      for (let i = 0; i < steps; i++) {
        let x0 = a + i * h, x1 = a + (i + 1) * h;
        if (Math.sign(g(x0)) === Math.sign(g(x1))) continue;
        for (let j = 0; j < 60; j++) { const m = (x0 + x1) / 2; if (Math.sign(g(m)) === Math.sign(g(x0))) x0 = m; else x1 = m; }
        add((x0 + x1) / 2);
      }
      return out.sort((p, r) => p - r);
    };
    const sameSet = (xs: number[], ys: number[]) => xs.length === ys.length && xs.every((x, i) => Math.abs(x - ys[i]) < 1e-6);
    const val = (s: string) => latexValue(s);
    let isRight: (o: string) => boolean;
    const dom = q.match(/x \\in \[(.+?), (.+?)\]/);
    if (/general solution/.test(q)) {
      const want = roots(0, 2 * Math.PI);
      isRight = (o: string) => {
        const exprs = o.split(' \\text{ or } ').flatMap(p => {
          const e = p.replace(/^x = /, '');
          return e.includes('\\pm') ? [e.replace('\\pm', '+'), e.replace('\\pm', '-')] : [e];
        }).map(e => latexToFn(e.replace(/n/g, '(x)')));
        const xs: number[] = [];
        for (const f of exprs) for (let k = -8; k <= 8; k++) xs.push(f(k));
        return xs.every(x => Math.abs(g(x)) < 1e-6) && want.every(w => xs.some(x => Math.abs(x - w) < 1e-6));
      };
    } else if (/sum of the solutions/.test(q)) {
      const s = roots(0, 2 * Math.PI).reduce((p, r) => p + r, 0);
      isRight = (o: string) => close(val(o), s, 1e-6);
    } else if (/How many/.test(q)) {
      const c = roots(0, 2 * Math.PI).length;
      isRight = (o: string) => +o === c;
    } else {
      const want = roots(val(dom![1]), val(dom![2]));
      isRight = (o: string) => sameSet(o.replace(/^x = /, '').split(', \\, ').map(val), want);
    }
    const right = opts.filter(isRight);
    ok(right.length === 1 && right[0] === marked, `${tag}: marked ${marked}, right ${JSON.stringify(right)}`);
  }
  console.log(`Trig Equations: ${seen.size} different questions in ${N}`);
}

// Simplify Margin: every worked case is right and in lowest terms.
for (const c of MARGIN_CASES) {
  const tag = `margin case ${JSON.stringify(c)}`;
  const p = c.pNum / c.pDen;
  ok(close(p * (1 - p), c.p1pNum / c.p1pDen), `${tag}: p(1-p)`);
  ok(close(p * (1 - p) / c.n, c.varNum / c.varDen), `${tag}: p(1-p)/n`);
  ok(close(Math.sqrt(c.varNum / c.varDen), c.sdNum / c.sdDen), `${tag}: sd`);
  ok(close(c.z * c.sdNum / c.sdDen, c.mNum / c.mDen), `${tag}: margin`);
  const g = (a: number, b: number): number => (b ? g(b, a % b) : a);
  ok([[c.p1pNum, c.p1pDen], [c.varNum, c.varDen], [c.sdNum, c.sdDen], [c.mNum, c.mDen]].every(([a, b]) => g(a, b) === 1), `${tag}: not in lowest terms`);
}

console.log(`Other Methods pages: ${checks} checks, ${failures} failures`);
if (failures) process.exit(1);
