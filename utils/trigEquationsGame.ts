import { GameMode, MathProblem } from '../types';

/* Trig Equations: every question is built from a function (sin, cos, tan),
 * an exact value and a dilation or shift, and the solutions are worked out
 * exactly as rational multiples of pi. The wrong options come from named
 * slips: the wrong sign, the wrong reference angle, the wrong quadrants,
 * the wrong period, or forgetting to divide by k. */

type Fn = 'sin' | 'cos' | 'tan';
type Key = 'half' | 'r2' | 'r3' | 'one' | 'tr3' | 'inv';
/** A rational multiple of pi: [num, den] means num*pi/den. */
type Q = [number, number];

const gcd = (a: number, b: number): number => {
  a = Math.abs(a); b = Math.abs(b);
  while (b) { const t = b; b = a % b; a = t; }
  return a || 1;
};
const q = (n: number, d = 1): Q => {
  if (d < 0) { n = -n; d = -d; }
  const g = gcd(n, d);
  return [n / g, d / g];
};
const add = (a: Q, b: Q): Q => q(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);
const sub = (a: Q, b: Q): Q => add(a, [-b[0], b[1]]);
const times = (a: Q, k: number): Q => q(a[0] * k, a[1]);
const over = (a: Q, k: number): Q => q(a[0], a[1] * k);
const cmp = (a: Q, b: Q) => a[0] * b[1] - b[0] * a[1];
const PI: Q = [1, 1];
const ZERO: Q = [0, 1];

const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
const shuffle = <T,>(arr: T[]): T[] => {
  const res = [...arr];
  for (let i = res.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [res[i], res[j]] = [res[j], res[i]];
  }
  return res;
};

/** 5pi/6 -> \frac{5\pi}{6}; -pi/4 -> -\frac{\pi}{4}; 2pi -> 2\pi; 0 -> 0 */
const piLatex = ([n, d]: Q): string => {
  if (n === 0) return '0';
  const sign = n < 0 ? '-' : '';
  const a = Math.abs(n);
  const top = `${a === 1 ? '' : a}\\pi`;
  return d === 1 ? `${sign}${top}` : `${sign}\\frac{${top}}{${d}}`;
};
/** The period part of a general solution: 2/3 -> \frac{2n\pi}{3}; 1 -> n\pi */
const nPiLatex = ([n, d]: Q): string => {
  const top = `${n === 1 ? '' : n}n\\pi`;
  return d === 1 ? top : `\\frac{${top}}{${d}}`;
};

// Reference angles (first quadrant) for each exact value.
const REF: Record<Fn, Partial<Record<Key, Q>>> = {
  sin: { half: [1, 6], r2: [1, 4], r3: [1, 3] },
  cos: { half: [1, 3], r2: [1, 4], r3: [1, 6] },
  tan: { inv: [1, 6], one: [1, 4], tr3: [1, 3] },
};
const VALUE_LATEX: Record<Key, string> = {
  half: '\\frac{1}{2}', r2: '\\frac{\\sqrt{2}}{2}', r3: '\\frac{\\sqrt{3}}{2}',
  one: '1', tr3: '\\sqrt{3}', inv: '\\frac{1}{\\sqrt{3}}',
};
// "a f(kx) + b = 0" forms that rearrange to f(kx) = value.
const REARRANGED: Record<Key, [string, string]> = {
  half: ['2', '1'], r2: ['\\sqrt{2}', '1'], r3: ['2', '\\sqrt{3}'],
  one: ['', '1'], tr3: ['', '\\sqrt{3}'], inv: ['\\sqrt{3}', '1'],
};
/** A reference angle a student might use instead (pi/6 and pi/3 mixed up). */
const SWAPPED_REF = (r: Q): Q => (r[1] === 6 ? [1, 3] : r[1] === 3 ? [1, 6] : [1, 6]);

interface Eq { fn: Fn; key: Key; sign: 1 | -1; k: number; shift: Q; }

const argLatex = (e: Eq) => {
  const kx = e.k === 1 ? 'x' : `${e.k}x`;
  if (e.shift[0] === 0) return `(${kx})`;
  const s = e.shift[0] > 0 ? `+ ${piLatex(e.shift)}` : `- ${piLatex([-e.shift[0], e.shift[1]])}`;
  return `\\left(${kx} ${s}\\right)`;
};
const eqLatex = (e: Eq, rearranged: boolean) => {
  const f = `\\${e.fn}${argLatex(e)}`;
  if (!rearranged) return `${f} = ${e.sign < 0 ? '-' : ''}${VALUE_LATEX[e.key]}`;
  const [a, b] = REARRANGED[e.key];
  return `${a}${f} ${e.sign > 0 ? '-' : '+'} ${b} = 0`;
};

/** Where f(theta) = value in one period: [0, 2pi) for sin and cos, [0, pi) for tan. */
const baseAngles = (fn: Fn, sign: number, r: Q, pattern: Fn = fn): Q[] => {
  if (pattern === 'tan') return [sign > 0 ? r : sub(PI, r)];
  if (pattern === 'sin') return sign > 0 ? [r, sub(PI, r)] : [add(PI, r), sub(times(PI, 2), r)];
  return sign > 0 ? [r, sub(times(PI, 2), r)] : [sub(PI, r), add(PI, r)];
};
const period = (fn: Fn): Q => (fn === 'tan' ? PI : [2, 1]);

/** Every x in [lo, hi] with k x + shift = base angle + whole periods. */
const solveIn = (fn: Fn, angles: Q[], k: number, shift: Q, lo: Q, hi: Q): Q[] => {
  const out: Q[] = [];
  for (const a of angles) for (let m = -12; m <= 12; m++) {
    const x = over(sub(add(a, times(period(fn), m)), shift), k);
    if (cmp(x, lo) >= 0 && cmp(x, hi) <= 0 && !out.some(y => cmp(y, x) === 0)) out.push(x);
  }
  return out.sort(cmp);
};
const listLatex = (xs: Q[]) => `x = ${xs.map(piLatex).join(', \\, ')}`;

const randomEq = (ks: number[]): Eq => {
  const fn = pick<Fn>(['sin', 'cos', 'tan']);
  const key = pick(Object.keys(REF[fn]) as Key[]);
  return { fn, key, sign: Math.random() < 0.5 ? 1 : -1, k: pick(ks), shift: ZERO };
};

/** An option and what it means: two options with the same meaning are never both shown. */
interface Opt { s: string; key: string; }
const plain = (s: string): Opt => ({ s, key: s });
/** Correct option first, then up to three different wrong ones (fillers used last). */
const fourOptions = (correct: Opt, wrong: Opt[], fillers: Opt[] = []) => {
  const chosen = [correct];
  for (const w of [...shuffle(wrong), ...fillers]) {
    if (chosen.length < 4 && w.s && !chosen.some(c => c.key === w.key)) chosen.push(w);
  }
  return chosen.map(c => c.s);
};
/** The solutions x = offset + m P, as their remainders after dividing by 4pi. */
const solutionKey = (P: Q, offsets: Q[]): string => {
  const reps = (4 * P[1]) / P[0]; // 4pi / P, a whole number for every period used here
  const out: Q[] = [];
  for (const o of offsets) for (let m = 0; m < reps; m++) {
    let x = add(o, times(P, m));
    x = q(((x[0] % (4 * x[1])) + 4 * x[1]) % (4 * x[1]), x[1]);
    if (!out.some(y => cmp(y, x) === 0)) out.push(x);
  }
  return out.sort(cmp).map(x => x.join('/')).join(',');
};
const asProblem = (question: string, chosen: string[]): MathProblem => {
  const options = shuffle(chosen);
  return { question, answer: options.indexOf(chosen[0]).toString(), options, type: 'algebra', mode: GameMode.METHODS_TRIG_EQUATIONS };
};

// 1. General solutions
function generateGeneralSolutionProblem(): MathProblem {
  const e = randomEq([1, 1, 2, 3, 4]);
  const r = REF[e.fn][e.key]!;
  const fullP = period(e.fn);

  const general = (pattern: Fn, sign: number, ref: Q, P: Q, angleDiv: number, pm = false): Opt => {
    const angles = baseAngles(e.fn, sign, ref, pattern).map(a => over(a, angleDiv));
    const term = (a: Q) => (a[0] === 0 ? '' : a[0] > 0 ? ` + ${piLatex(a)}` : ` - ${piLatex([-a[0], a[1]])}`);
    if (pattern === 'cos' || pm) {
      // x = P \pm alpha, with alpha the principal value
      const alpha = pattern === 'tan' ? angles[0] : sign > 0 ? over(ref, angleDiv) : over(sub(PI, ref), angleDiv);
      const a = alpha[0] < 0 ? q(-alpha[0], alpha[1]) : alpha;
      return { s: `x = ${nPiLatex(P)} \\pm ${piLatex(a)}`, key: solutionKey(P, [a, q(-a[0], a[1])]) };
    }
    if (pattern === 'tan') {
      const alpha = over(sign > 0 ? ref : [-ref[0], ref[1]], angleDiv);
      return { s: `x = ${nPiLatex(P)}${term(alpha)}`, key: solutionKey(P, [alpha]) };
    }
    return { s: angles.map(a => `x = ${nPiLatex(P)}${term(a)}`).join(' \\text{ or } '), key: solutionKey(P, angles) };
  };

  const P = over(fullP, e.k);
  const correct = general(e.fn, e.sign, r, P, e.k);
  const wrong = [
    general(e.fn, -e.sign, r, P, e.k),                                  // sign slip
    general(e.fn, e.sign, SWAPPED_REF(r), P, e.k),                      // wrong reference angle
    general(e.fn, e.sign, r, e.fn === 'tan' ? times(P, 2) : over(P, 2), e.k), // wrong period
    e.fn === 'sin' ? general('sin', e.sign, r, P, e.k, true) : plain(''), // sin written like cos
    e.fn === 'tan' ? general('tan', e.sign, r, P, e.k, true) : plain(''), // tan written with \pm
    e.k > 1 ? general(e.fn, e.sign, r, fullP, e.k) : plain(''),           // period not divided by k
    e.k > 1 ? general(e.fn, e.sign, r, P, 1) : plain(''),                 // angle not divided by k
  ];
  const fillers = [general(e.fn, -e.sign, SWAPPED_REF(r), P, e.k), general(e.fn, e.sign, r, times(P, 2), e.k)];
  return asProblem(
    `\\text{Find the general solution to } ${eqLatex(e, Math.random() < 0.5)} \\text{ for } n \\in \\mathbb{Z}\\text{:}`,
    fourOptions(correct, wrong, fillers),
  );
}

// 2. Solutions over a restricted domain
function generateDomainTrigEquationProblem(): MathProblem {
  const e = randomEq([1, 1, 2]);
  const domains: [Q, Q][] = e.k === 1 ? [[ZERO, [2, 1]], [[-1, 1], PI]] : [[ZERO, PI], [[-1, 2], [1, 2]]];
  let [lo, hi] = pick(domains);
  // Some k = 1 questions get a shift instead: f(x + pi/6) = ...
  if (e.k === 1 && Math.random() < 0.4) {
    e.shift = times(pick<Q>([[1, 6], [1, 4], [1, 3], [1, 2]]), Math.random() < 0.5 ? 1 : -1);
    [lo, hi] = [ZERO, [2, 1]];
  }
  const r = REF[e.fn][e.key]!;
  const sols = (pattern: Fn, sign: number, ref: Q, k = e.k, shift = e.shift) =>
    solveIn(e.fn, baseAngles(e.fn, sign, ref, pattern), k, shift, lo, hi);

  const right = sols(e.fn, e.sign, r);
  const wrongLists = [
    sols(e.fn, -e.sign, r),                                   // sign slip
    sols(e.fn, e.sign, SWAPPED_REF(r)),                       // wrong reference angle
    sols(e.fn === 'sin' ? 'cos' : 'sin', e.sign, r),          // wrong quadrants
    e.k > 1 ? solveIn(e.fn, baseAngles(e.fn, e.sign, r), 1, ZERO, lo, times(hi, e.k)) : [], // forgot to divide by k
    e.shift[0] ? sols(e.fn, e.sign, r, 1, ZERO) : [],         // ignored the shift
    e.shift[0] ? sols(e.fn, e.sign, r, 1, times(e.shift, -1)) : [], // shifted the wrong way
  ];
  const fillers = [
    right.length > 1 ? right.slice(0, -1) : [],               // missed a solution
    right.length > 1 ? right.slice(1) : [],
    [...right, add(right[right.length - 1], over(period(e.fn), e.k))], // one too many
  ];
  const fmt = (xs: Q[]) => (xs.length ? listLatex(xs) : '');
  return asProblem(
    `\\text{Solve } ${eqLatex(e, Math.random() < 0.5)} \\text{ for } x \\in [${piLatex(lo)}, ${piLatex(hi)}]\\text{:}`,
    fourOptions(plain(fmt(right)), wrongLists.map(l => plain(fmt(l))), fillers.map(l => plain(fmt(l)))),
  );
}

// 3. Sum of the solutions over [0, 2pi]
function generateSumProblem(): MathProblem {
  const e = randomEq([2, 3]);
  const r = REF[e.fn][e.key]!;
  const total = (xs: Q[]) => xs.reduce(add, ZERO);
  const sumOf = (pattern: Fn, sign: number, ref: Q, k = e.k) =>
    total(solveIn(e.fn, baseAngles(e.fn, sign, ref, pattern), k, ZERO, ZERO, [2, 1]));
  const right = sumOf(e.fn, e.sign, r);
  const wrong = [sumOf(e.fn, -e.sign, r), sumOf(e.fn, e.sign, SWAPPED_REF(r)), sumOf(e.fn, e.sign, r, 1)];
  const fillers = [times(right, 2), over(right, 2), add(right, PI), sub(right, PI)];
  const ok = (x: Q) => (x[0] > 0 ? piLatex(x) : '');
  return asProblem(
    `\\text{Find the sum of the solutions to } ${eqLatex(e, false)} \\text{ for } x \\in [0, 2\\pi]\\text{:}`,
    fourOptions(plain(piLatex(right)), wrong.map(x => plain(ok(x))), fillers.map(x => plain(ok(x)))),
  );
}

// 4. How many solutions over [0, 2pi]
function generateCountProblem(): MathProblem {
  const e = randomEq([2, 3, 4]);
  const r = REF[e.fn][e.key]!;
  const n = solveIn(e.fn, baseAngles(e.fn, e.sign, r), e.k, ZERO, ZERO, [2, 1]).length;
  const wrong = [e.k, 4 * e.k, n + 1, n - 1, n + 2].filter(v => v > 0 && v !== n).map(String);
  return asProblem(
    `\\text{How many solutions does } ${eqLatex(e, false)} \\text{ have for } x \\in [0, 2\\pi]\\text{?}`,
    fourOptions(plain(String(n)), wrong.map(plain)),
  );
}

export function generateTrigEquationsProblem(): MathProblem {
  const roll = Math.random();
  if (roll < 0.4) return generateGeneralSolutionProblem();
  if (roll < 0.75) return generateDomainTrigEquationProblem();
  if (roll < 0.87) return generateSumProblem();
  return generateCountProblem();
}
