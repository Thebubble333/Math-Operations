
import { GameMode, MathProblem, GraphType, GraphParams } from '../types';
import { generateCalculusProblem } from './calculusGame';
import { generateDomainRangeProblem } from './domainRangeGame';
import { generateSampleProportionsProblem } from './sampleProportionsGame';
import { generateNormalSymmetryProblem } from './normalSymmetryGame';
import { generateTrigEquationsProblem } from './trigEquationsGame';
import { generateBinomialProbabilityProblem } from './binomialProbabilityGame';
import { viewFor, looksSame } from './methodsGraph';

let recentGraphHistory: GraphType[] = [];
let lastAnswerIndex = -1;

const generateGraphProblem = (): MathProblem => {
  const types: GraphType[] = ['linear', 'quadratic', 'cubic', 'hyperbola', 'truncus', 'sqrt', 'exponential', 'sin', 'cos', 'tan'];
  
  let availableTypes = types.filter(t => !recentGraphHistory.includes(t));
  if (availableTypes.length === 0) {
    availableTypes = types;
  }
  
  const type = availableTypes[Math.floor(Math.random() * availableTypes.length)];
  
  recentGraphHistory.push(type);
  if (recentGraphHistory.length > 3) {
    recentGraphHistory.shift();
  }
  
  // Parameters
  const aMagOptions = type === 'linear' ? [1, 1, 1, 1, 2, 2, 3] : (['sin', 'cos', 'tan'].includes(type) ? [1, 2, 3, 4] : [1]);
  const aMag = aMagOptions[Math.floor(Math.random() * aMagOptions.length)];
  const a = (Math.random() < 0.5 ? 1 : -1) * aMag;
  
  let h = Math.floor(Math.random() * 9) - 4; // -4 to 4
  const k = Math.floor(Math.random() * 9) - 4; // -4 to 4

  // For exponential, we use h as the sign of x (1 or -1) to match +/- e^(+/-x) + k
  if (type === 'exponential') {
    h = Math.random() < 0.5 ? 1 : -1;
  }

  // For trig functions, h acts as the coefficient m inside the trig function
  if (['sin', 'cos', 'tan'].includes(type)) {
    const mOptions = [0.5, -0.5, 1, -1, 2, -2];
    h = mOptions[Math.floor(Math.random() * mOptions.length)];
  }

  let question = '';
  const formatNumber = (n: number) => n < 0 ? `(${n})` : `${n}`;
  const formatShift = (val: number) => val === 0 ? '' : val > 0 ? ` - ${val}` : ` + ${Math.abs(val)}`;
  const formatVertical = (val: number) => val === 0 ? '' : val > 0 ? ` + ${val}` : ` - ${Math.abs(val)}`;
  
  const formatTrigMx = (m: number) => {
    if (m === 1) return 'x';
    if (m === -1) return '-x';
    if (m === 0.5) return '\\frac{x}{2}';
    if (m === -0.5) return '-\\frac{x}{2}';
    return `${m}x`;
  };

  switch (type) {
    case 'linear':
      // y = a(x - h) + k -> y = ax - ah + k
      const intercept = -a * h + k;
      question = `y = ${a === 1 ? '' : a === -1 ? '-' : a}x ${formatVertical(intercept)}`;
      break;
    case 'quadratic':
      question = `y = ${a === 1 ? '' : '-'} ${h === 0 ? 'x' : `(x${formatShift(h)})`}^2${formatVertical(k)}`;
      break;
    case 'cubic':
      question = `y = ${a === 1 ? '' : '-'} ${h === 0 ? 'x' : `(x${formatShift(h)})`}^3${formatVertical(k)}`;
      break;
    case 'hyperbola':
      const denomH = h === 0 ? 'x' : `x${formatShift(h)}`;
      question = `y = ${a === 1 ? '' : '-'}\\frac{1}{${denomH}}${formatVertical(k)}`;
      break;
    case 'truncus':
      const denomT = h === 0 ? 'x^2' : `(x${formatShift(h)})^2`;
      question = `y = ${a === 1 ? '' : '-'}\\frac{1}{${denomT}}${formatVertical(k)}`;
      break;
    case 'sqrt':
      question = `y = ${a === 1 ? '' : '-'}\\sqrt{x${formatShift(h)}}${formatVertical(k)}`;
      break;
    case 'exponential':
      question = `y = ${a === 1 ? '' : '-'}e^{${h === 1 ? '' : '-'}x}${formatVertical(k)}`;
      break;
    case 'sin':
      question = `y = ${a === 1 ? '' : a === -1 ? '-' : a}\\sin(${formatTrigMx(h)})${formatVertical(k)}`;
      break;
    case 'cos':
      question = `y = ${a === 1 ? '' : a === -1 ? '-' : a}\\cos(${formatTrigMx(h)})${formatVertical(k)}`;
      break;
    case 'tan':
      question = `y = ${a === 1 ? '' : a === -1 ? '-' : a}\\tan(${formatTrigMx(h)})${formatVertical(k)}`;
      break;
  }

  // Clean up double spaces or empty parts
  question = question.trim().replace(/\s+/g, ' ').replace(/^y = \+/, 'y = ');

  const correctParams: GraphParams = { type, a, h, k };
  const options: GraphParams[] = [correctParams];

  // Generate distractors
  while (options.length < 4) {
    const daMagOptions = type === 'linear' ? [1, 2, 3] : (['sin', 'cos', 'tan'].includes(type) ? [1, 2, 3, 4] : [1]);
    const da = (Math.random() < 0.5 ? 1 : -1) * daMagOptions[Math.floor(Math.random() * daMagOptions.length)];
    let dh = Math.floor(Math.random() * 9) - 4;
    const dk = Math.floor(Math.random() * 9) - 4;
    
    if (type === 'exponential') {
      dh = Math.random() < 0.5 ? 1 : -1;
    }
    
    if (['sin', 'cos', 'tan'].includes(type)) {
      const mOptions = [0.5, -0.5, 1, -1, 2, -2];
      dh = mOptions[Math.floor(Math.random() * mOptions.length)];
    }
    
    // Ensure no two cards show the same graph. Comparing parameters is not
    // enough: y = (x - 1) + 1 is the line y = x, sin(-x) is -sin x and
    // cos(-2x) is cos 2x. So compare the drawn graphs in the shared window.
    const candidate: GraphParams = { type, a: da, h: dh, k: dk };
    const view = viewFor([...options, candidate]);
    if (!options.some(o => looksSame(o, candidate, view))) {
      options.push(candidate);
    }
  }

  // Every card uses the same axes.
  const sharedView = viewFor(options);
  options.forEach(o => { o.view = sharedView; });

  // Shuffle options
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }

  let answerIndex = options.findIndex(o => o.a === a && o.h === h && o.k === k);
  
  if (answerIndex === lastAnswerIndex) {
    const swapWith = (answerIndex + 1 + Math.floor(Math.random() * (options.length - 1))) % options.length;
    [options[answerIndex], options[swapWith]] = [options[swapWith], options[answerIndex]];
    answerIndex = swapWith;
  }
  lastAnswerIndex = answerIndex;

  return {
    question,
    answer: answerIndex, // The index of the correct option (0-3)
    options,
    type: 'graph'
  };
};

const generateTrigProblem = (forceQuadrant1: boolean = false): MathProblem => {
  // Angles in radians and their LaTeX representation
  // We want multiples of pi/6 and pi/4 from -2pi to 2pi
  
  // Helper to simplify fraction and format as LaTeX
  const formatAngle = (num: number, den: number): string => {
    if (num === 0) return '0';
    
    // Simplify fraction
    const gcd = (a: number, b: number): number => b === 0 ? a : gcd(b, a % b);
    const common = Math.abs(gcd(num, den));
    num /= common;
    den /= common;

    if (den === 1) {
      if (num === 1) return '\\pi';
      if (num === -1) return '-\\pi';
      return `${num}\\pi`;
    }

    const sign = num < 0 ? '-' : '';
    const absNum = Math.abs(num);
    const numStr = absNum === 1 ? '' : absNum;
    return `${sign}\\frac{${numStr}\\pi}{${den}}`;
  };

  let angles: { rad: number, latex: string }[] = [];
  
  if (forceQuadrant1) {
    angles = [
      { rad: 0, latex: '0' },
      { rad: Math.PI / 6, latex: '\\frac{\\pi}{6}' },
      { rad: Math.PI / 4, latex: '\\frac{\\pi}{4}' },
      { rad: Math.PI / 3, latex: '\\frac{\\pi}{3}' },
      { rad: Math.PI / 2, latex: '\\frac{\\pi}{2}' }
    ];
  } else {
    // Multiples of pi/6: -12 to 12
    for (let i = -12; i <= 12; i++) {
      angles.push({ rad: i * Math.PI / 6, latex: formatAngle(i, 6) });
    }
    
    // Multiples of pi/4: -8 to 8
    for (let i = -8; i <= 8; i++) {
      const rad = i * Math.PI / 4;
      if (!angles.some(a => Math.abs(a.rad - rad) < 1e-9)) {
         angles.push({ rad, latex: formatAngle(i, 4) });
      }
    }
  }

  const angleObj = angles[Math.floor(Math.random() * angles.length)];
  const funcs = ['\\sin', '\\cos', '\\tan'];
  const func = funcs[Math.floor(Math.random() * funcs.length)];

  let answer = '';
  // Calculate exact value
  // We can use a lookup or just calculate based on reference angle
  // Normalize angle to [0, 2pi) for easier calculation, but keep original for display
  let normRad = angleObj.rad % (2 * Math.PI);
  if (normRad < 0) normRad += 2 * Math.PI;

  // Round to avoid floating point issues
  normRad = Math.round(normRad * 10000) / 10000;

  const getExactValue = (func: string, rad: number): string => {
    // Special cases
    if (func === '\\tan') {
      // Undefined at pi/2, 3pi/2
      if (Math.abs(rad - Math.PI/2) < 1e-4 || Math.abs(rad - 3*Math.PI/2) < 1e-4) return 'Undefined';
    }

    let val = 0;
    if (func === '\\sin') val = Math.sin(rad);
    if (func === '\\cos') val = Math.cos(rad);
    if (func === '\\tan') val = Math.tan(rad);

    // Round to handle floating point
    val = Math.round(val * 10000) / 10000;

    // Map to exact strings
    if (Math.abs(val) < 1e-4) return '0';
    if (Math.abs(val - 0.5) < 1e-4) return '\\frac{1}{2}';
    if (Math.abs(val + 0.5) < 1e-4) return '-\\frac{1}{2}';
    if (Math.abs(val - 1) < 1e-4) return '1';
    if (Math.abs(val + 1) < 1e-4) return '-1';
    
    // Sqrt(2)/2 approx 0.7071
    if (Math.abs(val - Math.sqrt(2)/2) < 1e-4) return '\\frac{\\sqrt{2}}{2}';
    if (Math.abs(val + Math.sqrt(2)/2) < 1e-4) return '-\\frac{\\sqrt{2}}{2}';
    
    // Sqrt(3)/2 approx 0.8660
    if (Math.abs(val - Math.sqrt(3)/2) < 1e-4) return '\\frac{\\sqrt{3}}{2}';
    if (Math.abs(val + Math.sqrt(3)/2) < 1e-4) return '-\\frac{\\sqrt{3}}{2}';

    // Sqrt(3) approx 1.732
    if (Math.abs(val - Math.sqrt(3)) < 1e-4) return '\\sqrt{3}';
    if (Math.abs(val + Math.sqrt(3)) < 1e-4) return '-\\sqrt{3}';

    // 1/Sqrt(3) = Sqrt(3)/3 approx 0.5773
    if (Math.abs(val - 1/Math.sqrt(3)) < 1e-4) return '\\frac{1}{\\sqrt{3}}';
    if (Math.abs(val + 1/Math.sqrt(3)) < 1e-4) return '-\\frac{1}{\\sqrt{3}}';

    return 'Error';
  };

  answer = getExactValue(func, normRad);

  return {
    question: `${func}(${angleObj.latex})`,
    answer: answer,
    type: 'trig',
    angle: angleObj.rad
  };
};

const generateInverseTrigProblem = (): MathProblem => {
  const funcs = ['\\sin^{-1}', '\\cos^{-1}', '\\tan^{-1}', '\\arcsin', '\\arccos', '\\arctan'];
  const func = funcs[Math.floor(Math.random() * funcs.length)];
  
  const isSin = func.includes('sin');
  const isCos = func.includes('cos');
  const isTan = func.includes('tan');

  let values: { val: string, ans: string, rad: number }[] = [];

  if (isSin) {
    values = [
      { val: '0', ans: '0', rad: 0 },
      { val: '\\frac{1}{2}', ans: '\\frac{\\pi}{6}', rad: Math.PI/6 },
      { val: '\\frac{\\sqrt{2}}{2}', ans: '\\frac{\\pi}{4}', rad: Math.PI/4 },
      { val: '\\frac{\\sqrt{3}}{2}', ans: '\\frac{\\pi}{3}', rad: Math.PI/3 },
      { val: '1', ans: '\\frac{\\pi}{2}', rad: Math.PI/2 },
      { val: '-\\frac{1}{2}', ans: '-\\frac{\\pi}{6}', rad: -Math.PI/6 },
      { val: '-\\frac{\\sqrt{2}}{2}', ans: '-\\frac{\\pi}{4}', rad: -Math.PI/4 },
      { val: '-\\frac{\\sqrt{3}}{2}', ans: '-\\frac{\\pi}{3}', rad: -Math.PI/3 },
      { val: '-1', ans: '-\\frac{\\pi}{2}', rad: -Math.PI/2 },
    ];
  } else if (isCos) {
    values = [
      { val: '1', ans: '0', rad: 0 },
      { val: '\\frac{\\sqrt{3}}{2}', ans: '\\frac{\\pi}{6}', rad: Math.PI/6 },
      { val: '\\frac{\\sqrt{2}}{2}', ans: '\\frac{\\pi}{4}', rad: Math.PI/4 },
      { val: '\\frac{1}{2}', ans: '\\frac{\\pi}{3}', rad: Math.PI/3 },
      { val: '0', ans: '\\frac{\\pi}{2}', rad: Math.PI/2 },
      { val: '-\\frac{1}{2}', ans: '\\frac{2\\pi}{3}', rad: 2*Math.PI/3 },
      { val: '-\\frac{\\sqrt{2}}{2}', ans: '\\frac{3\\pi}{4}', rad: 3*Math.PI/4 },
      { val: '-\\frac{\\sqrt{3}}{2}', ans: '\\frac{5\\pi}{6}', rad: 5*Math.PI/6 },
      { val: '-1', ans: '\\pi', rad: Math.PI },
    ];
  } else if (isTan) {
    values = [
      { val: '0', ans: '0', rad: 0 },
      { val: '\\frac{1}{\\sqrt{3}}', ans: '\\frac{\\pi}{6}', rad: Math.PI/6 },
      { val: '1', ans: '\\frac{\\pi}{4}', rad: Math.PI/4 },
      { val: '\\sqrt{3}', ans: '\\frac{\\pi}{3}', rad: Math.PI/3 },
      { val: '-\\frac{1}{\\sqrt{3}}', ans: '-\\frac{\\pi}{6}', rad: -Math.PI/6 },
      { val: '-1', ans: '-\\frac{\\pi}{4}', rad: -Math.PI/4 },
      { val: '-\\sqrt{3}', ans: '-\\frac{\\pi}{3}', rad: -Math.PI/3 },
    ];
  }

  const selected = values[Math.floor(Math.random() * values.length)];

  return {
    question: `${func}\\left(${selected.val}\\right)`,
    answer: selected.ans,
    type: 'trig',
    angle: selected.rad
  };
};

const generateIndexLawsProblem = (): MathProblem => {
  const types = ['multiply', 'divide', 'power'];
  const type = types[Math.floor(Math.random() * types.length)];
  
  let a = Math.floor(Math.random() * 11) - 5; // -5 to 5
  let b = Math.floor(Math.random() * 11) - 5; // -5 to 5
  
  // Ensure we don't get 0 for both to make it slightly more interesting
  if (a === 0 && b === 0) a = 2;

  let question = '';
  let answer = 0;

  switch (type) {
    case 'multiply':
      question = `x^{${a}} \\times x^{${b}} = x^{?}`;
      answer = a + b;
      break;
    case 'divide':
      question = `\\frac{x^{${a}}}{x^{${b}}} = x^{?}`;
      answer = a - b;
      break;
    case 'power':
      question = `(x^{${a}})^{${b}} = x^{?}`;
      answer = a * b;
      break;
  }

  return {
    question,
    answer: answer.toString(),
    type: 'arithmetic' // We can treat it as arithmetic since the answer is just a number
  };
};

// Square-free numbers, so the square factor s^2 is always the largest one.
const SURD_LEFTOVERS = [2, 3, 5, 6, 7, 10, 11, 13, 14, 15, 17, 19, 21, 22, 23];
const surdPool = (squares: number[], leftovers: number[], maxN: number) => {
  const pool: { sq: number; ns: number }[] = [];
  for (const sq of squares) for (const ns of leftovers) if (sq * sq * ns <= maxN) pool.push({ sq, ns });
  return pool;
};
// Levels go up with the streak (combo). Numbers stay small enough to spot the square factor in your head.
const SURD_POOLS = {
  basic: surdPool([2, 3, 4, 5, 6, 7], SURD_LEFTOVERS, 200),  // e.g. sqrt(52) = 2sqrt(13)
  bigSquares: surdPool([4, 6, 7, 8, 9, 10], [2, 3, 5, 6, 7], 500), // e.g. sqrt(245) = 7sqrt(5)
  large: [
    ...surdPool([10, 11, 12], [2, 3, 5], 800),             // e.g. sqrt(432) = 12sqrt(3)
    { sq: 2, ns: 111 }, { sq: 3, ns: 111 }, { sq: 5, ns: 11 }, { sq: 4, ns: 21 }, { sq: 3, ns: 37 },
  ],
};

const generateSurdsProblem = (combo: number): MathProblem => {
  const pickFrom = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];
  let a = 1;
  let pick: { sq: number; ns: number };
  if (combo >= 7) {
    pick = pickFrom(SURD_POOLS.large);
    if (Math.random() < 0.5) a = Math.floor(Math.random() * 4) + 2; // 2 to 5
  } else if (combo >= 4) {
    a = Math.floor(Math.random() * 3) + 1; // 1 to 3
    pick = pickFrom(SURD_POOLS.bigSquares);
  } else if (combo >= 2) {
    a = Math.floor(Math.random() * 3) + 2; // 2 to 4
    pick = pickFrom(SURD_POOLS.basic);
  } else {
    pick = pickFrom(SURD_POOLS.basic);
  }
  const perfectSquareBase = pick.sq;
  const nonSquareFactor = pick.ns;

  const n = (perfectSquareBase * perfectSquareBase) * nonSquareFactor;
  
  let question = '';
  if (a === 1) {
    question = `\\sqrt{${n}}`;
  } else {
    question = `${a}\\sqrt{${n}}`;
  }

  const outA = a * perfectSquareBase;
  
  const answerObj = {
    v: a * a * n,
    o: outA,
    i: nonSquareFactor,
    a: a,
    n: n
  };

  return {
    question,
    answer: JSON.stringify(answerObj),
    type: 'arithmetic'
  };
};

const generateSigFigsProblem = (combo: number): MathProblem => {
  const types = ['round_dp', 'round_sf', 'count_sf', 'to_decimal', 'to_sci'];
  const type = types[Math.floor(Math.random() * types.length)];

  let question = '';
  let answerObj: any = {};

  const shiftDecimal = (aStr: string, n: number): string => {
    const [intPart, fracPart = ''] = aStr.split('.');
    const digits = intPart + fracPart;
    const newDecPos = intPart.length + n;

    if (newDecPos >= digits.length) {
      return digits + '0'.repeat(newDecPos - digits.length);
    } else if (newDecPos > 0) {
      const left = digits.slice(0, newDecPos);
      const right = digits.slice(newDecPos).replace(/0+$/, '');
      return right.length > 0 ? `${left}.${right}` : left;
    } else {
      const right = ('0'.repeat(-newDecPos) + digits).replace(/0+$/, '');
      return right.length > 0 ? `0.${right}` : '0';
    }
  };

  const roundToDp = (numStr: string, dp: number): string => {
    const [wholePart, fracPart = ''] = numStr.split('.');
    const paddedFrac = fracPart.padEnd(dp + 1, '0');
    let scaled = BigInt(wholePart + paddedFrac.slice(0, dp));
    const nextDigit = parseInt(paddedFrac[dp], 10);
    if (nextDigit >= 5) {
      scaled += 1n;
    }
    const scaledStr = scaled.toString().padStart(dp + 1, '0');
    if (dp === 0) return scaledStr;
    return `${scaledStr.slice(0, scaledStr.length - dp)}.${scaledStr.slice(scaledStr.length - dp)}`;
  };

  const roundToSf = (numStr: string, sf: number): string => {
    const [intPart, fracPart = ''] = numStr.split('.');
    const allDigits = intPart + fracPart;
    const decPos = intPart.length;
    const firstNonZero = allDigits.search(/[1-9]/);
    if (firstNonZero === -1) return '0';

    const neededLen = firstNonZero + sf + 1;
    const paddedDigits = allDigits.padEnd(neededLen, '0');
    let sigVal = BigInt(paddedDigits.slice(firstNonZero, firstNonZero + sf));
    const nextDigit = parseInt(paddedDigits[firstNonZero + sf], 10);
    if (nextDigit >= 5) {
      sigVal += 1n;
    }

    let sigStr = sigVal.toString();
    let firstDigitPos = firstNonZero;
    if (sigStr.length > sf) {
      sigStr = sigStr.slice(0, sf);
      firstDigitPos -= 1;
    }

    const newDecPos = decPos - firstDigitPos;
    if (newDecPos >= sigStr.length) {
      return sigStr + '0'.repeat(newDecPos - sigStr.length);
    } else if (newDecPos > 0) {
      return `${sigStr.slice(0, newDecPos)}.${sigStr.slice(newDecPos)}`;
    } else {
      return `0.${'0'.repeat(-newDecPos)}${sigStr}`;
    }
  };

  if (type === 'round_dp') {
    const whole = Math.floor(Math.random() * 100);
    const dp = Math.floor(Math.random() * 3) + 1; // 1 to 3
    const extraDp = dp + Math.floor(Math.random() * 2) + 1; // dp + 1 or dp + 2
    let fracStr = '';
    for (let i = 0; i < extraDp; i++) {
      const digit = i === extraDp - 1 ? Math.floor(Math.random() * 9) + 1 : Math.floor(Math.random() * 10);
      fracStr += digit.toString();
    }
    const numStr = `${whole}.${fracStr}`;
    
    const ansStr = roundToDp(numStr, dp);
    
    question = `\\text{Round } ${numStr} \\text{ to } ${dp} \\text{ d.p.}`;
    answerObj = { type: 'normal', value: ansStr };
  } else if (type === 'round_sf') {
    const isDecimal = Math.random() < 0.5;
    const sf = Math.floor(Math.random() * 3) + 1; // 1 to 3
    
    let numStr = '';
    if (isDecimal) {
      const zeros = Math.floor(Math.random() * 3) + 1;
      let digits = '';
      for (let i = 0; i < sf + 2; i++) {
        digits += (i === 0 || i === sf + 1 ? Math.floor(Math.random() * 9) + 1 : Math.floor(Math.random() * 10)).toString();
      }
      numStr = `0.${'0'.repeat(zeros)}${digits}`;
    } else {
      let digits = '';
      for (let i = 0; i < sf + 2; i++) {
        digits += (i === 0 ? Math.floor(Math.random() * 9) + 1 : Math.floor(Math.random() * 10)).toString();
      }
      const extraZeros = Math.floor(Math.random() * 3);
      numStr = digits + '0'.repeat(extraZeros);
    }
    
    const ansStr = roundToSf(numStr, sf);
    
    question = `\\text{Round } ${numStr} \\text{ to } ${sf} \\text{ s.f.}`;
    answerObj = { type: 'normal', value: ansStr };
  } else if (type === 'count_sf') {
    const isDecimal = Math.random() < 0.7;
    let numStr = '';
    let sfCount = 0;
    let sigStart = 0;
    let sigEnd = 0;
    
    if (isDecimal) {
      const leadingZeros = Math.floor(Math.random() * 4); // 0 to 3
      let sigDigits = Math.floor(Math.random() * 4) + 1; // 1 to 4
      const trailingZeros = Math.floor(Math.random() * 3); // 0 to 2
      if (leadingZeros === 0 && sigDigits === 1 && trailingZeros === 0) {
        sigDigits = 2;
      }
      
      let digits = (Math.floor(Math.random() * 9) + 1).toString();
      for (let i = 1; i < sigDigits; i++) {
        digits += (i === sigDigits - 1 && trailingZeros === 0 ? Math.floor(Math.random() * 9) + 1 : Math.floor(Math.random() * 10)).toString();
      }
      
      if (leadingZeros > 0) {
        numStr = `0.${'0'.repeat(leadingZeros - 1)}${digits}${'0'.repeat(trailingZeros)}`;
        sigStart = 2 + leadingZeros - 1;
      } else {
        numStr = `${digits[0]}.${digits.slice(1)}${'0'.repeat(trailingZeros)}`;
        sigStart = 0;
      }
      sigEnd = numStr.length;
      sfCount = sigDigits + trailingZeros;
    } else {
      const sigDigits = Math.floor(Math.random() * 4) + 2; // 2 to 5
      let digits = (Math.floor(Math.random() * 9) + 1).toString();
      for (let i = 1; i < sigDigits - 1; i++) digits += Math.floor(Math.random() * 10).toString();
      digits += (Math.floor(Math.random() * 9) + 1).toString(); // Ensure last digit is non-zero
      
      const trailingZeros = Math.floor(Math.random() * 3);
      numStr = digits + '0'.repeat(trailingZeros);
      sigStart = 0;
      sigEnd = digits.length;
      sfCount = sigDigits;
    }
    question = `\\text{Sig figs in } ${numStr}?`;
    answerObj = { type: 'count_sf', value: sfCount.toString(), numStr, sigStart, sigEnd };
  } else if (type === 'to_decimal') {
    const aWhole = Math.floor(Math.random() * 9) + 1;
    let aFrac = Math.floor(Math.random() * 100);
    let aStr = aWhole.toString();
    if (aFrac > 0) {
      if (aFrac % 10 === 0) {
        aStr += `.${aFrac / 10}`;
      } else {
        aStr += `.${aFrac.toString().padStart(2, '0')}`;
      }
    }
    const n = Math.floor(Math.random() * 9) - 4; // -4 to 4
    
    question = `\\text{Decimal form of } ${aStr} \\times 10^{${n}}`;
    const ansStr = shiftDecimal(aStr, n);
    
    answerObj = { type: 'normal', value: ansStr };
  } else if (type === 'to_sci') {
    const n = Math.floor(Math.random() * 11) - 5; // -5 to 5
    const aWhole = Math.floor(Math.random() * 9) + 1;
    let aFrac = Math.floor(Math.random() * 100);
    let aStr = aWhole.toString();
    if (aFrac > 0) {
      if (aFrac % 10 === 0) {
        aStr += `.${aFrac / 10}`;
      } else {
        aStr += `.${aFrac.toString().padStart(2, '0')}`;
      }
    }
    
    const numStr = shiftDecimal(aStr, n);
    
    question = `\\text{Sci notation of } ${numStr}`;
    answerObj = { type: 'sci', a: aStr, n: n.toString() };
  }

  return {
    question,
    answer: JSON.stringify(answerObj),
    type: 'arithmetic'
  };
};

const generateExpandingNegativesProblem = (): MathProblem => {
  const aOptions = [-5, -4, -3, -2, -1, 2, 3, 4, 5];
  const a = aOptions[Math.floor(Math.random() * aOptions.length)];
  
  let m = Math.floor(Math.random() * 10) - 5;
  if (m >= 0) m += 1; // 1 to 5, -5 to -1
  
  let n = Math.floor(Math.random() * 10) - 5;
  if (n >= 0) n += 1;
  
  // 20% chance of m = 1 or -1
  if (Math.random() < 0.2) m = Math.random() < 0.5 ? 1 : -1;
  
  const reverseOrder = Math.random() < 0.3; // 30% chance of (n + mx)
  
  const formatTerm = (coef: number, isFirst: boolean, hasX: boolean) => {
    let str = '';
    if (coef < 0) {
      str += isFirst ? '-' : ' - ';
    } else if (!isFirst) {
      str += ' + ';
    }
    
    const absCoef = Math.abs(coef);
    if (hasX) {
      if (absCoef !== 1) str += absCoef;
      str += 'x';
    } else {
      str += absCoef;
    }
    return str;
  };
  
  let inside = '';
  if (reverseOrder) {
    inside = formatTerm(n, true, false) + formatTerm(m, false, true);
  } else {
    inside = formatTerm(m, true, true) + formatTerm(n, false, false);
  }
  
  let outside = '';
  if (a === -1) outside = '-';
  else outside = a.toString();
  
  const question = `${outside}(${inside})`;
  
  const termX = a * m;
  const termC = a * n;
  
  const answerObj = { type: 'expand', x: termX, c: termC };
  
  return {
    question,
    answer: JSON.stringify(answerObj),
    type: 'algebra'
  };
};

const generateTwoStepEquationsProblem = (): MathProblem => {
  const isFractional = Math.random() < 0.5;
  let a = 0, b = 0, c = 0;
  while (a === 0 || (isFractional && Math.abs(a) === 1)) a = Math.floor(Math.random() * 21) - 10; // -10 to 10
  while (b === 0) b = Math.floor(Math.random() * 21) - 10;
  while (c === 0) c = Math.floor(Math.random() * 21) - 10;

  // 1: ax+b=c, 2: b+ax=c, 3: c=a+bx, 4: c=ax+b
  const form = Math.floor(Math.random() * 4) + 1;
  
  const formatTerm = (coef: number, isFirst: boolean, hasX: boolean, isFrac: boolean = false) => {
    let str = '';
    if (coef < 0) {
      str += isFirst ? '-' : '-';
    } else if (!isFirst) {
      str += '+';
    }
    
    const absCoef = Math.abs(coef);
    if (hasX) {
      if (isFrac) {
        str += `\\frac{x}{${absCoef}}`;
      } else {
        if (absCoef !== 1) str += absCoef;
        str += 'x';
      }
    } else {
      str += absCoef;
    }
    return str;
  };

  let question = '';
  if (form === 1) {
    question = `${formatTerm(a, true, true, isFractional)}${formatTerm(b, false, false)}=${c}`;
  } else if (form === 2) {
    question = `${formatTerm(b, true, false)}${formatTerm(a, false, true, isFractional)}=${c}`;
  } else if (form === 3) {
    question = `${c}=${formatTerm(b, true, false)}${formatTerm(a, false, true, isFractional)}`;
  } else {
    question = `${c}=${formatTerm(a, true, true, isFractional)}${formatTerm(b, false, false)}`;
  }

  let num, den;
  if (isFractional) {
    num = (c - b) * a;
    den = 1;
  } else {
    num = c - b;
    den = a;
  }
  
  // Simplify fraction
  const gcd = (x: number, y: number): number => y === 0 ? Math.abs(x) : gcd(y, x % y);
  const divisor = gcd(num, den);
  
  let simpNum = num / divisor;
  let simpDen = den / divisor;
  
  if (simpDen < 0) {
    simpNum = -simpNum;
    simpDen = -simpDen;
  }

  const answerObj = { type: 'equation', num: simpNum, den: simpDen };

  return {
    question,
    answer: JSON.stringify(answerObj),
    type: 'algebra'
  };
};

const generateYear8AddSubAlgebra = (combo: number = 0): MathProblem => {
  const isLevel3 = combo >= 7;
  const isLevel2 = combo >= 4 && combo < 7;
  const isLevel1 = combo < 4;

  const letters = ['a', 'b', 'x', 'y', 'm', 'n'];
  let baseL1 = letters[Math.floor(Math.random() * letters.length)];
  let baseL2 = baseL1;
  
  if (isLevel2 || (isLevel3 && Math.random() < 0.5)) {
    do {
      baseL2 = letters[Math.floor(Math.random() * letters.length)];
    } while (baseL2 === baseL1);
  }

  let var1 = baseL1;
  let var2 = baseL1; // for like terms
  let var3 = baseL2; // for the unlike term

  if (isLevel3) {
    // Generate complex bases like a^2b and ba^2
    const complexBases = [
      ['a^2b', 'ba^2'],
      ['ab^2', 'b^2a'],
      ['x^2y', 'yx^2'],
      ['xy^2', 'y^2x'],
      ['m^2n', 'nm^2'],
      ['mn^2', 'n^2m']
    ];
    const pair = complexBases[Math.floor(Math.random() * complexBases.length)];
    var1 = pair[0];
    var2 = pair[1]; // var1 and var2 are like terms!
    var3 = pair[Math.random() < 0.5 ? 0 : 1].replace('^2', '^3'); // just some different term if 3 terms are used
  }

  const isThreeTerms = isLevel2 || (isLevel3 && Math.random() < 0.5);

  let a = 0, b = 0, c = 0;

  const generateParams = () => {
    a = Math.floor(Math.random() * 9) + 1;
    if (Math.random() < 0.3) a = -a; 
    b = Math.floor(Math.random() * 9) + 1;
    if (Math.random() < 0.5) b = -b;

    c = 0;
    if (isThreeTerms) {
      c = Math.floor(Math.random() * 9) + 1;
      if (Math.random() < 0.5) c = -c;
    }
  };

  generateParams();
  let valid = false;

  while (!valid) {
    // We want the resulting simplified coefficients for the "like" terms to not be 0 in level 1, usually.
    // Let's just make sure the final sum of like terms is not 0 for a more interesting answer.
    let coef1 = a + b; // They are always like terms!
    let coef2 = isThreeTerms ? c : 0; // The unlike term

    if (isLevel1) {
      if (coef1 > 0) valid = true;
    } else if (isLevel2) {
      if (coef1 !== 0 || coef2 !== 0) valid = true;
    } else {
      if (coef1 !== 0 || coef2 !== 0) valid = true;
    }

    if (!valid) generateParams();
  }

  const formatTerm = (coef: number, isFirst: boolean, letter: string) => {
    if (coef === 0) return '';
    let str = '';
    if (coef < 0) {
      str += isFirst ? '-' : ' - ';
    } else if (!isFirst) {
      str += ' + ';
    }
    const absCoef = Math.abs(coef);
    if (absCoef !== 1) str += absCoef;
    str += letter;
    return str;
  };

  // randomize order of the three terms if applicable
  let termsArr = [
    { coef: a, letter: var1 },
    { coef: b, letter: var2 }
  ];
  if (isThreeTerms) {
    termsArr.push({ coef: c, letter: var3 });
  }

  // Shuffle terms so the like terms aren't always adjacent
  for (let i = termsArr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [termsArr[i], termsArr[j]] = [termsArr[j], termsArr[i]];
  }

  let q = '';
  for (let i = 0; i < termsArr.length; i++) {
     q += formatTerm(termsArr[i].coef, i === 0, termsArr[i].letter);
  }

  const answerTerms: Record<string, number> = {};
  
  // Need to use the canonical form (sorted) for answer terms because ActiveGame might map them differently?
  // Wait, my regex matching canonicalizes them! `varStrMapped = varParts.sort().join('');`
  // So I should canonicalize them here as well.
  const canonicalize = (v: string) => {
      const parts = [...v.matchAll(/[a-z](?:\^\d+)?/gi)].map(match => match[0].toLowerCase());
      return parts.sort().join('');
  };

  for (const t of termsArr) {
      const canon = canonicalize(t.letter);
      if (!answerTerms[canon]) answerTerms[canon] = 0;
      answerTerms[canon] += t.coef;
  }

  for (const k in answerTerms) {
    if (answerTerms[k] === 0) delete answerTerms[k];
  }

  return {
    question: q,
    answer: JSON.stringify({ type: 'multivar', terms: answerTerms }),
    type: 'algebra'
  };
};

const generateYear8MultDivAlgebra = (combo: number = 0): MathProblem => {
  const letters = ['a', 'b', 'x', 'y', 'm', 'n'];
  const l1 = letters[Math.floor(Math.random() * letters.length)];
  let l2 = letters[Math.floor(Math.random() * letters.length)];
  while (l2 === l1) {
    l2 = letters[Math.floor(Math.random() * letters.length)];
  }

  const isMult = Math.random() < 0.5;
  const isHard = combo > 3; // "next level"

  let a = Math.floor(Math.random() * 8) + 2; 
  let b = Math.floor(Math.random() * 8) + 2; 

  let p1_1 = 1, p1_2 = 1, p2_1 = 0, p2_2 = 0;
  let ans_p1 = 2, ans_p2 = 0;

  if (isHard) {
    if (isMult) {
      ans_p1 = Math.floor(Math.random() * 8) + 2; // 2 to 9
      p1_1 = Math.floor(Math.random() * (ans_p1)) + 1; // 1 to ans_p1
      p1_2 = ans_p1 - p1_1;
      
      ans_p2 = Math.floor(Math.random() * 8) + 2; // 2 to 9
      p2_1 = Math.floor(Math.random() * (ans_p2)) + 1; 
      p2_2 = ans_p2 - p2_1;
    } else {
      // division: ans_p1 = p1_1 - p1_2 >= 1 => p1_1 = ans_p1 + p1_2
      ans_p1 = Math.floor(Math.random() * 9) + 1; // 1 to 9
      // max power 10
      p1_2 = Math.floor(Math.random() * (10 - ans_p1)) + 1; // >=1, so p1_1 = ans_p1 + p1_2 <= 10
      p1_1 = ans_p1 + p1_2;

      ans_p2 = Math.floor(Math.random() * 9) + 1; // 1 to 9
      p2_2 = Math.floor(Math.random() * (10 - ans_p2)) + 1;
      p2_1 = ans_p2 + p2_2;
    }
  } else {
    // "level 1" basic style, allow powers up to 5
    if (isMult) {
      p1_1 = Math.floor(Math.random() * 5) + 1; // 1 to 5
      p1_2 = 0;
      p2_1 = 0;
      p2_2 = Math.floor(Math.random() * 5) + 1; // 1 to 5
    } else {
      p1_1 = Math.floor(Math.random() * 4) + 2; // 2 to 5
      p1_2 = Math.floor(Math.random() * (p1_1 - 1)) + 1; // 1 to p1_1 - 1
      p2_1 = 0;
      p2_2 = 0;
    }
  }

  const formatTermLatex = (c: number, power1: number, power2: number, let1: string, let2: string, omit1: boolean) => {
    let str = (omit1 && c === 1) ? '' : c.toString();
    if (power1 === 1) str += let1;
    else if (power1 > 1) str += `${let1}^{${power1}}`;
    if (power2 === 1) str += let2;
    else if (power2 > 1) str += `${let2}^{${power2}}`;
    if (str === '') return '1';
    return str;
  };

  const formatTermString = (c: number, power1: number, power2: number, let1: string, let2: string, omit1: boolean) => {
    let str = (omit1 && c === 1) ? '' : c.toString();
    
    // Sort variables alphabetically if both exist
    let vars = [];
    if (power1 === 1) vars.push({l: let1, s: let1});
    else if (power1 > 1) vars.push({l: let1, s: `${let1}^${power1}`});
    if (power2 === 1) vars.push({l: let2, s: let2});
    else if (power2 > 1) vars.push({l: let2, s: `${let2}^${power2}`});
    
    vars.sort((vA, vB) => vA.l.localeCompare(vB.l));
    str += vars.map(v => v.s).join('');

    if (str === '') return '1';
    return str;
  };

  if (isMult) {
    const qLabel = `${formatTermLatex(a, p1_1, p2_1, l1, l2, true)} \\times ${formatTermLatex(b, p1_2, p2_2, l1, l2, true)}`;
    const ansVarsStr = formatTermString(1, p1_1 + p1_2, p2_1 + p2_2, l1, l2, true);
    
    // MultiVar uses object format
    const answerTerms: Record<string, number> = {};
    answerTerms[ansVarsStr === '1' ? 'constant' : ansVarsStr] = a * b;
    return {
      question: qLabel,
      answer: JSON.stringify({ type: 'multivar', terms: answerTerms }),
      type: 'algebra'
    };
  } else {
    // division
    let num = a;
    let den = Math.floor(Math.random() * 8) + 2; 

    // Level 1 logic for coefficient if not hard
    if (!isHard) {
      num = Math.floor(Math.random() * 10) + 1;
      den = Math.floor(Math.random() * 10) + 1;
      if (num === den) den += 1;
    }
    
    const gcd = (x: number, y: number): number => y === 0 ? Math.abs(x) : gcd(y, x % y);
    const div = gcd(num, den);
    const simpNum = num / div;
    const simpDen = den / div;

    const numTerm = formatTermLatex(num, p1_1, p2_1, l1, l2, true);
    const denTerm = formatTermLatex(den, p1_2, p2_2, l1, l2, true);

    const q = `\\frac{${numTerm}}{${denTerm}}`;
    
    // compute powers
    let res_p1 = p1_1 - p1_2;
    let res_p2 = p2_1 - p2_2;
    const ansVarsConf = formatTermString(1, res_p1, res_p2, l1, l2, true);

    let ansStr = '';
    if (simpDen === 1) {
      ansStr = simpNum === 1 ? (ansVarsConf === '1' ? '1' : ansVarsConf) : `${simpNum}${ansVarsConf}`;
    } else {
      if (simpNum === 1) {
        ansStr = `${ansVarsConf === '1' ? '1' : ansVarsConf}/${simpDen}`;
      } else {
        ansStr = `${simpNum}${ansVarsConf}/${simpDen}`;
      }
    }
    
    return {
      question: q,
      answer: JSON.stringify({ isDiv: true, str: ansStr }),
      type: 'algebra'
    };
  }
};

const generateYear8Factorising = (): MathProblem => {
  const letters = ['a', 'b', 'x', 'y', 'm', 'n'];
  let l1 = letters[Math.floor(Math.random() * letters.length)];
  const a = Math.floor(Math.random() * 5) + 2;
  let b = Math.floor(Math.random() * 4) + 1;
  let c = Math.floor(Math.random() * 9) + 1;
  const gcd = (x: number, y: number): number => y === 0 ? Math.abs(x) : gcd(y, x % y);
  while (gcd(b, c) > 1) c++;
  if (Math.random() < 0.5) c = -c;

  const termX = a * b;
  const termC = a * c;

  let q = `${termX === 1 ? '' : termX}${l1} ${termC < 0 ? '-' : '+'} ${Math.abs(termC)}`;
  const bStr = b === 1 ? '' : b;
  const cleanAns = `${a}(${bStr}${l1}${c<0?'-':'+'}${Math.abs(c)})`;

  return {
    question: q,
    answer: JSON.stringify({ type: 'factorise', str: cleanAns, termX, termC, letter: l1, a, b, c }),
    type: 'algebra'
  };
};

const generateYear8Expanding = (combo: number = 0): MathProblem => {
  const letters = ['a', 'b', 'x', 'y', 'm', 'n'];
  let l1 = letters[Math.floor(Math.random() * letters.length)];
  let a = Math.floor(Math.random() * 5) + 2; 
  let b = Math.floor(Math.random() * 4) + 1;
  let c = Math.floor(Math.random() * 9) + 1;

  if (combo >= 3) {
    if (Math.random() < 0.5) a = -a;
    if (Math.random() < 0.5) c = -c;
  }

  const bStr = b === 1 ? '' : b;
  const cStr = c < 0 ? `- ${Math.abs(c)}` : `+ ${c}`;
  const q = `${a}(${bStr}${l1} ${cStr})`;

  const termX = a * b;
  const termC = a * c;
  
  const terms: Record<string, number> = {};
  terms[l1] = termX;
  if (termC !== 0) terms['constant'] = termC;

  return {
    question: q,
    answer: JSON.stringify({ type: 'multivar', terms: terms }),
    type: 'algebra'
  };
};

const generateDOTS = (): MathProblem => {
  const letters = ['x', 'y', 'a', 'b', 'm', 'n'];
  const l1 = letters[Math.floor(Math.random() * letters.length)];
  let a = Math.floor(Math.random() * 5) + 1; // 1 to 5
  let b = Math.floor(Math.random() * 10) + 1; // 1 to 10
  
  const gcd = (x: number, y: number): number => y === 0 ? Math.abs(x) : gcd(y, x % y);
  while (gcd(a, b) > 1) {
    b = Math.floor(Math.random() * 10) + 1;
  }
  
  const a2 = a * a;
  const b2 = b * b;

  const aStr = a2 === 1 ? '' : a2;
  const q = `${aStr}${l1}^2 - ${b2}`;

  return {
    question: q,
    answer: JSON.stringify({ type: 'dots', a, b, letter: l1 }),
    type: 'algebra'
  };
};

const generateMonicQuadratic = (): MathProblem => {
  const letters = ['x', 'y', 'a', 'm'];
  const l1 = letters[Math.floor(Math.random() * letters.length)];
  let p = Math.floor(Math.random() * 10) - 5; 
  let q = Math.floor(Math.random() * 10) - 5;
  if (p === 0) p = 2;
  if (q === 0) q = -3;
  
  const b = p + q;
  const c = p * q;

  let bStr = '';
  if (b === 1) bStr = `+ ${l1}`;
  else if (b === -1) bStr = `- ${l1}`;
  else if (b > 0) bStr = `+ ${b}${l1}`;
  else if (b < 0) bStr = `- ${Math.abs(b)}${l1}`;

  let cStr = '';
  if (c > 0) cStr = `+ ${c}`;
  else if (c < 0) cStr = `- ${Math.abs(c)}`;

  const question = `${l1}^2 ${bStr} ${cStr}`;

  return {
    question,
    answer: JSON.stringify({ type: 'monic_quadratic', p, q, letter: l1 }),
    type: 'algebra'
  };
};

/** The answer the student types, e.g. (x+3)^2-5 or (x-5/2)^2+3/4. */
export const completingSquareAnswer = (ans: { b: number; c?: number; letter: string }): string => {
  const c = ans.c || 0;
  if (ans.b % 2 === 0) {
    const h = ans.b / 2;
    const k = c - h * h;
    return `(${ans.letter}${h > 0 ? '+' : ''}${h})^2${k > 0 ? '+' + k : k < 0 ? '-' + -k : ''}`;
  }
  const top = 4 * c - ans.b * ans.b; // odd, so never 0 and never cancels with 4
  return `(${ans.letter}${ans.b > 0 ? '+' : '-'}${Math.abs(ans.b)}/2)^2${top > 0 ? '+' : '-'}${Math.abs(top)}/4`;
};

const generateCompletingSquare = (): MathProblem => {
  const letters = ['x', 'y', 'a', 'm'];
  const l1 = letters[Math.floor(Math.random() * letters.length)];

  let b = 0;
  while (b === 0) b = Math.floor(Math.random() * 21) - 10; // -10 to 10
  // Half the questions add a constant: x^2 + bx + c.
  let c = 0;
  if (Math.random() < 0.5) while (c === 0) c = Math.floor(Math.random() * 25) - 12; // -12 to 12

  let bStr = '';
  if (b === 1) bStr = `+ ${l1}`;
  else if (b === -1) bStr = `- ${l1}`;
  else if (b > 0) bStr = `+ ${b}${l1}`;
  else bStr = `- ${Math.abs(b)}${l1}`;
  const cStr = c > 0 ? ` + ${c}` : c < 0 ? ` - ${-c}` : '';

  return {
    question: `${l1}^2 ${bStr}${cStr}`,
    answer: JSON.stringify({ type: 'completing_square', b, c, letter: l1 }),
    type: 'algebra'
  };
};

export const generateProblem = (mode: GameMode, options?: { forceQuadrant1?: boolean, combo?: number }): MathProblem => {
  let problem: MathProblem;

  if (mode === GameMode.TWO_STEP_EQUATIONS) {
    problem = generateTwoStepEquationsProblem();
  } else if (mode === GameMode.YEAR8_ADD_SUB_ALGEBRA) {
    problem = generateYear8AddSubAlgebra(options?.combo || 0);
  } else if (mode === GameMode.YEAR8_MULT_DIV_ALGEBRA) {
    problem = generateYear8MultDivAlgebra(options?.combo || 0);
  } else if (mode === GameMode.YEAR8_FACTORISING) {
    problem = generateYear8Factorising();
  } else if (mode === GameMode.SEAL8_FACTORISE_DOTS) {
    problem = generateDOTS();
  } else if (mode === GameMode.SEAL8_FACTORISE_MONIC) {
    problem = generateMonicQuadratic();
  } else if (mode === GameMode.SEAL8_COMPLETING_SQUARE) {
    problem = generateCompletingSquare();
  } else if (mode === GameMode.YEAR8_EXPANDING) {
    problem = generateYear8Expanding(options?.combo || 0);
  } else if (mode === GameMode.EXPANDING_NEGATIVES) {
    problem = generateExpandingNegativesProblem();
  } else if (mode === GameMode.SIMPLIFY_SURDS) {
    problem = generateSurdsProblem(options?.combo || 0);
  } else if (mode === GameMode.SIG_FIGS_SCI_NOTATION) {
    problem = generateSigFigsProblem(options?.combo || 0);
  } else if (mode === GameMode.INDEX_LAWS) {
    problem = generateIndexLawsProblem();
  } else if (mode === GameMode.METHODS_GRAPHS) {
    problem = generateGraphProblem();
  } else if (mode === GameMode.METHODS_DERIVATIVES || mode === GameMode.METHODS_ANTIDERIVATIVES || mode === GameMode.METHODS_MIXED_CALCULUS) {
    problem = generateCalculusProblem(mode);
  } else if (mode === GameMode.YEAR12_MAXIMAL_DOMAIN || mode === GameMode.YEAR12_RANGE) {
    problem = generateDomainRangeProblem(mode);
  } else if (mode === GameMode.METHODS_SAMPLE_PROPORTIONS || mode === GameMode.METHODS_MARGIN_STEPS) {
    problem = generateSampleProportionsProblem(mode);
  } else if (mode === GameMode.METHODS_NORMAL_SYMMETRY) {
    problem = generateNormalSymmetryProblem();
  } else if (mode === GameMode.METHODS_TRIG_EQUATIONS) {
    problem = generateTrigEquationsProblem();
  } else if (mode === GameMode.METHODS_PROBABILITY) {
    problem = generateBinomialProbabilityProblem();
  } else if (mode === GameMode.INVERSE_TRIG_EXACT_VALUES) {
    problem = generateInverseTrigProblem();
  } else if (mode === GameMode.TRIG_EXACT_VALUES) {
    if (options?.forceQuadrant1) {
      problem = generateTrigProblem(true);
    } else {
      problem = generateTrigProblem(false);
    }
  } else {
    let a: number, b: number, answer: number, question: string;
    let activeMode: GameMode = mode;

    if (mode === GameMode.MIXED) {
      const modes = [GameMode.ADDITION, GameMode.SUBTRACTION, GameMode.MULTIPLICATION, GameMode.DIVISION];
      activeMode = modes[Math.floor(Math.random() * modes.length)];
    }

    switch (activeMode) {
      case GameMode.ADDITION:
        a = Math.floor(Math.random() * 12) + 1;
        b = Math.floor(Math.random() * 12) + 1;
        answer = a + b;
        question = `${a} + ${b}`;
        break;

      case GameMode.SUBTRACTION:
        a = Math.floor(Math.random() * 20) + 5;
        b = Math.floor(Math.random() * (a - 1)) + 1;
        answer = a - b;
        question = `${a} - ${b}`;
        break;

      case GameMode.MULTIPLICATION:
        a = Math.floor(Math.random() * 12) + 1;
        b = Math.floor(Math.random() * 12) + 1;
        answer = a * b;
        question = `${a} × ${b}`;
        break;

      case GameMode.DIVISION:
        answer = Math.floor(Math.random() * 12) + 1;
        b = Math.floor(Math.random() * 11) + 2;
        a = answer * b;
        question = `${a} ÷ ${b}`;
        break;

      case GameMode.ADD_SUB_NEGATIVES:
        a = Math.floor(Math.random() * 21) - 10;
        b = Math.floor(Math.random() * 21) - 10;
        if (Math.random() < 0.5) {
          answer = a + b;
          question = `${a} + ${b < 0 ? `(${b})` : b}`;
        } else {
          answer = a - b;
          question = `${a} - ${b < 0 ? `(${b})` : b}`;
        }
        break;

      case GameMode.MULT_DIV_NEGATIVES:
        if (Math.random() < 0.5) {
          a = Math.floor(Math.random() * 25) - 12;
          b = Math.floor(Math.random() * 25) - 12;
          answer = a * b;
          question = `${a} × ${b < 0 ? `(${b})` : b}`;
        } else {
          answer = Math.floor(Math.random() * 25) - 12;
          if (answer === 0) answer = 1;
          b = Math.floor(Math.random() * 25) - 12;
          if (b === 0) b = 1;
          a = answer * b;
          question = `${a} ÷ ${b < 0 ? `(${b})` : b}`;
        }
        break;

      default:
        problem = { question: '?', answer: 0, type: 'arithmetic' };
        break;
    }
    
    if (!problem) {
        problem = { question, answer: answer!, type: 'arithmetic' };
    }
  }

  return { ...problem, mode };
};