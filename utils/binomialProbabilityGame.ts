import { GameMode, MathProblem } from '../types';
import { fractionOptions } from './fractionOptions';

function gcd(a: number, b: number): number {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) {
    const t = b;
    b = a % b;
    a = t;
  }
  return a;
}

function formatFrac(num: number, den: number): string {
  const g = gcd(num, den);
  const sNum = num / g;
  const sDen = den / g;
  if (sDen === 1) return sNum.toString();
  return `\\frac{${sNum}}{${sDen}}`;
}

function shuffle<T>(arr: T[]): T[] {
  const res = [...arr];
  for (let i = res.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [res[i], res[j]] = [res[j], res[i]];
  }
  return res;
}

const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
// Probabilities with small denominators, so every power stays easy to work out.
const PS: [number, number][] = [[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [4, 5]];

// 1. Marbles / Balls in a Bag (With Replacement - Exact Binomial Probabilities)
function generateMarblesWithReplacementProblem(): MathProblem {
  const total = pick([5, 6, 8, 9, 10, 12]);
  const red = 1 + Math.floor(Math.random() * (total - 1));
  const cfg = { blue: total - red, red };
  const g = gcd(cfg.red, total);
  const pNum = cfg.red / g; // red prob num
  const pDen = total / g;   // simplified den
  const qNum = pDen - pNum; // blue prob num
  const den2 = pDen * pDen, den3 = pDen * pDen * pDen;
  const noRepDen = total * (total - 1);

  const subType = Math.random();
  let question: string;
  let correct: [number, number];
  let slips: [number, number][];

  if (subType < 0.35) {
    // Drawing 2 marbles with replacement: BOTH are red (or BOTH are blue)
    const askRed = Math.random() < 0.7;
    const targetColor = askRed ? 'red' : 'blue';
    const tNum = askRed ? pNum : qNum;
    const oNum = askRed ? qNum : pNum;
    const tCount = askRed ? cfg.red : cfg.blue;
    correct = [tNum * tNum, den2];
    // Slips: without replacement, 2pq, the other colour twice, one draw only, 2p
    slips = [[tCount * (tCount - 1), noRepDen], [2 * tNum * oNum, den2], [oNum * oNum, den2], [tNum, pDen], [2 * tNum, den2]];
    question = `\\text{There are } ${total} \\text{ marbles in a bag: } ${cfg.blue} \\text{ are blue and } ${cfg.red} \\text{ are red. What is the probability of drawing } 2 \\text{ marbles, with replacement, that are both ${targetColor}?}`;
  } else if (subType < 0.65) {
    // Drawing 2 marbles with replacement: EXACTLY ONE red and ONE blue
    correct = [2 * pNum * qNum, den2];
    // Slips: forgot the factor of 2, both red, both blue, without replacement
    slips = [[pNum * qNum, den2], [pNum * pNum, den2], [qNum * qNum, den2], [2 * cfg.red * cfg.blue, noRepDen]];
    question = `\\text{A bag contains } ${total} \\text{ marbles: } ${cfg.blue} \\text{ are blue and } ${cfg.red} \\text{ are red. If } 2 \\text{ marbles are drawn with replacement, find the probability that exactly } 1 \\text{ is red:}`;
  } else if (subType < 0.85) {
    // Drawing 3 marbles with replacement: ALL 3 red, or EXACTLY 2 red
    const askExactly2 = Math.random() < 0.65;
    correct = askExactly2 ? [3 * pNum * pNum * qNum, den3] : [pNum * pNum * pNum, den3];
    // Slips: forgot C(3,2) = 3, exactly 1 red, all red, all blue, exactly 2 red
    slips = [[pNum * pNum * qNum, den3], [3 * pNum * qNum * qNum, den3], [pNum * pNum * pNum, den3], [qNum * qNum * qNum, den3], [3 * pNum * pNum * qNum, den3]];
    question = `\\text{A bag contains } ${total} \\text{ marbles: } ${cfg.blue} \\text{ blue and } ${cfg.red} \\text{ red. Find the probability of drawing } 3 \\text{ marbles with replacement and getting ${askExactly2 ? 'exactly 2 red marbles' : 'all 3 red marbles'}:}`;
  } else {
    // Drawing 2 marbles with replacement: AT LEAST 1 red
    correct = [den2 - qNum * qNum, den2];
    // Slips: exactly one, both red, none red, 1 - Pr(both red)
    slips = [[2 * pNum * qNum, den2], [pNum * pNum, den2], [qNum * qNum, den2], [den2 - pNum * pNum, den2]];
    question = `\\text{A bag contains } ${total} \\text{ marbles: } ${cfg.blue} \\text{ blue and } ${cfg.red} \\text{ red. Two marbles are drawn with replacement. Find the probability that at least } 1 \\text{ is red:}`;
  }

  const { options, answer } = fractionOptions(correct, slips);
  return { question, answer, options, type: 'algebra', mode: GameMode.METHODS_PROBABILITY };
}

// 2. Explicit Binomial Distribution Exact Probabilities Pr(X = k) or Pr(X >= 1)
function generateBinomialExactValueProblem(): MathProblem {
  const nCr = (n: number, r: number): number => {
    if (r < 0 || r > n) return 0;
    if (r === 0 || r === n) return 1;
    let res = 1;
    for (let i = 1; i <= r; i++) {
      res = (res * (n - i + 1)) / i;
    }
    return Math.round(res);
  };

  // n trials and p chosen so p^n has a denominator of at most 1024.
  const cases: { n: number; k: number; pNum: number; pDen: number }[] = [];
  for (const [pNum, pDen] of PS) for (let n = 2; n <= 5; n++) {
    if (Math.pow(pDen, n) > 1024) continue;
    for (let k = 1; k < n; k++) cases.push({ n, k, pNum, pDen });
  }
  const c = cases[Math.floor(Math.random() * cases.length)];
  const qNum = c.pDen - c.pNum;
  const comb = nCr(c.n, c.k);
  const pk = (k: number) => Math.pow(c.pNum, k) * Math.pow(qNum, c.n - k);
  const den = Math.pow(c.pDen, c.n);

  // Slips: forgetting nCr, swapping p and 1 - p, the next value of k, Pr(X >= k)
  const altK = c.k > 1 ? c.k - 1 : c.k + 1;
  let atLeast = 0;
  for (let k = c.k; k <= c.n; k++) atLeast += nCr(c.n, k) * pk(k);
  const slips: [number, number][] = [
    [pk(c.k), den],
    [comb * Math.pow(qNum, c.k) * Math.pow(c.pNum, c.n - c.k), den],
    [nCr(c.n, altK) * pk(altK), den],
    [atLeast, den]
  ];
  const { options, answer } = fractionOptions([comb * pk(c.k), den], slips);

  const pLatex = formatFrac(c.pNum, c.pDen);

  return {
    question: `\\text{Let } X \\sim \\text{Bi}\\left(${c.n}, ${pLatex}\\right)\\text{. Find the exact value of } \\Pr(X = ${c.k})\\text{:}`,
    answer,
    options,
    type: 'algebra',
    mode: GameMode.METHODS_PROBABILITY
  };
}

// 3. Binomial Mean, Variance & Finding Parameters (n, p)
function generateBinomialParametersProblem(): MathProblem {
  const frac = ([a, b]: [number, number]) => formatFrac(a, b);
  const roll = Math.random();
  let problems: { question: string; correct: string; distractors: string[] }[];

  if (roll < 0.35) {
    // Mean and variance given: find n and p.
    const fits = (n: number, [a, b]: [number, number], E: number, V: number) =>
      Math.abs(n * a / b - E) < 1e-9 && Math.abs(n * a / b * (1 - a / b) - V) < 1e-9;
    let n = 0, p: [number, number] = [1, 2], E = 0, V = 0;
    do {
      p = pick(PS);
      n = p[1] * p[1] * (1 + Math.floor(Math.random() * 6));
      E = n * p[0] / p[1]; V = E * (p[1] - p[0]) / p[1];
    } while (!Number.isInteger(V) || n > 120 || E < 2);
    const opt = (nn: number, pp: [number, number]) => `n = ${nn}, \\, p = ${frac(pp)}`;
    // Each wrong option has a different p from the others and from the answer.
    const wrong: string[] = [];
    const usedP = [p[0] / p[1]];
    const tryAdd = (nn: number, pp: [number, number]) => {
      if (!Number.isInteger(nn) || nn <= 0 || pp[0] <= 0 || pp[0] >= pp[1] || fits(nn, pp, E, V)) return;
      if (usedP.some(u => Math.abs(u - pp[0] / pp[1]) < 1e-9)) return;
      const g = gcd(pp[0], pp[1]);
      usedP.push(pp[0] / pp[1]);
      wrong.push(opt(nn, [pp[0] / g, pp[1] / g]));
    };
    tryAdd(E * E / V, [V, E]);                             // used p = Var / E
    tryAdd(E * p[1] / (p[1] - p[0]), [p[1] - p[0], p[1]]); // swapped p and 1 - p
    tryAdd(n, [p[1] - p[0], p[1]]);
    tryAdd(2 * n, [p[0], 2 * p[1]]);                       // doubled n, halved p
    for (const pp of PS) tryAdd(Math.round(E * pp[1] / pp[0]), pp); // right mean, wrong variance
    problems = [{
      question: `\\text{Let } X \\sim \\text{Bi}(n, p) \\text{ have mean } \\text{E}(X) = ${E} \\text{ and variance } \\text{Var}(X) = ${V}\\text{. Find } n \\text{ and } p\\text{:}`,
      correct: opt(n, p), distractors: wrong.slice(0, 3),
    }];
  } else if (roll < 0.55) {
    // Mean and standard deviation given: find p.
    let n = 0, p: [number, number] = [1, 2], E = 0, S = 0;
    do {
      p = pick(PS);
      n = p[1] * p[1] * (1 + Math.floor(Math.random() * 12));
      E = n * p[0] / p[1]; S = Math.sqrt(E * (p[1] - p[0]) / p[1]);
    } while (!Number.isInteger(S) || n > 200 || E < 2);
    const fitsP = ([a, b]: [number, number]) => [...Array(400).keys()].some(k => Math.abs(k * a / b - E) < 1e-9 && Math.abs(Math.sqrt(k * a / b * (1 - a / b)) - S) < 1e-9);
    const wrong = [...new Set(PS.filter(pp => !fitsP(pp)).sort((x, y) => Math.abs(x[0] / x[1] - p[0] / p[1]) - Math.abs(y[0] / y[1] - p[0] / p[1])).map(pp => `p = ${frac(pp)}`))];
    problems = [{
      question: `\\text{Let } X \\sim \\text{Bi}(n, p) \\text{ have } \\text{E}(X) = ${E} \\text{ and standard deviation } \\text{sd}(X) = ${S}\\text{. Find } p\\text{:}`,
      correct: `p = ${frac(p)}`, distractors: wrong.slice(0, 3),
    }];
  } else if (roll < 0.78) {
    // Pr(X >= 1) given: find n.
    const p = pick<[number, number]>([[1, 2], [1, 3], [2, 3], [1, 4], [1, 5]]);
    const ns = [2, 3, 4, 5, 6].filter(n => Math.pow(p[1], n) <= 1024);
    const n = pick(ns);
    const den = Math.pow(p[1], n), top = den - Math.pow(p[1] - p[0], n);
    const wrong = [n + 1, n - 1, n + 2, 2 * n].filter(v => v > 0 && v !== n).map(v => `n = ${v}`);
    problems = [{
      question: `\\text{If } X \\sim \\text{Bi}\\left(n, ${frac(p)}\\right) \\text{ and } \\Pr(X \\ge 1) = ${formatFrac(top, den)}\\text{, find the value of } n\\text{:}`,
      correct: `n = ${n}`, distractors: [...new Set(wrong)].slice(0, 3),
    }];
  } else {
    // Pr(X = 0) or Pr(X >= 1) given for a known n: find p.
    const n = pick([2, 3, 4]);
    const p = pick(PS.filter(([, b]) => Math.pow(b, n) <= 1024));
    const den = Math.pow(p[1], n), q0 = Math.pow(p[1] - p[0], n);
    const atLeast = Math.random() < 0.5;
    const value = atLeast ? formatFrac(den - q0, den) : formatFrac(q0, den);
    const fitsP = ([a, b]: [number, number]) => {
      const v = Math.pow(1 - a / b, n);
      return Math.abs((atLeast ? 1 - v : v) - (atLeast ? (den - q0) / den : q0 / den)) < 1e-12;
    };
    const cands: [number, number][] = [[p[1] - p[0], p[1]], [p[0], p[1] * p[1]], ...PS];
    const wrong = [...new Set(cands.filter(c => c[0] < c[1] && !fitsP(c)).map(c => `p = ${frac(c)}`))].filter(s => s !== `p = ${frac(p)}`);
    problems = [{
      question: `\\text{If } X \\sim \\text{Bi}\\left(${n}, p\\right) \\text{ and } \\Pr(X ${atLeast ? '\\ge 1' : '= 0'}) = ${value}\\text{, find the value of } p\\text{:}`,
      correct: `p = ${frac(p)}`, distractors: wrong.slice(0, 3),
    }];
  }

  const p = problems[Math.floor(Math.random() * problems.length)];
  const options = shuffle([p.correct, ...p.distractors]);

  return {
    question: p.question,
    answer: options.indexOf(p.correct).toString(),
    options,
    type: 'algebra',
    mode: GameMode.METHODS_PROBABILITY
  };
}

export function generateBinomialProbabilityProblem(): MathProblem {
  const roll = Math.random();
  if (roll < 0.48) {
    return generateMarblesWithReplacementProblem();
  } else if (roll < 0.78) {
    return generateBinomialExactValueProblem();
  } else {
    return generateBinomialParametersProblem();
  }
}
