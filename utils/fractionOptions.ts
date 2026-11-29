// Four multiple-choice options for an answer that is a fraction between 0 and 1.
// Wrong answers are compared by value, so 2/10 and 1/5 never appear together
// and no wrong answer equals the right one. Every option is in lowest terms.
// If the listed slips give fewer than three different values, nearby
// fractions with the same denominator fill the gaps.

type Frac = [number, number];

const gcd = (a: number, b: number): number => {
  a = Math.abs(a); b = Math.abs(b);
  while (b) { const t = b; b = a % b; a = t; }
  return a;
};

export const fracLatex = ([n, d]: Frac): string => {
  const g = gcd(n, d) || 1;
  const sn = n / g, sd = d / g;
  return sd === 1 ? `${sn}` : `\\frac{${sn}}{${sd}}`;
};

const shuffle = <T,>(arr: T[]): T[] => {
  const res = [...arr];
  for (let i = res.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [res[i], res[j]] = [res[j], res[i]];
  }
  return res;
};

export const fractionOptions = (correct: Frac, slips: Frac[], prefix = ''): { options: string[]; answer: string } => {
  const chosen: Frac[] = [correct];
  const fits = ([n, d]: Frac) => d > 0 && n > 0 && n < d && !chosen.some(([cn, cd]) => cn * d === n * cd);
  for (const s of slips) if (chosen.length < 4 && fits(s)) chosen.push(s);
  // Nearby fractions: same denominator first, then a finer one.
  for (let den = correct[1]; chosen.length < 4; den *= 2) {
    const centre = Math.round(correct[0] * den / correct[1]);
    for (let k = 1; k < den && chosen.length < 4; k++) {
      for (const n of [centre + k, centre - k]) if (chosen.length < 4 && fits([n, den])) chosen.push([n, den]);
    }
  }
  const strs = chosen.map(f => prefix + fracLatex(f));
  const options = shuffle(strs);
  return { options, answer: options.indexOf(strs[0]).toString() };
};
