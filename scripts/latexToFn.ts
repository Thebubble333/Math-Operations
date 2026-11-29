/* Turns the LaTeX the Methods pages show into a JavaScript function of x,
 * so the tests can work out answers a second, separate way.
 * Handles \frac, \sqrt, e^{}, \log_e, \sin/\cos/\tan, \pi, powers,
 * implicit multiplication and a leading minus sign. */
export function latexToFn(latex: string): (x: number) => number {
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
      else if (src.startsWith('\\pi', i)) { out += 'Math.PI'; i += 3; }
      else if (src.startsWith('\\left', i)) { i += 5; }
      else if (src.startsWith('\\right', i)) { i += 6; }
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

/** The number a LaTeX value stands for, e.g. "-\frac{\sqrt{3}}{2}" or "\frac{2\pi}{3}". */
export const latexValue = (latex: string): number => latexToFn(latex)(0);
