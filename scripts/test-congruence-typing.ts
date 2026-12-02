/* Simulates students typing on the 9 SEAL congruence pages, for every question
 * type at every level. Run:  npm run test:congruence
 *
 * Checks that:
 *  - every correct answer is accepted (every valid set of three pairs, in any order,
 *    either way round, angles named either direction), with no rejected key;
 *  - impossible keys are rejected without typing anything;
 *  - a wrong part is cleared and correct parts are kept;
 *  - ASA / SSA sets of pairs are refused with a message, and only the offending row is cleared;
 *  - unmarked-but-true pairs and non-matching pairs are refused;
 *  - the answer is shown after 3 misses on a part.
 */
import CB, { CBQuestion } from '../utils/congruenceBank';
import { createTyping, press, TypingState, figureLetters, REVEAL_AFTER, proofPlan, testTags, revealText } from '../utils/congruenceTyping';
import { CONGRUENCE_MODES, pickQuestion } from '../components/congruenceLevels';

let checks = 0, failures = 0;
const fail = (msg: string, q?: CBQuestion) => { failures++; if (failures <= Number(process.env.SHOW || 25)) console.log('FAIL', msg, q ? `[${q.id}]` : ''); };
const ok = (cond: any, msg: string, q?: CBQuestion) => { checks++; if (!cond) fail(msg, q); };

let seed = 1;
const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const pick = <T,>(a: T[]) => a[Math.floor(rand() * a.length)];
const shuffle = <T,>(a: T[]) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

function typeAll(s: TypingState, q: CBQuestion, keys: string[]) {
  const events: string[] = [];
  for (const k of keys) { const r = press(s, q, k); s = r.state; events.push(r.event + (r.code ? ':' + r.code : '')); }
  return { s, events };
}
const bad = (events: string[]) => events.filter(e => e.startsWith('reject') || e.startsWith('wrong'));

const REASON_KEY: Record<string, string[]> = {
  given: ['G'], 'common-side': ['C'], 'common-angle': ['C'], 'vert-opp': ['V'], alternate: ['A'], 'right-given': ['R', 'G'],
};
const elLetters = (e: any, flip: boolean) => e.t === 'side' ? (flip ? [e.p[1], e.p[0]] : e.p) : (flip ? [e.c, e.v, e.a] : [e.a, e.v, e.c]);
function rowKeys(f: any, withReason: boolean, opts: { swap?: boolean; flip?: boolean; prefilled?: boolean } = {}): string[] {
  const L = elLetters(f.leftEl, !!opts.flip), R = elLetters(f.rightEl, !!opts.flip);
  if (opts.prefilled) return [...R, ...(withReason ? [pick(REASON_KEY[f.reason])] : [])];
  const [a, b] = opts.swap ? [R, L] : [L, R];
  return [...a, ...(a.length < 3 ? ['='] : []), ...b, ...(withReason ? [pick(REASON_KEY[f.reason])] : [])];
}
function combos3<T>(a: T[]): T[][] { const out: T[][] = []; for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) for (let k = j + 1; k < a.length; k++) out.push([a[i], a[j], a[k]]); return out; }
const classify = (t: any[]) => CB.classifyFacts(t.map(f => ({ kind: f.kind, el: f.leftEl })));

/** Keys that answer a part correctly. For a pairs part, `triple` chooses which three pairs. */
function partKeys(q: CBQuestion, s: TypingState, triple?: any[]): string[] {
  const p = s.parts[s.cur];
  if (p.kind === 'mapping') return p.rows.map(l => q.answer.mapping[l]);
  if (p.kind === 'letters') return String(q.answer.letters).split('');
  if (p.kind === 'test') return q.answer.test === 'NONE' ? ['N'] : String(q.answer.test).split('');
  if (p.kind === 'choose') return [String(p.options.indexOf(q.answer.test) + 1)];
  if (p.kind === 'pairs' && p.test) return proofRowKeys(q, s);
  if (p.kind === 'fact') return rowKeys(pick(q.answer.accept), false, { swap: rand() < 0.3, flip: rand() < 0.3 });
  // pairs
  if (p.rows[0].prefilled) {
    const spec = q.input.kind === 'steps' ? q.input.steps[1] : q.input;
    return spec.rows.flatMap((r: any, i: number) => rowKeys(q.facts[i], p.askReasons, { prefilled: true, flip: false }));
  }
  const t = triple || pick(validTriples(q));
  return shuffle(t).flatMap(f => rowKeys(f, p.askReasons, { swap: rand() < 0.3, flip: rand() < 0.4 }));
}
/** Keys for the rows of a proof that are not done yet, from a plan that proves the chosen test. */
function proofRowKeys(q: CBQuestion, s: TypingState, plan?: any[]): string[] {
  const p = s.parts[s.cur] as any;
  const pl = plan || proofPlan(q, p)!;
  return p.rows.flatMap((r: any, i: number) => r.stage === 'done' ? []
    : r.stage === 'reason' ? [pick(REASON_KEY[pl[i].reason])]
    : rowKeys(pl[i], p.askReasons, r.prefilled ? { prefilled: true } : { swap: rand() < 0.3, flip: rand() < 0.4 }));
}
/** Every way to fill the rows of a test from what is known (each pair fits its row), with its classification. */
function assignments(q: CBQuestion, test: string) {
  const tags = testTags(test), rv = (q.pool.find((f: any) => f.kind === 'R') || { leftEl: {} }).leftEl.v;
  const fit = (t: string, f: any) => t === 'R' ? f.kind === 'R' : t === 'A' ? f.leftEl.t === 'angle' : t === 'H' ? f.leftEl.t === 'side' && rv && !f.leftEl.p.includes(rv) : f.leftEl.t === 'side';
  const out: { facts: any[]; cls: string }[] = [];
  const go = (acc: any[]) => {
    if (acc.length === 3) {
      let cls = classify(acc);
      // AAS is written angle, angle, side: the side must be opposite the FIRST angle
      if (test === 'AAS' && cls === 'AAS' && acc[2].leftEl.p.includes(acc[0].leftEl.v)) cls = 'AAS-ORDER';
      out.push({ facts: acc, cls }); return;
    }
    for (const f of q.pool) if (!acc.includes(f) && fit(tags[acc.length], f)) go([...acc, f]);
  };
  go([]);
  return out;
}
const validTriples = (q: CBQuestion) => combos3(q.pool).filter(t => classify(t) === q.test);

function solveAll(q: CBQuestion, triple?: any[]) {
  let s = createTyping(q); const all: string[] = [];
  let guard = 0;
  while (!s.solved && guard++ < 10) { const r = typeAll(s, q, partKeys(q, s, triple)); s = r.s; all.push(...r.events); }
  return { s, events: all };
}

// ---------------------------------------------------------------- proofs: mapping, test (multiple choice), rows by the test
function toRows(q: CBQuestion, test?: string) {
  let s = createTyping(q);
  s = typeAll(s, q, partKeys(q, s)).s;                          // mapping
  const opt = test || q.answer.test;
  const r = press(s, q, String((s.parts[1] as any).options.indexOf(opt) + 1));
  return r.state;
}
function testProof(q: CBQuestion, level: number) {
  const inp = q.input;
  ok(inp.prefillLeft === (level === 1), 'first half given only at level 1', q);
  ok(inp.askReasons === (level === 3), 'reasons only at level 3', q);
  ok(level === 3 ? q.tri1.some(l => q.tri2.includes(l)) : q.tri1.every(l => !q.tri2.includes(l)), 'level 3 shared, levels 1-2 separate', q);
  if (level === 1) ok(q.meta.transform && !q.meta.transform.reflect, 'level 1 triangles are only turned', q);

  // the test step: letters and other digits rejected; a wrong option greys out and cannot be picked again
  let s = createTyping(q);
  s = typeAll(s, q, partKeys(q, s)).s;
  ok(s.cur === 1 && s.parts[1].kind === 'choose', 'test choice comes after the mapping', q);
  for (const k of ['S', 'A', '5', '0', '=']) { const r = press(s, q, k); ok(r.event === 'reject' && JSON.stringify(r.state.parts) === JSON.stringify(s.parts), `key ${k} not rejected at the test choice`, q); }
  const opts: string[] = (s.parts[1] as any).options;
  ok(opts.join() === 'SSS,SAS,AAS,RHS', 'four test options', q);
  const wrongOpts = opts.filter(o => !q.validTests.includes(o));
  let sw = s;
  wrongOpts.forEach((o, n) => {
    const r = press(sw, q, String(opts.indexOf(o) + 1));
    ok(r.event === 'wrong' && (r.state.parts[1] as any).out.includes(o), `wrong test ${o} not refused`, q);
    ok(press(r.state, q, String(opts.indexOf(o) + 1)).event === 'reject', 'a greyed-out option can be picked again', q);
    if (q.answer.test === 'SAS' && o === 'RHS' && q.facts.some((f: any) => f.kind === 'R')) ok(r.code === 'rhs-sas' && r.state.message, 'RHS for an included right angle: no message', q);
    sw = r.state;
    if (n + 1 >= REVEAL_AFTER) ok(sw.reveal === q.answer.test, 'no reveal after 3 wrong tests', q);
  });
  ok(typeAll(sw, q, partKeys(q, sw)).s.cur === 2, 'cannot pick the right test after wrong ones', q);

  for (const test of q.validTests) {
    const sr = toRows(q, test);
    const p = sr.parts[2] as any;
    ok(p.test === test && p.rows.map((r: any) => r.tag).join('') === testTags(test).join(''), `rows do not follow ${test}`, q);
    ok(p.rows.every((r: any) => r.kind === (r.tag === 'S' || r.tag === 'H' ? 'S' : 'A')), 'row kind does not match its letter', q);
    if (level === 1) {
      ok(p.rows.every((r: any) => r.prefilled && r.left), 'level 1 rows should be half given', q);
      const t = sr; ok(typeAll(t, q, proofRowKeys(q, t)).s.solved, 'level 1: cannot finish the given rows', q);
      continue;
    }
    // every way of filling the rows that proves the test is accepted
    const asg = assignments(q, test);
    const good = asg.filter(a => a.cls === test);
    ok(good.length > 0, `no way to prove ${test}`, q);
    for (const a of good) {
      const e = typeAll(sr, q, proofRowKeys(q, sr, a.facts));
      ok(e.s.solved && bad(e.events).length === 0, `${test} rows ${a.facts.map((f: any) => f.left).join(',')} not accepted: ${bad(e.events).join(',')}`, q);
    }
    // ASA / SSA / the wrong test by position: refused with a message, one row cleared, still finishable
    for (const a of asg.filter(x => x.cls !== test)) {
      const e = typeAll(sr, q, a.facts.flatMap((f: any) => rowKeys(f, p.askReasons)));
      const last = e.events[e.events.length - 1];
      const want = a.cls === 'ASA' ? 'wrong:asa' : a.cls === 'SSA' ? 'wrong:ssa' : a.cls === 'AAS-ORDER' ? 'wrong:aas-order' : null;
      if (want) ok(last === want, `${a.cls} rows for ${test} gave ${last}`, q);
      else ok(last.startsWith('wrong'), `${a.cls} rows for ${test} accepted (${last})`, q);
      ok(e.s.message.length > 0, `${a.cls} rows: no message`, q);
      const rows = (e.s.parts[2] as any).rows;
      const kept = rows.filter((x: any) => x.stage === 'done');
      // ASA: the side row is cleared, unless those two angles can't finish AAS at all
      if (a.cls === 'AAS-ORDER') ok(kept.length >= 1 && kept.length <= 2, 'AAS order: the side (or the two angles) should be cleared', q);
      if (a.cls === 'ASA') ok(kept.length === 2 && (kept.every((x: any) => x.kind === 'A') || !proofPlan(q, { ...p, rows: p.rows.map((x: any, j: number) => j === 2 ? { ...x, key: undefined } : { ...x, key: CB.elKey(a.facts[j].leftEl) }) })), 'ASA: the side row should be cleared', q);
      if (test === 'SAS' && a.cls === 'SSA') ok(kept.length >= 1 && rows.filter((x: any) => x.stage !== 'done').length >= 1, 'SSA: a row should be cleared', q);
      const fin = typeAll(e.s, q, proofRowKeys(q, e.s));
      ok(fin.s.solved, `cannot finish after ${a.cls} for ${test}`, q);
    }
    // RHS: a leg in the hypotenuse row is refused with a message
    if (test === 'RHS') {
      const pl = proofPlan(q, p)!;
      const leg = q.pool.find((f: any) => f.leftEl.t === 'side' && f.leftEl.p.includes(pl[0].leftEl.v));
      if (leg) {
        let t = typeAll(sr, q, rowKeys(pl[0], p.askReasons)).s;
        const e = typeAll(t, q, rowKeys(leg, false));
        ok(e.events[e.events.length - 1] === 'wrong:not-hypotenuse' && e.s.message, 'leg in the H row not refused', q);
        ok((e.s.parts[2] as any).rows[1].left === '' && (e.s.parts[2] as any).rows[0].stage === 'done', 'H row not cleared / R row lost', q);
      }
    }
  }
  if (level === 1) return;
  // inside a row: "=" before the row is full, and an angle with fewer than 3 letters, are rejected
  const sr = toRows(q);
  const p = sr.parts[2] as any, r0 = p.rows[0];
  const l0 = q.tri1[0];
  let e = typeAll(sr, q, [l0, '=']);
  ok(e.events[1] === 'reject', '"=" in the middle of a proof row not rejected', q);
  ok((e.s.parts[2] as any).rows[0].stage === 'left', `one letter should not finish a ${r0.tag} row`, q);
  e = typeAll(sr, q, [q.tri1[0], q.tri1[1]]);
  ok((e.s.parts[2] as any).rows[0].stage === (r0.kind === 'S' ? 'right' : 'left'), 'side rows move on after 2 letters, angle rows after 3', q);
  // a pair that does not match: refused; after 3 misses on one row its answer shows, and each row gets 3 tries of its own
  const pl = proofPlan(q, p)!;
  const f0 = pl[0];
  const L = elLetters(f0.leftEl, false), R = elLetters(f0.rightEl, false);
  const badR = r0.kind === 'S' ? [R[1], q.tri2.find(x => !R.includes(x))!] : [R[1], R[0], R[2]];
  let sm = sr;
  const leftKept = (st: TypingState) => { const r = (st.parts[2] as any).rows[0]; return r.stage === 'right' && r.left; };
  for (let k = 0; k < REVEAL_AFTER; k++) { const t = typeAll(sm, q, leftKept(sm) ? badR : [...L, ...badR]); ok(t.events[t.events.length - 1].startsWith('wrong'), 'non-matching pair accepted', q); sm = t.s; }
  ok(sm.reveal.length > 0 && sm.reveal === revealText(q, sm.parts[2]), 'no reveal after 3 misses on a row', q);
  sm = typeAll(sm, q, leftKept(sm) ? [...R, ...(p.askReasons ? [pick(REASON_KEY[f0.reason])] : [])] : rowKeys(f0, p.askReasons)).s;
  ok(sm.reveal === '' && sm.misses[2] === 0, 'the next row should start with no misses', q);
  ok(typeAll(sm, q, proofRowKeys(q, sm)).s.solved, 'cannot finish after a reveal', q);
  // letters out of mapping order (PR = RQ instead of PR = QR, or ∠PSR = ∠RTQ) are refused, and the left side stays
  {
    const rev = r0.kind === 'S' ? [R[1], R[0]] : [R[2], R[1], R[0]];
    const e2 = typeAll(sr, q, [...L, ...rev]);
    ok(e2.events[e2.events.length - 1] === 'wrong:mapping-order' && e2.s.message.includes('mapping order'), `out-of-order letters gave ${e2.events[e2.events.length - 1]}`, q);
    const rr = (e2.s.parts[2] as any).rows[0];
    ok(rr.stage === 'right' && rr.left === L.join('') && rr.right === '', 'out-of-order: left side should stay, right cleared', q);
    // either triangle first is still fine when the letters match in order
    const e3 = typeAll(sr, q, [...R, ...L]);
    ok(!bad(e3.events).length, `right triangle first, in order, refused: ${bad(e3.events).join(',')}`, q);
  }
  // level 3: a wrong reason is refused, and the pair stays
  if (level === 3) {
    const keys = rowKeys(f0, false);
    let t = typeAll(sr, q, keys).s;
    const okKeys = REASON_KEY[f0.reason];
    const wrongKey = ['G', 'C', 'V', 'A', 'R'].find(k => !okKeys.includes(k) && !(f0.kind === 'R' && k === 'G'))!;
    const w = press(t, q, wrongKey);
    ok(w.event === 'wrong' && w.code === 'reason', `wrong reason ${wrongKey} for ${f0.reason} gave ${w.event}`, q);
    ok((w.state.parts[2] as any).rows[0].stage === 'reason', 'pair lost after a wrong reason', q);
  }
}

// ---------------------------------------------------------------- run
const N = Number(process.argv[2] || 150);
const kinds: Record<string, number> = {};
for (const modeKey of Object.keys(CONGRUENCE_MODES)) {
  for (const level of [1, 2, 3] as const) {
    for (let n = 0; n < N; n++) {
      const q = pickQuestion(modeKey, level, 1 + Math.floor(rand() * 2e9));
      kinds[`${modeKey} L${level} ${q.type}`] = (kinds[`${modeKey} L${level} ${q.type}`] || 0) + 1;

      // 1. the canonical/random correct answer goes straight through
      const r = solveAll(q);
      ok(r.s.solved, `not solved by a correct answer (${modeKey} L${level} ${q.type})`, q);
      ok(bad(r.events).length === 0, `correct answer gave ${bad(r.events).join(',')} (${q.type})`, q);

      // 2. every valid triple is accepted (free pairs parts)
      const s0 = createTyping(q);
      const pairsIdx = s0.parts.findIndex(p => p.kind === 'pairs');
      if (q.input.kind === 'proof') testProof(q, level);
      if (pairsIdx >= 0 && q.input.kind !== 'proof' && !(s0.parts[pairsIdx] as any).rows[0].prefilled) {
        for (const t of validTriples(q)) {
          const rt = solveAll(q, t);
          ok(rt.s.solved && bad(rt.events).length === 0, `valid triple ${t.map((f: any) => f.left).join(',')} not accepted: ${bad(rt.events).join(',')}`, q);
        }
        // 3. ASA / SSA / AAA triples from what is known: refused, offending row cleared, then fixable
        for (const t of combos3(q.pool)) {
          const cls = classify(t);
          if (!['ASA', 'SSA', 'AAA'].includes(cls)) continue;
          let s = createTyping(q);
          for (let k = 0; k < pairsIdx; k++) s = typeAll(s, q, partKeys(q, s)).s;
          const p = s.parts[pairsIdx] as any;
          const ev = typeAll(s, q, t.flatMap((f: any) => rowKeys(f, p.askReasons)));
          const last = ev.events[ev.events.length - 1];
          ok(last === 'wrong:' + cls.toLowerCase(), `${cls} triple gave ${last}`, q);
          ok(ev.s.message.length > 0, `${cls} triple: no message`, q);
          const rows = (ev.s.parts[pairsIdx] as any).rows;
          ok(rows.filter((x: any) => x.stage === 'done').length === 2, `${cls}: should keep two rows`, q);
          if (cls === 'ASA') ok(rows.filter((x: any) => x.stage === 'done').every((x: any) => x.kind === 'A'), 'ASA: the side row should be the one cleared', q);
          if (cls === 'SSA') ok(rows.filter((x: any) => x.stage === 'done').every((x: any) => x.kind === 'S'), 'SSA: the angle row should be the one cleared', q);
        }
      }

      // 4. a key that is never right is rejected and changes nothing
      const letters = figureLetters(q);
      const stray = 'QWZXJVU'.split('').find(l => !letters.includes(l) && !(s0.parts[0].kind === 'test' && 'SARHN'.includes(l)));
      if (stray) {
        const rr = press(s0, q, stray);
        ok(rr.event === 'reject', `stray key ${stray} not rejected (${s0.parts[0].kind})`, q);
        ok(JSON.stringify(rr.state.parts) === JSON.stringify(s0.parts), 'stray key changed the answer', q);
      }

      // 5. wrong test letters: ASA always refused with a message; reveal after 3 misses
      let st = createTyping(q);
      const ti = st.parts.findIndex(p => p.kind === 'test');
      if (ti >= 0) {
        for (let k = 0; k < ti; k++) st = typeAll(st, q, partKeys(q, st)).s;
        const e1 = typeAll(st, q, ['A', 'S', 'A']);
        ok(e1.events[2] === 'wrong:asa' && e1.s.message.includes('ASA'), `ASA test not refused properly: ${e1.events[2]}`, q);
        ok((e1.s.parts[ti] as any).buf === '', 'test not cleared after wrong', q);
        let s2 = e1.s;
        for (let k = 1; k < REVEAL_AFTER; k++) s2 = typeAll(s2, q, ['A', 'S', 'A']).s;
        ok(s2.reveal.length > 0, 'no reveal after 3 misses', q);
        ok(typeAll(s2, q, partKeys(q, s2)).s.solved, 'cannot finish after reveal', q);
      }

      // 6. mapping: a wrong mapping keeps the right rows and clears the wrong ones
      const mi = s0.parts.findIndex(p => p.kind === 'mapping');
      if (mi === 0) {
        const p = s0.parts[0] as any;
        const right = p.rows.map((l: string) => q.answer.mapping[l]);
        const wrongMap = [right[1], right[0], right[2]];
        const e = typeAll(s0, q, wrongMap);
        const pp = e.s.parts[0] as any;
        ok(e.events[2].startsWith('wrong'), 'swapped mapping not refused', q);
        ok(pp.locked[2] && pp.vals[2] === right[2] && !pp.vals[0] && !pp.vals[1], 'swapped mapping: wrong rows not cleared / right row not kept', q);
        ok(typeAll(e.s, q, [right[0], right[1]]).s.parts[0].done, 'mapping not accepted after fixing', q);
      }

      // 7. pairs: a true but unmarked pair is refused; a non-matching right side keeps the left
      if (pairsIdx >= 0 && q.input.kind !== 'proof' && !(s0.parts[pairsIdx] as any).rows[0].prefilled && q.tri1.every(l => !q.tri2.includes(l))) {
        let s = createTyping(q);
        for (let k = 0; k < pairsIdx; k++) s = typeAll(s, q, partKeys(q, s)).s;
        const m = q.mapping, t1 = q.tri1;
        const sides = [[t1[0], t1[1]], [t1[1], t1[2]], [t1[0], t1[2]]];
        const known = new Set(q.pool.map((f: any) => f.leftEl.t === 'side' ? f.leftEl.p.slice().sort().join('') : ''));
        const unmarked = sides.find(sd => !known.has(sd.slice().sort().join('')));
        if (unmarked) {
          const e = typeAll(s, q, [...unmarked, '=', m[unmarked[0]], m[unmarked[1]]]);
          ok(e.events[e.events.length - 1] === 'wrong:true-but-not-marked', `unmarked side gave ${e.events[e.events.length - 1]}`, q);
        }
        const kSide = q.pool.find((f: any) => f.leftEl.t === 'side');
        if (kSide) {
          const L = kSide.leftEl.p, R = kSide.rightEl.p;
          const other = q.tri2.find(x => !R.includes(x))!;
          const e = typeAll(s, q, [...L, '=', R[0], other]);
          const row = (e.s.parts[pairsIdx] as any).rows[0];
          ok(e.events[e.events.length - 1] === 'wrong:not-matching', `non-matching gave ${e.events[e.events.length - 1]}`, q);
          ok(row.left === L.join('') && row.stage === 'right' && row.right === '', 'non-matching: left side should be kept', q);
        }
      }
    }
  }
}
console.log(Object.entries(kinds).map(([k, v]) => `${k}: ${v}`).join('\n'));
console.log(`${checks} checks, ${failures} failures`);
if (failures) process.exit(1);
