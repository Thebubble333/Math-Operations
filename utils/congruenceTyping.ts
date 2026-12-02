/* ----------------------------------------------------------------------------
 * Typing logic for the 9 SEAL congruence pages (no React in here, so it can be
 * tested on its own: see scripts/test-congruence-typing.mjs).
 *
 * Students only type symbols. Keys flow into the current part of the answer
 * without choosing a box:
 *   - a key that can never be right (a letter that is not a vertex, a letter
 *     already used) is rejected at once: flash red, nothing typed;
 *   - a part is checked the moment it is complete (3 mapping letters, 3 test
 *     letters, both sides of a pair...);
 *   - if it is wrong only the wrong part is cleared, and a one-line message is
 *     shown only for a named misconception (e.g. ASA, a shared corner moved).
 * Parts are never cut short when finishing them IS the misconception
 * (e.g. typing ASA in full).
 * -------------------------------------------------------------------------- */
import CB, { CBQuestion } from './congruenceBank';

export type Stage = 'left' | 'right' | 'reason' | 'done';
export type Tag = 'S' | 'A' | 'R' | 'H';
export interface Row {
  left: string; right: string; reason: string; stage: Stage;
  prefilled: boolean;
  kind: 'S' | 'A' | null;      // what the student is writing: side or angle (null = not known yet)
  engineKind: string | null;   // kind passed to the checker (S, A, R, H, or null = infer)
  tag?: Tag;                   // proof rows: the letter of the test this row stands for (fixes side or angle)
  key?: string;                // proof rows: the pair this row holds, once it is done
}
export interface MappingPart { kind: 'mapping'; rows: string[]; choices: string[]; vals: string[]; locked: boolean[]; done: boolean; proposed?: Record<string, string> }
export interface LettersPart { kind: 'letters'; prefix: string; choices: string[]; vals: string[]; locked: boolean[]; done: boolean }
export interface TestPart { kind: 'test'; allowNone: boolean; buf: string; done: boolean }
/** Multiple choice: click an option or press 1-4. A wrong option is greyed out. */
export interface ChoosePart { kind: 'choose'; options: string[]; out: string[]; picked: string; done: boolean }
export interface PairsPart {
  kind: 'pairs'; rows: Row[]; askReasons: boolean; done: boolean; order: number[];
  test?: string;               // proof parts: the test chosen, which sets the rows (S, A, S...)
  prefillLeft?: boolean;       // proof parts: give the first half of each pair
}
export interface FactPart { kind: 'fact'; row: Row; expect: 'side' | 'angle'; done: boolean }
export type Part = MappingPart | LettersPart | TestPart | ChoosePart | PairsPart | FactPart;

export interface TypingState {
  parts: Part[];
  cur: number;            // index of the part being typed
  misses: number[];       // wrong attempts per part
  message: string;        // one-line message (named misconceptions only)
  reveal: string;         // answer for the current part, shown after 3 misses
  solved: boolean;
  wrongCount: number;     // wrong attempts this question
  flash: number;          // bumps on every reject/wrong, so the page can shake
  flashKind: 'reject' | 'wrong' | 'good' | null;
}
export type PressEvent = 'none' | 'typed' | 'reject' | 'wrong' | 'part' | 'solved';
export interface PressResult { state: TypingState; event: PressEvent; code?: string }

export const REVEAL_AFTER = 3;

/** One key per reason. C becomes "common side" or "common angle" from the row. */
export const REASON_KEYS: { key: string; label: string }[] = [
  { key: 'G', label: 'Given' },
  { key: 'C', label: 'Common side / angle' },
  { key: 'V', label: 'Vertically opposite' },
  { key: 'A', label: 'Alternate (parallel)' },
  { key: 'R', label: 'Right angle' },
];
const REASON_TEXT: Record<string, string> = {
  given: 'Given', 'common-side': 'Common side', 'common-angle': 'Common angle', 'vert-opp': 'Vert. opp.',
  alternate: 'Alternate', 'right-given': 'Right angle',
};
export const reasonText = (r: string) => REASON_TEXT[r] || '';
function reasonFromKey(k: string, row: Row): string | null {
  if (k === 'G') return 'given';
  if (k === 'C') return row.kind === 'S' ? 'common-side' : 'common-angle';
  if (k === 'V') return 'vert-opp';
  if (k === 'A') return 'alternate';
  if (k === 'R') return 'right-given';
  return null;
}

/** Misconceptions that earn a one-line message. Everything else is just a red flash. */
const NAMED = new Set([
  'from-same-triangle', 'shared-should-stay', 'shared-should-swap', 'shared-swapped', 'alphabetical',
  'letters-order', 'true-but-not-marked', 'ambiguous-angle', 'same-triangle', 'type-mismatch', 'duplicate',
  'asa', 'ssa', 'aaa', 'already-marked', 'other-test', 'test-order', 'none-wrong', 'not-enough', 'rhs-sas',
  'not-right-angle', 'not-hypotenuse', 'proves-other', 'mapping-order', 'aas-order',
]);

// ---------------------------------------------------------------- building
const emptyRow = (prefill?: { left: string | null; kind: string }): Row => {
  if (prefill && prefill.left) {
    const left = prefill.left.replace('∠', '');
    const k = prefill.kind === 'A' || prefill.kind === 'R' ? 'A' : 'S';
    return { left, right: '', reason: '', stage: 'right', prefilled: true, kind: k, engineKind: prefill.kind };
  }
  return { left: '', right: '', reason: '', stage: 'left', prefilled: false, kind: null, engineKind: null };
};

function mappingPart(spec: any, q: CBQuestion): MappingPart {
  return { kind: 'mapping', rows: spec.rows, choices: spec.choices, vals: spec.rows.map(() => ''), locked: spec.rows.map(() => false), done: false,
    proposed: q.type === 'map-fix' ? (q as any).proposed : undefined };
}
function pairsPart(spec: any): PairsPart {
  return { kind: 'pairs', rows: spec.rows.map((r: any) => emptyRow(r.left ? r : undefined)), askReasons: !!spec.askReasons, done: false, order: [] };
}
function testPart(options: { value: string }[]): TestPart {
  return { kind: 'test', allowNone: options.some(o => o.value === 'NONE'), buf: '', done: false };
}

export function createTyping(q: CBQuestion): TypingState {
  const inp = q.input;
  let parts: Part[] = [];
  if (inp.kind === 'mapping') parts = [mappingPart(inp, q)];
  else if (inp.kind === 'letters') parts = [{ kind: 'letters', prefix: inp.prefix, choices: inp.choices, vals: ['', '', ''], locked: [false, false, false], done: false }];
  else if (inp.kind === 'test') parts = [testPart(inp.options)];
  else if (inp.kind === 'pairs') parts = inp.askTest === false ? [pairsPart(inp)] : [pairsPart(inp), testPart(inp.options)];
  else if (inp.kind === 'fact') {
    const expect = inp.expect === 'angle' ? 'angle' : 'side';
    const row = emptyRow(); row.engineKind = q.answer.pair.kind;
    parts = [{ kind: 'fact', row, expect, done: false }];
  } else if (inp.kind === 'steps') parts = [mappingPart(inp.steps[0], q), pairsPart(inp.steps[1]), testPart(inp.steps[2].options)];
  else if (inp.kind === 'proof') parts = [
    mappingPart(inp.mapping, q),
    { kind: 'choose', options: inp.options, out: [], picked: '', done: false },
    { kind: 'pairs', rows: [], askReasons: !!inp.askReasons, done: false, order: [], prefillLeft: !!inp.prefillLeft },
  ];
  return { parts, cur: 0, misses: parts.map(() => 0), message: '', reveal: '', solved: false, wrongCount: 0, flash: 0, flashKind: null };
}

// ---------------------------------------------------------------- helpers
const clone = (s: TypingState): TypingState => JSON.parse(JSON.stringify(s));
export const figureLetters = (q: CBQuestion): string[] => Object.keys(q.figure.points).sort();

const reject = (s: TypingState, msg = ''): PressResult => {
  s.flash++; s.flashKind = 'reject'; if (msg) s.message = msg; return { state: s, event: 'reject' };
};
function wrong(s: TypingState, q: CBQuestion, code: string, msg?: string): PressResult {
  s.flash++; s.flashKind = 'wrong'; s.wrongCount++;
  s.misses[s.cur]++;
  s.message = msg && NAMED.has(code) ? oneLine(msg) : '';
  if (s.misses[s.cur] >= REVEAL_AFTER && !s.reveal) s.reveal = revealText(q, s.parts[s.cur]);
  return { state: s, event: 'wrong', code };
}
function partDone(s: TypingState): PressResult {
  s.parts[s.cur].done = true; s.message = ''; s.reveal = '';
  s.flash++; s.flashKind = 'good';
  if (s.cur + 1 >= s.parts.length) { s.solved = true; return { state: s, event: 'solved' }; }
  s.cur++;
  return { state: s, event: 'part' };
}
/** Keep messages to one line: the first sentence (or two short ones). */
function oneLine(m: string): string {
  const parts = m.split(/(?<=\.)\s+/);
  return parts[0].length < 60 && parts[1] ? parts[0] + ' ' + parts[1] : parts[0];
}

export function revealText(q: CBQuestion, p: Part): string {
  if (p.kind === 'mapping') return p.rows.map(l => `${l} ↦ ${q.answer.mapping[l]}`).join(',  ');
  if (p.kind === 'letters') return `${p.prefix}${q.answer.letters}`;
  if (p.kind === 'test') return q.answer.test === 'NONE' ? 'N (not enough information)' : q.answer.test;
  if (p.kind === 'choose') return q.answer.test;
  if (p.kind === 'pairs' && p.test) {
    const i = curRowIndex(p), f = i < 0 ? null : proofPlan(q, p)?.[i];
    if (!f) return '';
    return `${f.left} = ${f.right}${p.askReasons ? ` (${f.reasonText})` : ''}`;
  }
  if (p.kind === 'pairs') return q.facts.map((f: any) => `${f.left} = ${f.right}${p.askReasons ? ` (${f.reasonText})` : ''}`).join(';  ');
  const a = q.answer.accept[0];
  return `${a.left} = ${a.right}`;
}

// ---------------------------------------------------------------- the current row of a pairs/fact part
function curRowIndex(p: PairsPart): number { return p.rows.findIndex(r => r.stage !== 'done'); }
export function currentRow(s: TypingState): { row: Row; index: number } | null {
  const p = s.parts[s.cur];
  if (!p || p.done) return null;
  if (p.kind === 'fact') return { row: p.row, index: 0 };
  if (p.kind === 'pairs') { const i = curRowIndex(p); return i < 0 ? null : { row: p.rows[i], index: i }; }
  return null;
}
const rowResp = (r: Row, withReason: boolean) => ({ left: r.left, right: r.right, kind: r.engineKind, reason: withReason && r.reason ? r.reason : undefined });
const clearRow = (r: Row) => {
  r.right = ''; r.reason = ''; delete r.key;
  if (r.prefilled) { r.stage = 'right'; return; }
  r.left = ''; r.stage = 'left';
  if (!r.tag) r.kind = null;
};

// ---------------------------------------------------------------- proof rows (one per letter of the test)
export const testTags = (test: string): Tag[] => (test === 'RHS' ? ['R', 'H', 'S'] : test.split('')) as Tag[];
const rightVertex = (q: CBQuestion): string | null => {
  const f = (q.pool || []).find((x: any) => x.kind === 'R');
  return f ? f.leftEl.v : null;
};
/** Can this known pair go in a row for this letter of the test? */
function fits(tag: Tag, f: any, rv: string | null): boolean {
  if (tag === 'R') return f.kind === 'R';
  if (tag === 'A') return f.leftEl.t === 'angle';
  if (tag === 'H') return f.leftEl.t === 'side' && !!rv && !f.leftEl.p.includes(rv);
  return f.leftEl.t === 'side';
}
/** AAS is written angle, angle, side: the side is opposite the FIRST angle (so it does not touch that corner). */
function aasOrderOk(test: string, els: any[]): boolean {
  return test !== 'AAS' || !els[2] || !els[0] || !els[2].p.includes(els[0].v);
}
const keyEl = (k: string) => k.startsWith('S:') ? { t: 'side', p: k.slice(2).split('') } : { t: 'angle', v: k.split(':')[1] };
/** A known pair for every row that keeps the rows already done and proves the chosen test
 *  (the marked pairs first, then anything else that is known). null if the rows done so far can't be finished. */
export function proofPlan(q: CBQuestion, p: PairsPart): any[] | null {
  const rv = rightVertex(q), pool: any[] = q.pool || [];
  const marked = q.facts.map((f: any) => pool.find(x => CB.elKey(x.leftEl) === CB.elKey(f.leftEl)) || f);
  for (const src of [marked, pool]) {
    const out: any[] = [], used = new Set<string>();
    const go = (i: number): boolean => {
      if (i === p.rows.length) return CB.classifyFacts(out.map(f => ({ kind: f.kind, el: f.leftEl }))) === p.test && aasOrderOk(p.test!, out.map(f => f.leftEl));
      const r = p.rows[i];
      for (const f of src) {
        const k = CB.elKey(f.leftEl);
        if (used.has(k) || !fits(r.tag!, f, rv) || (r.key && r.key !== k)) continue;
        used.add(k); out.push(f);
        if (go(i + 1)) return true;
        out.pop(); used.delete(k);
      }
      return false;
    };
    if (go(0)) return out;
  }
  return null;
}
function buildProofRows(q: CBQuestion, p: PairsPart, test: string) {
  p.test = test;
  p.rows = testTags(test).map(t => ({ left: '', right: '', reason: '', stage: 'left' as Stage, prefilled: false,
    kind: (t === 'S' || t === 'H' ? 'S' : 'A') as 'S' | 'A', engineKind: t, tag: t }));
  if (!p.prefillLeft) return;
  const plan = proofPlan(q, p);
  if (plan) p.rows.forEach((r, i) => { r.left = String(plan[i].left).replace('∠', ''); r.prefilled = true; r.stage = 'right'; });
}

/** Typing a letter or "=" into a row. Returns 'complete' when both sides are in. */
function typeIntoRow(s: TypingState, q: CBQuestion, r: Row, key: string, expect: 'side' | 'angle' | null): PressResult | 'complete' {
  const letters = figureLetters(q);
  if (r.stage === 'left') {
    if (key === '=') {
      if (r.tag) return reject(s);   // proof rows know side or angle, so "=" comes by itself
      const n = r.left.length;
      if (n === 0 || (expect === 'side' && n !== 2) || (expect === 'angle' && n === 2)) return reject(s);
      r.kind = n === 2 ? 'S' : 'A'; r.stage = 'right'; return { state: s, event: 'typed' };
    }
    if (!letters.includes(key) || r.left.includes(key)) return reject(s);
    r.left += key;
    const n = r.left.length;
    if (n === 3 || (expect === 'side' && n === 2)) { r.kind = n === 2 ? 'S' : 'A'; r.stage = 'right'; }
    return { state: s, event: 'typed' };
  }
  if (r.stage === 'right') {
    if (key === '=') return r.right.length === 0 ? { state: s, event: 'none' } : reject(s);
    if (!letters.includes(key) || r.right.includes(key)) return reject(s);
    r.right += key;
    return r.right.length === r.left.length ? 'complete' : { state: s, event: 'typed' };
  }
  return reject(s);
}

// ---------------------------------------------------------------- checks when a part (or row) is complete
function checkMappingPart(s: TypingState, q: CBQuestion, p: MappingPart): PressResult {
  const resp: Record<string, string> = {}; p.rows.forEach((l, i) => { resp[l] = p.vals[i]; });
  const r = CB.checkMapping(q, resp);
  if (r.correct) return partDone(s);
  let code: string = r.code, msg = '';
  if (r.code === 'alphabetical' || r.code === 'shared-swapped') msg = r.messages[0];
  else {
    const named = p.rows.map(l => r.rows[l]).find((x: any) => x.status === 'wrong' && NAMED.has(x.code));
    const first = p.rows.map(l => r.rows[l]).find((x: any) => x.status === 'wrong');
    if (named) { code = named.code; msg = named.message; } else if (first) code = code === 'partial' ? first.code : code;
  }
  p.rows.forEach((l, i) => { if (r.rows[l].status === 'correct') p.locked[i] = true; else p.vals[i] = ''; });
  return wrong(s, q, code || 'wrong-vertex', msg);
}

function checkLettersPart(s: TypingState, q: CBQuestion, p: LettersPart): PressResult {
  const r = CB.checkLetters(q, p.vals.join(''));
  if (r.correct) return partDone(s);
  const sameLetters = p.vals.slice().sort().join('') === String(q.answer.letters).split('').sort().join('');
  r.positions.forEach((st: string, i: number) => { if (st === 'correct') p.locked[i] = true; else p.vals[i] = ''; });
  return wrong(s, q, sameLetters ? 'letters-order' : 'wrong-vertex', sameLetters ? r.messages[0] : '');
}

function checkTestPart(s: TypingState, q: CBQuestion, p: TestPart): PressResult {
  const got = p.buf === 'N' ? 'NONE' : p.buf;
  const r = CB.checkTest(q, got);
  if (r.correct) return partDone(s);
  p.buf = '';
  const want = q.answer.test;
  let code = 'wrong-test', msg = '';
  if (got === 'ASA') { code = 'asa'; msg = r.message; }
  else if (got === 'SSA' || got === 'ASS') { code = 'ssa'; msg = r.message; }
  else if (got === 'AAA') { code = 'aaa'; msg = 'AAA is not a test: triangles with equal angles can be different sizes.'; }
  else if (got === 'NONE') { code = 'none-wrong'; msg = 'There is enough information to prove they are congruent.'; }
  else if (want === 'NONE') { code = 'not-enough'; msg = r.message; }
  else if (want === 'SAS' && got === 'RHS' && q.facts.some((f: any) => f.kind === 'R')) { code = 'rhs-sas'; msg = r.message; }
  else if (got.split('').sort().join('') === String(want).split('').sort().join('')) { code = 'test-order'; msg = `We write this test as ${want}.`; }
  return wrong(s, q, code, msg);
}

/** A pairs row has both sides typed: is it one of the known pairs? */
function checkPairsRow(s: TypingState, q: CBQuestion, p: PairsPart, i: number): PressResult {
  const r = p.rows[i];
  const done = p.order.filter(j => j !== i).map(j => rowResp(p.rows[j], false));
  const res = CB.checkPairs(q, { pairs: [...done, rowResp(r, false)], ordered: !!r.tag });
  const rr = res.rows[res.rows.length - 1];
  if (rr.status === 'correct' && r.tag) {
    // the pair is right, but is it the right KIND of pair for this row of the test?
    const pf = (q.pool || []).find((f: any) => CB.elKey(f.leftEl) === rr.key);
    const rv = rightVertex(q);
    const code = r.tag === 'R' && pf?.kind !== 'R' ? 'not-right-angle'
      : r.tag === 'H' && pf && rv && pf.leftEl.p.includes(rv) ? 'not-hypotenuse' : '';
    if (code) {
      clearRow(r);
      return wrong(s, q, code, code === 'not-right-angle' ? 'This row is for the pair of right angles.' : 'The hypotenuse is the side opposite the right angle.');
    }
    r.key = rr.key;
  }
  if (rr.status === 'correct') {
    if (p.askReasons) { r.stage = 'reason'; s.message = ''; return { state: s, event: 'typed' }; }
    return finishRow(s, q, p, i);
  }
  const code = rr.code || rr.status;
  // keep the left side when it is a good element and only the match is wrong
  if (!r.prefilled && (code === 'not-matching' || code === 'mapping-order') && CB.poolHas(q, r.left)) { r.right = ''; r.stage = 'right'; }
  else clearRow(r);
  return wrong(s, q, code, rr.message);
}

function finishRow(s: TypingState, q: CBQuestion, p: PairsPart, i: number): PressResult {
  p.rows[i].stage = 'done';
  p.order = [...p.order.filter(j => j !== i), i];
  s.message = '';
  if (p.test) { s.misses[s.cur] = 0; s.reveal = ''; }   // proof rows: 3 tries per row before the answer shows
  if (p.rows.some(r => r.stage !== 'done')) return { state: s, event: 'typed' };
  if (p.test) return finishProof(s, q, p);
  // all three rows are in: do they prove a test BY POSITION?
  const res = CB.checkPairs(q, { pairs: p.order.map(j => rowResp(p.rows[j], p.askReasons)) });
  if (res.correct) return partDone(s);
  const cls = res.classification;
  let clear = p.order[p.order.length - 1];
  if (cls === 'ASA') clear = p.order.find(j => p.rows[j].kind === 'S') ?? clear;
  if (cls === 'SSA') clear = p.order.find(j => p.rows[j].kind === 'A') ?? clear;
  clearRow(p.rows[clear]);
  p.order = p.order.filter(j => j !== clear);
  const code = cls === 'ASA' ? 'asa' : cls === 'SSA' ? 'ssa' : cls === 'AAA' ? 'aaa' : 'wrong-test';
  return wrong(s, q, code, res.messages[0]);
}

/** All rows of a proof are in: do they prove the chosen test BY POSITION? If not, clear the row at fault. */
function finishProof(s: TypingState, q: CBQuestion, p: PairsPart): PressResult {
  const res = CB.checkPairs(q, { pairs: p.rows.map(r => rowResp(r, p.askReasons)), test: p.test, ordered: true });
  if (res.correct && aasOrderOk(p.test!, p.rows.map(r => keyEl(r.key || '')))) return partDone(s);
  if (res.correct) {
    // AAS with the side opposite the second angle: clear the side, or else the two angles (keeping the side)
    const finishable = (js: number[]) => { const t: PairsPart = JSON.parse(JSON.stringify(p)); js.forEach(j => clearRow(t.rows[j])); return proofPlan(q, t) !== null; };
    const toClear = [[2], [0, 1]].find(js => js.every(j => !p.rows[j].prefilled) && finishable(js)) || [0, 1, 2];
    toClear.forEach(j => clearRow(p.rows[j]));
    p.order = p.order.filter(j => !toClear.includes(j));
    return wrong(s, q, 'aas-order', 'In AAS the side must be opposite the first angle.');
  }
  const cls: string = res.classification || '';
  const idx = p.rows.map((_, j) => j);
  const sideRows = idx.filter(j => p.rows[j].kind === 'S'), angleRows = idx.filter(j => p.rows[j].kind === 'A');
  let first: number[] = [];
  if (cls === 'ASA') first = sideRows;                       // the side sits between the angles
  else if (p.test === 'SAS') {                               // the angle is not between the sides
    const v = (p.rows[angleRows[0]].key || '').split(':')[1];
    first = [...sideRows.filter(j => !(p.rows[j].key || '').slice(2).includes(v)), ...angleRows];
  }
  const tryOrder = [...first, ...p.order.slice().reverse()].filter((j, k, a) => a.indexOf(j) === k && !p.rows[j].prefilled);
  // clear the first row that leaves something that can still be finished; if none, start the rows again
  let clear = tryOrder.find(j => {
    const t: PairsPart = JSON.parse(JSON.stringify(p));
    clearRow(t.rows[j]);
    return proofPlan(q, t) !== null;
  });
  const toClear = clear !== undefined ? [clear] : idx;
  toClear.forEach(j => clearRow(p.rows[j]));
  p.order = p.order.filter(j => !toClear.includes(j));
  const code = cls === 'ASA' ? 'asa' : cls === 'SSA' ? 'ssa' : cls === 'AAA' ? 'aaa' : CB.VALID_TESTS.includes(cls) ? 'proves-other' : 'wrong-test';
  return wrong(s, q, code, res.messages[0]);
}

/** Multiple-choice test: right moves on and sets up the proof rows; wrong greys that option out. */
function checkChoose(s: TypingState, q: CBQuestion, p: ChoosePart, opt: string): PressResult {
  const r = CB.checkTest(q, opt);
  if (r.correct) {
    p.picked = opt;
    const next = s.parts[s.cur + 1];
    if (next && next.kind === 'pairs') buildProofRows(q, next, opt);
    return partDone(s);
  }
  p.out.push(opt);
  const rhsSas = q.answer.test === 'SAS' && opt === 'RHS' && q.facts.some((f: any) => f.kind === 'R');
  return wrong(s, q, rhsSas ? 'rhs-sas' : 'wrong-test', r.message);
}

function checkReason(s: TypingState, q: CBQuestion, p: PairsPart, i: number): PressResult {
  const r = p.rows[i];
  const done = p.order.filter(j => j !== i).map(j => rowResp(p.rows[j], false));
  const res = CB.checkPairs(q, { pairs: [...done, rowResp(r, true)], ordered: !!r.tag });
  const rr = res.rows[res.rows.length - 1];
  if (rr.reasonCorrect !== false) return finishRow(s, q, p, i);
  r.reason = '';
  return wrong(s, q, 'reason');
}

function checkFactPart(s: TypingState, q: CBQuestion, p: FactPart): PressResult {
  const r = p.row;
  const res = CB.checkFact(q, { left: r.left, right: r.right });
  if (res.correct) return partDone(s);
  const row = res.row || {};
  let code = row.code || 'not-matching';
  const known = row.status === 'correct' || row.status === 'unused';
  if (known) {
    const m: string = res.message || '';
    code = m.startsWith('That pair is already') ? 'already-marked' : /ASA/.test(m) ? 'asa' : /SSA|between the two sides/.test(m) ? 'ssa' : 'other-test';
  }
  clearRow(r);
  return wrong(s, q, code, res.message);
}

// ---------------------------------------------------------------- the one entry point
/** key: a letter A-Z, "=", or "Backspace". */
export function press(state: TypingState, q: CBQuestion, rawKey: string): PressResult {
  if (state.solved) return { state, event: 'none' };
  const s = clone(state);
  const key = rawKey === 'Backspace' ? 'Backspace' : rawKey.length === 1 ? rawKey.toUpperCase() : '';
  if (!key) return { state, event: 'none' };
  const p = s.parts[s.cur];
  s.flashKind = null; // the last message stays until the part is finished or replaced

  if (p.kind === 'mapping' || p.kind === 'letters') {
    if (key === 'Backspace') {
      for (let i = p.vals.length - 1; i >= 0; i--) if (p.vals[i] && !p.locked[i]) { p.vals[i] = ''; break; }
      return { state: s, event: 'typed' };
    }
    if (!/^[A-Z]$/.test(key)) return reject(s);
    if (!p.choices.includes(key)) {
      if (p.kind === 'mapping' && q.tri1.includes(key) && figureLetters(q).includes(key)) {
        const slot = p.vals.findIndex(v => !v);
        const r = CB.checkMappingRow(q, p.rows[Math.max(slot, 0)], key);
        if (r.code === 'from-same-triangle') return wrong(s, q, r.code, r.message);
      }
      return reject(s);
    }
    if (p.vals.includes(key)) return reject(s);
    const slot = p.vals.findIndex(v => !v);
    if (slot < 0) return reject(s);
    p.vals[slot] = key;
    if (p.vals.every(Boolean)) return p.kind === 'mapping' ? checkMappingPart(s, q, p) : checkLettersPart(s, q, p);
    return { state: s, event: 'typed' };
  }

  if (p.kind === 'test') {
    if (key === 'Backspace') { p.buf = p.buf.slice(0, -1); return { state: s, event: 'typed' }; }
    if (key === 'N' && p.allowNone && !p.buf) { p.buf = 'N'; return checkTestPart(s, q, p); }
    if (!'SARH'.includes(key)) return reject(s);
    p.buf += key;
    if (p.buf.length === 3) return checkTestPart(s, q, p);
    return { state: s, event: 'typed' };
  }

  if (p.kind === 'choose') {
    if (key === 'Backspace') return { state, event: 'none' };
    const i = '1234'.indexOf(key);
    if (i < 0 || i >= p.options.length || p.out.includes(p.options[i])) return reject(s);
    return checkChoose(s, q, p, p.options[i]);
  }

  // pairs or fact: one row at a time
  const cr = currentRow(s)!;
  const r = cr.row;
  if (key === 'Backspace') {
    if (r.stage === 'right' && r.right) r.right = r.right.slice(0, -1);
    else if (r.stage === 'right' && !r.prefilled) { r.stage = 'left'; if (!r.tag) r.kind = null; r.left = r.left.slice(0, -1); }
    else if (r.stage === 'left') r.left = r.left.slice(0, -1);
    return { state: s, event: 'typed' };
  }
  if (p.kind === 'pairs' && r.stage === 'reason') {
    const reason = reasonFromKey(key, r);
    if (!reason) return reject(s);
    r.reason = reason;
    return checkReason(s, q, p, cr.index);
  }
  const expect = p.kind === 'fact' ? p.expect : r.prefilled || r.tag ? (r.kind === 'S' ? 'side' : 'angle') : null;
  const t = typeIntoRow(s, q, r, key, expect);
  if (t !== 'complete') return t;
  return p.kind === 'fact' ? checkFactPart(s, q, p) : checkPairsRow(s, q, p, cr.index);
}

/** Keys for the on-screen keypad (phones), for whatever is being typed now. */
export function keypadKeys(s: TypingState, q: CBQuestion): string[] {
  const p = s.parts[s.cur];
  if (!p || s.solved) return [];
  // proofs: letters already used in the mapping drop off the keypad, like the colours in the diagram
  if (p.kind === 'mapping' && q.input.kind === 'proof') return p.choices.filter(c => !p.vals.includes(c)).sort();
  if (p.kind === 'mapping' || p.kind === 'letters') return p.choices.slice().sort();
  if (p.kind === 'test') return p.allowNone ? ['S', 'A', 'R', 'H', 'N'] : ['S', 'A', 'R', 'H'];
  if (p.kind === 'choose') return [];   // the option buttons are the keypad
  const cr = currentRow(s);
  if (cr && cr.row.stage === 'reason') return REASON_KEYS.map(k => k.key);
  return cr?.row.tag ? figureLetters(q) : [...figureLetters(q), '='];
}

/** How the element is shown: ∠ in front once we know it is an angle. */
export function showEl(text: string, kind: 'S' | 'A' | null): string {
  return kind === 'A' && text ? '∠' + text : text;
}
