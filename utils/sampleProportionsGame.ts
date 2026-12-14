import { GameMode, MathProblem, StepItem, MarginDetails } from '../types';
import { fractionOptions } from './fractionOptions';

export interface MarginCase {
  z: number;
  pNum: number;
  pDen: number;
  pDec?: number;
  n: number;
  p1pNum: number;
  p1pDen: number;
  varNum: number;
  varDen: number;
  sdNum: number;
  sdDen: number;
  mNum: number;
  mDen: number;
  unreducedMNum?: number;
  unreducedMDen?: number;
}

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
  if (den === 1) return num.toString();
  return `\\frac{${num}}{${den}}`;
}

function shuffle<T>(arr: T[]): T[] {
  const res = [...arr];
  for (let i = res.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [res[i], res[j]] = [res[j], res[i]];
  }
  return res;
}

// Every case where p(1-p)/n cancels to a fraction whose top and bottom are both
// perfect squares, so the square root comes out exactly. Worked out once, here.
const isSquare = (x: number) => Number.isInteger(Math.sqrt(x));
export const MARGIN_CASES: MarginCase[] = (() => {
  const cases: MarginCase[] = [];
  for (const z of [2, 3]) for (const pDen of [2, 3, 4, 5, 10]) for (let pNum = 1; pNum < pDen; pNum++) {
    if (gcd(pNum, pDen) !== 1) continue;
    const g1 = gcd(pNum * (pDen - pNum), pDen * pDen);
    const p1pNum = pNum * (pDen - pNum) / g1, p1pDen = pDen * pDen / g1;
    for (let n = 10; n <= 400; n++) {
      const g2 = gcd(p1pNum, p1pDen * n);
      const varNum = p1pNum / g2, varDen = p1pDen * n / g2;
      if (!isSquare(varNum) || !isSquare(varDen) || varDen > 2500) continue;
      const sdNum = Math.sqrt(varNum), sdDen = Math.sqrt(varDen);
      const g3 = gcd(z * sdNum, sdDen);
      cases.push({
        z, pNum, pDen, n, p1pNum, p1pDen, varNum, varDen, sdNum, sdDen,
        mNum: z * sdNum / g3, mDen: sdDen / g3,
        ...(g3 > 1 ? { unreducedMNum: z * sdNum, unreducedMDen: sdDen } : {}),
      });
    }
  }
  return cases;
})();

const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
/** 0.35 -> "0.35"; 0.3 -> "0.3" */
const decimal = (num: number, den: number) => String(+(num / den).toFixed(4));
const terminates = (num: number, den: number) => (num * 10000) % den === 0;

// 1. Z-Score and Confidence Level (Mental Math)
function generateZScoreProblem(): MathProblem {
  const isReverse = Math.random() < 0.45;
  if (isReverse) {
    const items = [
      { z: 1, level: '68\\%', distractors: ['95\\%', '99.7\\%', '90\\%'] },
      { z: 2, level: '95\\%', distractors: ['68\\%', '99.7\\%', '90\\%'] },
      { z: 3, level: '99.7\\%', distractors: ['95\\%', '68\\%', '99\\%'] }
    ];
    const item = items[Math.floor(Math.random() * items.length)];
    const options = shuffle([item.level, ...item.distractors]);
    const answerIndex = options.indexOf(item.level).toString();

    return {
      question: `\\text{Which confidence level corresponds to an approximate } z = ${item.z}\\text{?}`,
      answer: answerIndex,
      options,
      type: 'algebra',
      mode: GameMode.METHODS_SAMPLE_PROPORTIONS
    };
  } else {
    const items = [
      { level: '68\\%', z: 'z \\approx 1', distractors: ['z \\approx 2', 'z \\approx 3', 'z \\approx 1.96'] },
      { level: '95\\%', z: 'z \\approx 2', distractors: ['z \\approx 1', 'z \\approx 3', 'z \\approx 1.64'] },
      { level: '99.7\\%', z: 'z \\approx 3', distractors: ['z \\approx 2', 'z \\approx 1', 'z \\approx 2.58'] }
    ];
    const item = items[Math.floor(Math.random() * items.length)];
    const options = shuffle([item.z, ...item.distractors]);
    const answerIndex = options.indexOf(item.z).toString();

    return {
      question: `\\text{What approximate } z\\text{-score is used for a } ${item.level} \\text{ confidence interval?}`,
      answer: answerIndex,
      options,
      type: 'algebra',
      mode: GameMode.METHODS_SAMPLE_PROPORTIONS
    };
  }
}

// 2. Given the sample proportion find the sample size (Quick Mental Math: n = x / p_hat)
function generateSampleSizeProblem(): MathProblem {
  const labels = ['defective sensors', 'cyclists', 'households with solar', 'students passing a test', 'heavy luggage items',
    'seedlings germinated', 'voters supporting the motion', 'apples with blemishes', 'subscribers', 'electric cars'];
  const ps: [number, number][] = [[1, 2], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [4, 5], [1, 10], [3, 10], [7, 10], [1, 3], [2, 3], [1, 8], [3, 8]];
  const [pNum, pDen] = pick(ps);
  const multipliers = [...Array(40).keys()].map(m => (m + 1) * pDen).filter(n => n >= 20 && n <= 200);
  const n = pick(multipliers);
  const c = { label: pick(labels), x: n * pNum / pDen, n };
  const useFrac = !terminates(pNum, pDen) || pDen === 8 || Math.random() < 0.5;
  const pDisplay = useFrac ? formatFrac(pNum, pDen) : decimal(pNum, pDen);

  const correctOpt = `n = ${c.n}`;
  const distCandidates = [
    c.n * 2,
    Math.round(c.n / 2),
    c.x * 10,
    c.n + c.x,
    Math.max(20, c.n - c.x)
  ].filter(v => v !== c.n);

  const distractors = Array.from(new Set(distCandidates)).slice(0, 3).map(d => `n = ${d}`);
  const opts = shuffle([correctOpt, ...distractors]);

  return {
    question: `\\text{In a survey, } \\hat{p} = ${pDisplay} \\text{ from } ${c.x} \\text{ observed ${c.label}. Find } n\\text{: }`,
    answer: opts.indexOf(correctOpt).toString(),
    options: opts,
    type: 'algebra',
    mode: GameMode.METHODS_SAMPLE_PROPORTIONS
  };
}

// 3. Given the sample size find the sample proportion (Natural wording, clean fractions)
function generateSampleProportionProblem(): MathProblem {
  const contexts = [
    ['class', 'students', 'passed the test'], ['sample', 'passengers', 'carried heavy bags'], ['sample', 'trees', 'are newly planted'],
    ['batch', 'sensors', 'were defective'], ['sample', 'commuters', 'are cyclists'], ['survey', 'residents', 'support the park'],
    ['sample', 'products', 'are defective'], ['sample', 'households', 'have solar panels'], ['sample', 'flowers', 'bloomed early'],
    ['sample', 'devices', 'require an update'], ['sample', 'candidates', 'passed the interview'],
  ];
  const sizes = [20, 24, 25, 30, 40, 48, 50, 60, 75, 80, 100, 120, 150, 200];
  const n = pick(sizes);
  // A sample proportion with a small denominator once simplified.
  const xs = [...Array(n - 1).keys()].map(x => x + 1).filter(x => n / gcd(x, n) <= 25);
  const x = pick(xs);
  const g = gcd(x, n);
  const [group, things, did] = pick(contexts);
  const p = { pNum: x / g, pDen: n / g, text: `In a ${group} of ${n} ${things}, ${x} ${did}.` };

  // Slips: the other group, one item, half of it, the next fraction up.
  const { options, answer } = fractionOptions([p.pNum, p.pDen], [
    [p.pDen - p.pNum, p.pDen],
    [1, p.pDen],
    [p.pNum, p.pDen * 2],
    [p.pNum + 1, p.pDen]
  ], '\\hat{p} = ');

  return {
    question: `\\text{${p.text} Find the sample proportion } \\hat{p}\\text{: }`,
    answer,
    options,
    type: 'algebra',
    mode: GameMode.METHODS_SAMPLE_PROPORTIONS
  };
}

// 4. Given confidence interval (nice numbers), find width / margin / sample mean (p_hat)
// All margin questions write answers as FRACTIONS as requested!
function generateConfidenceIntervalProblem(): MathProblem {
  // Centre and margin in hundredths, so both ends are easy two-place decimals.
  const ciList: { aStr: string; bStr: string; pNum: number; pDen: number; mNum: number; mDen: number; wNum: number; wDen: number }[] = [];
  for (let p = 10; p <= 90; p += 5) for (const m of [2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25]) {
    if (p - m < 2 || p + m > 98) continue;
    const [pNum, pDen] = [p / gcd(p, 100), 100 / gcd(p, 100)];
    const [mNum, mDen] = [m / gcd(m, 100), 100 / gcd(m, 100)];
    const [wNum, wDen] = [2 * m / gcd(2 * m, 100), 100 / gcd(2 * m, 100)];
    ciList.push({ aStr: ((p - m) / 100).toFixed(2), bStr: ((p + m) / 100).toFixed(2), pNum, pDen, mNum, mDen, wNum, wDen });
  }

  const roll = Math.random();
  const c = ciList[Math.floor(Math.random() * ciList.length)];

  if (roll < 0.38) {
    // Find Margin of error M as a fraction!
    // Slips: the width (2M), half of M, the centre, the lower end point.
    const lower: [number, number] = [Math.round(Number(c.aStr) * 100), 100];
    const { options, answer } = fractionOptions([c.mNum, c.mDen], [
      [c.wNum, c.wDen],
      [c.mNum, c.mDen * 2],
      [c.pNum, c.pDen],
      lower,
      [1, c.mDen]
    ], 'M = ');
    return {
      question: `\\text{Given confidence interval } (${c.aStr}, ${c.bStr})\\text{, find margin of error } M\\text{: }`,
      answer,
      options,
      type: 'algebra',
      mode: GameMode.METHODS_SAMPLE_PROPORTIONS
    };
  } else if (roll < 0.72) {
    // Find sample mean / sample proportion p_hat (center of interval)
    // Slips: the margin, the width, an end point, 1 - p-hat.
    const toFrac = (s: string): [number, number] => [Math.round(Number(s) * 100), 100];
    const { options, answer } = fractionOptions([c.pNum, c.pDen], [
      [c.mNum, c.mDen],
      [c.wNum, c.wDen],
      toFrac(c.bStr),
      toFrac(c.aStr),
      [c.pDen - c.pNum, c.pDen]
    ], '\\hat{p} = ');
    return {
      question: `\\text{Given confidence interval } (${c.aStr}, ${c.bStr})\\text{, find the sample proportion } \\hat{p}\\text{: }`,
      answer,
      options,
      type: 'algebra',
      mode: GameMode.METHODS_SAMPLE_PROPORTIONS
    };
  } else {
    // Factor changes on CI width (VCE Exam 1 style)
    const frac = (a: number, b: number) => formatFrac(a / gcd(a, b), b / gcd(a, b));
    const r = pick([2, 3, 4, 5, 6]);
    const k = r * r;
    const factorQuestions = [
      {
        q: `\\text{If sample size } n \\text{ is multiplied by } ${k}\\text{, the CI width is multiplied by:}`,
        ans: frac(1, r),
        distractors: [frac(1, k), String(r), String(k)]
      },
      r === 2
        ? { q: '\\text{To halve } (\\times \\frac{1}{2}) \\text{ the width of a CI, } n \\text{ must be multiplied by:}', ans: '4', distractors: ['2', '8', '16'] }
        : {
          q: `\\text{To make a CI one ${['', '', '', 'third', 'quarter', 'fifth', 'sixth'][r]} as wide, } n \\text{ must be multiplied by:}`,
          ans: String(k),
          distractors: [String(r), String(2 * r), String(k * r)]
        }
    ];
    const fq = factorQuestions[Math.floor(Math.random() * factorQuestions.length)];
    const opts = shuffle([fq.ans, ...fq.distractors]);

    return {
      question: fq.q,
      answer: opts.indexOf(fq.ans).toString(),
      options: opts,
      type: 'algebra',
      mode: GameMode.METHODS_SAMPLE_PROPORTIONS
    };
  }
}

// 5. State underlying binomial distribution & E(P_hat)
// User feedback: "Ensure the values actually vary for the binomial distribution questions. I like the E(Phat) questions."
function generateBinomialProblem(): MathProblem {
  const subType = Math.random();

  if (subType < 0.48) {
    // E(P_hat) questions - richly varied values!
    const pCandidates = [
      { str: '0.18', num: 9, den: 50 },
      { str: '0.24', num: 6, den: 25 },
      { str: '0.35', num: 7, den: 20 },
      { str: '0.42', num: 21, den: 50 },
      { str: '0.55', num: 11, den: 20 },
      { str: '0.64', num: 16, den: 25 },
      { str: '0.72', num: 18, den: 25 },
      { str: '0.81', num: 81, den: 100 },
      { str: '0.28', num: 7, den: 25 },
      { str: '0.45', num: 9, den: 20 },
      { str: '0.65', num: 13, den: 20 },
      { str: '0.15', num: 3, den: 20 },
      { str: '\\frac{1}{3}', num: 1, den: 3 },
      { str: '\\frac{2}{3}', num: 2, den: 3 },
      { str: '\\frac{3}{5}', num: 3, den: 5 },
      { str: '\\frac{4}{7}', num: 4, den: 7 },
      { str: '\\frac{3}{8}', num: 3, den: 8 },
      { str: '\\frac{5}{8}', num: 5, den: 8 },
      { str: '\\frac{5}{12}', num: 5, den: 12 },
      { str: '\\frac{7}{10}', num: 7, den: 10 }
    ];

    const nCandidates = [25, 30, 40, 50, 60, 75, 80, 100, 150, 200, 250, 500];
    const pItem = pCandidates[Math.floor(Math.random() * pCandidates.length)];
    const n = nCandidates[Math.floor(Math.random() * nCandidates.length)];

    const pVal = pItem.num / pItem.den;
    const correctOpt = `\\text{E}(\\hat{P}) = ${pItem.str}`;

    const dist1 = `\\text{E}(\\hat{P}) = ${Math.round(n * pVal)}`;
    const dist2 = `\\text{E}(\\hat{P}) = ${pItem.str.includes('\\frac') ? formatFrac(pItem.den - pItem.num, pItem.den) : (1 - pVal).toFixed(2)}`;
    const dist3 = `\\text{E}(\\hat{P}) = ${(pVal * (1 - pVal)).toFixed(2)}`;

    const opts = shuffle([correctOpt, dist1, dist2, dist3]);

    return {
      question: `\\text{Given population proportion } p = ${pItem.str} \\text{ and random sample size } n = ${n}\\text{, find } \\text{E}(\\hat{P})\\text{: }`,
      answer: opts.indexOf(correctOpt).toString(),
      options: opts,
      type: 'algebra',
      mode: GameMode.METHODS_SAMPLE_PROPORTIONS
    };
  } else if (subType < 0.76) {
    // State distribution of X = n*P_hat (varied dynamically!)
    const nValues = [12, 15, 20, 24, 25, 30, 36, 40, 48, 50, 60, 75, 80, 100];
    const pValues = [
      { str: '\\frac{1}{3}', alt: '\\frac{2}{3}' },
      { str: '\\frac{2}{3}', alt: '\\frac{1}{3}' },
      { str: '\\frac{1}{4}', alt: '\\frac{3}{4}' },
      { str: '\\frac{3}{4}', alt: '\\frac{1}{4}' },
      { str: '\\frac{1}{5}', alt: '\\frac{4}{5}' },
      { str: '\\frac{2}{5}', alt: '\\frac{3}{5}' },
      { str: '\\frac{3}{5}', alt: '\\frac{2}{5}' },
      { str: '\\frac{1}{6}', alt: '\\frac{5}{6}' },
      { str: '0.2', alt: '0.8' },
      { str: '0.3', alt: '0.7' },
      { str: '0.4', alt: '0.6' },
      { str: '0.7', alt: '0.3' },
      { str: '0.8', alt: '0.2' }
    ];

    const n = nValues[Math.floor(Math.random() * nValues.length)];
    const p = pValues[Math.floor(Math.random() * pValues.length)];

    const correctDist = `X \\sim \\text{Bi}\\left(${n}, ${p.str}\\right)`;
    const dist1 = `X \\sim \\text{Bi}\\left(${n}, ${p.alt}\\right)`;
    const dist2 = `X \\sim \\text{N}\\left(${n}, ${p.str}\\right)`;
    const dist3 = `X \\sim \\text{Bi}\\left(${Math.round(n / 2)}, ${p.str}\\right)`;

    const opts = shuffle([correctDist, dist1, dist2, dist3]);

    return {
      question: `\\text{In samples of size } n = ${n} \\text{ with population proportion } p = ${p.str}\\text{, state the distribution of } X = n\\hat{P}\\text{: }`,
      answer: opts.indexOf(correctDist).toString(),
      options: opts,
      type: 'algebra',
      mode: GameMode.METHODS_SAMPLE_PROPORTIONS
    };
  } else {
    // Rewriting Pr(P_hat ineq c) in terms of X = n*P_hat (varied dynamically!)
    const n = pick([10, 15, 20, 25, 30, 40, 50, 60, 80, 100]);
    const k = 1 + Math.floor(Math.random() * (n - 1));
    const pStr = terminates(k, n) && Math.random() < 0.7 ? decimal(k, n) : formatFrac(k / gcd(k, n), n / gcd(k, n));
    const c = { n, k, ineq: pick(['\\le', '\\ge', '<', '>']), pStr };
    const correctOpt = `\\Pr(X ${c.ineq} ${c.k})`;
    const dist1 = `\\Pr(X ${c.ineq} ${c.k - 1})`;
    const dist2 = `\\Pr(X ${c.ineq === '\\le' ? '<' : c.ineq === '\\ge' ? '>' : c.ineq === '<' ? '\\le' : '\\ge'} ${c.k})`;
    const dist3 = `\\Pr(X = ${c.k})`;

    const opts = shuffle([correctOpt, dist1, dist2, dist3]);

    return {
      question: `\\text{For } n = ${c.n}\\text{, express } \\Pr(\\hat{P} ${c.ineq} ${c.pStr}) \\text{ in terms of } X = n\\hat{P}\\text{: }`,
      answer: opts.indexOf(correctOpt).toString(),
      options: opts,
      type: 'algebra',
      mode: GameMode.METHODS_SAMPLE_PROPORTIONS
    };
  }
}

// 6. Simplifying the margin step by step: M = z * sqrt( p*(1-p)/n )
// Now supports clean fraction values and Answer Box working lines!
export function generateMarginStepsProblem(mode: GameMode = GameMode.METHODS_MARGIN_STEPS): MathProblem {
  const c = MARGIN_CASES[Math.floor(Math.random() * MARGIN_CASES.length)];

  const pFrac = formatFrac(c.pNum, c.pDen);
  const qNum = c.pDen - c.pNum;
  const qFrac = formatFrac(qNum, c.pDen);

  const p1pFrac = formatFrac(c.p1pNum, c.p1pDen);
  const varFrac = formatFrac(c.varNum, c.varDen);
  const sdFrac = formatFrac(c.sdNum, c.sdDen);
  const mFrac = formatFrac(c.mNum, c.mDen);
  const unreducedMFrac = c.unreducedMNum && c.unreducedMDen ? formatFrac(c.unreducedMNum, c.unreducedMDen) : mFrac;

  const marginDetails: MarginDetails = {
    z: c.z,
    pStr: pFrac,
    qStr: qFrac,
    pNum: c.pNum,
    pDen: c.pDen,
    n: c.n,
    p1pNum: c.p1pNum,
    p1pDen: c.p1pDen,
    p1pStr: p1pFrac,
    varNum: c.varNum,
    varDen: c.varDen,
    varStr: varFrac,
    sdNum: c.sdNum,
    sdDen: c.sdDen,
    sdStr: sdFrac,
    mNum: c.mNum,
    mDen: c.mDen,
    mStr: mFrac,
    unreducedMStr: unreducedMFrac
  };

  const steps: StepItem[] = [
    {
      stepTitle: 'Step 1: Simplify \\hat{p}(1-\\hat{p})',
      description: `Calculate \\hat{p}(1-\\hat{p}) = ${pFrac} \\times ${qFrac}`,
      expression: `${pFrac} \\times ${qFrac}`,
      options: [p1pFrac],
      answer: p1pFrac,
      resultText: `\\hat{p}(1-\\hat{p}) = ${p1pFrac}`
    },
    {
      stepTitle: 'Step 2: Divide by n and simplify \\frac{\\hat{p}(1-\\hat{p})}{n}',
      description: `Divide by n = ${c.n} and cancel common factors`,
      expression: `\\frac{${p1pFrac}}{${c.n}}`,
      options: [varFrac],
      answer: varFrac,
      resultText: `\\frac{\\hat{p}(1-\\hat{p})}{n} = ${varFrac}`
    },
    {
      stepTitle: 'Step 3: Evaluate \\text{sd}(\\hat{P}) = \\sqrt{\\frac{\\hat{p}(1-\\hat{p})}{n}}',
      description: `Take the square root of numerator and denominator`,
      expression: `\\sqrt{${varFrac}}`,
      options: [sdFrac],
      answer: sdFrac,
      resultText: `\\text{sd}(\\hat{P}) = ${sdFrac}`
    },
    {
      stepTitle: `Step 4: Multiply by z = ${c.z} to find Margin M`,
      description: `Calculate M = ${c.z} \\times ${sdFrac} and reduce to simplest fraction`,
      expression: `${c.z} \\times ${sdFrac}`,
      options: [mFrac],
      answer: mFrac,
      resultText: `M = ${mFrac}`
    }
  ];

  return {
    question: `\\text{Simplify margin } M = z\\sqrt{\\frac{\\hat{p}(1-\\hat{p})}{n}} \\text{ for } z = ${c.z}, \\, \\hat{p} = ${pFrac}, \\, n = ${c.n}`,
    answer: mFrac,
    type: 'steps',
    steps,
    stepGiven: {
      z: c.z,
      p: pFrac,
      n: c.n
    },
    marginDetails,
    mode
  };
}

// Master generator for Sample Proportions
export function generateSampleProportionsProblem(mode: GameMode = GameMode.METHODS_SAMPLE_PROPORTIONS): MathProblem {
  if (mode === GameMode.METHODS_MARGIN_STEPS) {
    return generateMarginStepsProblem(mode);
  }

  // Mixed mode: distribute evenly across skills with extra weight on binomial & CI
  const roll = Math.random();

  if (roll < 0.18) {
    return generateZScoreProblem();
  } else if (roll < 0.36) {
    return generateSampleSizeProblem();
  } else if (roll < 0.54) {
    return generateSampleProportionProblem();
  } else if (roll < 0.77) {
    return generateBinomialProblem();
  } else {
    return generateConfidenceIntervalProblem();
  }
}
