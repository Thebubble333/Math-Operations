/* Types every answer on the 9 SEAL typed-parts pages (Polygon Angles, Angle Chase, Similar Triangles, Circles, Dijkstra, Networks) key by key.
 * Run with: npm run test:seal9 */
import { press, choose, createTyping, keypadKeys, reachableSlips, showPath, spellings, exactNumber, TPQuestion, TypingState, Part, ChoicePart, RoutePart, NumberPart, LetterPart as _LP } from '../utils/typedParts';
import { generateDegrees, generateWalks, LAYOUTS, layoutProblems as netLayoutProblems, findRoutes, Graph } from '../utils/networkBank';
import { generatePolygon, POLYGON_TYPES, measuredAngles, labelPoints } from '../utils/polygonBank';
import { generateDijkstra, routeLength, layoutProblems, Edge } from '../utils/dijkstraBank';
import { SEAL9_TOPICS } from '../components/seal9Topics';
import { TEST_LEVEL_ITEMS, TEST_KINDS, TEST_GROUPS, simTestsDeck, FIND_LEVEL_ITEMS, FIND_KINDS, TestKind, FindKind, Tri as SimTri, SFig, layoutProblems as simLayoutProblems } from '../utils/similarBank';
import { ANGLE_LEVEL_ITEMS, ANGLE_TYPES, arcRadius, layoutProblems as anglesLayoutProblems, Fig as AngleFig, Seg as AngleSeg } from '../utils/angleBank';
import { CHORD_LEVEL_ITEMS, CHORD_TYPES, CIRCLE_LEVEL_ITEMS, CIRCLE_TYPES, CArc, CFig, layoutProblems as circLayoutProblems, arcRadiusOf as circArcRadiusOf } from '../utils/circleBank';

let checks = 0, failures = 0;
const fail = (msg: string) => { failures++; if (failures <= 25) console.log('FAIL', msg); };
const ok = (cond: boolean, msg: string) => { checks++; if (!cond) fail(msg); };

/** The shortest start of an option's word that no other option shares. */
function uniquePrefix(p: ChoicePart, value: string): string {
  const o = p.options.find(x => x.value === value)!;
  const w = o.keys[0];
  for (let n = 1; n <= w.length; n++) {
    const pre = w.slice(0, n);
    if (p.options.filter(x => x.keys.some(k => k.startsWith(pre))).length === 1 && !(p.traps || []).some(t => t.key.startsWith(pre))) return pre;
  }
  return w;
}
const keysFor = (p: Part, answer = p.answer) =>
  (p.kind === 'path' ? answer.slice(1) : p.kind === 'choice' ? uniquePrefix(p, answer) : answer).split('');

/** Is this a finished route that does the job? Checked from scratch, not with the page's own code. */
function validRoute(p: RoutePart, r: string): boolean {
  for (let i = 0; i + 1 < r.length; i++) if (!p.adj[r[i]].includes(r[i + 1])) return false;
  const verts = Object.keys(p.adj);
  if (p.mode === 'euler') {
    const all = new Set(verts.flatMap(v => p.adj[v].map(u => [v, u].sort().join(''))));
    const used = r.split('').slice(1).map((c, i) => [r[i], c].sort().join(''));
    return used.length === all.size && new Set(used).size === all.size && (!p.closed || r[0] === r[r.length - 1]);
  }
  const body = p.closed ? r.slice(0, -1) : r;
  return body.length === verts.length && new Set(body).size === verts.length && (!p.closed || r[0] === r[r.length - 1]);
}

/** What a typed number is worth: 1.5, 3/2. */
const numValue = (v: string) => (v.includes('/') ? Number(v.split('/')[0]) / Number(v.split('/')[1]) : Number(v));

/** Type all parts before `upTo` correctly. */
function advanceTo(q: TPQuestion, upTo: number): TypingState {
  let s = createTyping();
  for (let i = 0; i < upTo; i++) for (const k of keysFor(q.parts[i])) s = press(s, q, k).state;
  return s;
}

function checkQuestion(q: TPQuestion, tag: string) {
  // 1. the right answers are accepted, with no rejected key, and the question ends solved
  let s = createTyping();
  q.parts.forEach((p, i) => {
    const ks = keysFor(p);
    ks.forEach((k, j) => {
      if (p.kind !== "choice") ok(keypadKeys(s, q).includes(k), `${tag} part ${i}: key ${k} missing from keypad`);
      const r = press(s, q, k);
      const want = j < ks.length - 1 ? 'typed' : i < q.parts.length - 1 ? 'part' : 'solved';
      ok(r.event === want, `${tag} part ${i} (${p.label}) key ${k}: got ${r.event}, want ${want}`);
      s = r.state;
    });
  });
  ok(s.solved, `${tag}: not solved after typing every answer`);
  ok(press(s, q, '1').event === 'none', `${tag}: keys still accepted after solving`);

  q.parts.forEach((p, i) => {
    const base = advanceTo(q, i);
    ok(base.cur === i && !base.solved, `${tag}: could not reach part ${i}`);

    // 2. impossible keys are rejected and change nothing
    const bogus = p.kind === 'number' ? 'Q' : '7';
    const rj = press(base, q, bogus);
    ok(rj.event === 'reject' && rj.state.buf === base.buf && rj.state.misses === 0, `${tag} part ${i}: ${bogus} not rejected`);
    if (p.kind === 'choice') {
      const dead = 'abcdefghijklmnopqrstuvwxyz'.split('').find(c => !p.options.some(o => o.keys.some(k => k.startsWith(c))) && !(p.traps || []).some(t => t.key.startsWith(c)))!;
      ok(press(base, q, dead).event === 'reject', `${tag} part ${i}: ${dead} fits no option but was not rejected`);
      ok(keypadKeys(base, q).length === 0, `${tag} part ${i}: keypad shown for a choice`);
      // every option can be picked by typing its word and by clicking; only the answer is right
      p.options.forEach((o, oi) => {
        let st = base, last = '';
        for (const k of o.keys[0].split('')) { const r = press(st, q, k); last = r.event; st = r.state; if (r.event !== 'typed') break; }
        const c = choose(base, q, oi);
        const right = o.value === p.answer;
        const sl = (p.slips || []).find(x => x.value === o.value);
        ok(right ? last !== 'wrong' && last !== 'typed' : last === 'wrong', `${tag} part ${i}: typing "${o.keys[0]}" gave ${last}`);
        ok(right ? c.event === 'part' || c.event === 'solved' : c.event === 'wrong' && c.state.cur === i, `${tag} part ${i}: clicking ${o.label} gave ${c.event}`);
        if (!right) ok(c.state.message === (sl ? sl.message : ''), `${tag} part ${i}: clicking ${o.label} gave "${c.state.message}"`);
        if (!right && !sl) fail(`${tag} part ${i}: wrong option ${o.label} has no message`);
      });
      const wrongI = p.options.findIndex(o => o.value !== p.answer);
      let st = base;
      for (let m = 0; m < 3; m++) st = choose(st, q, wrongI).state;
      ok(st.misses === 3 && st.reveal === p.options.find(o => o.value === p.answer)!.label, `${tag} part ${i}: no reveal for a choice`);
      // a misconception word (AAS) can be typed in full, and gives its message
      for (const tr of p.traps || []) {
        let st2 = base, last = '';
        for (const k of tr.key.split('')) { const r = press(st2, q, k); last = r.event; st2 = r.state; if (r.event !== 'typed') break; }
        ok(last === 'wrong' && st2.message === tr.slip.message && st2.cur === i && st2.buf === '', `${tag} part ${i}: trap ${tr.key} gave ${last}`);
      }
    }
    if (p.kind === 'number') {
      if (!keypadKeys(base, q).includes('/')) ok(press(base, q, '/').event === 'reject', `${tag} part ${i}: / not rejected`);
      // every right spelling is accepted (unless a shorter right spelling is finished first)
      const right = spellings(p);
      for (const v of right) {
        if (right.some(r => r !== v && v.startsWith(r))) continue;
        let st = base, last = '';
        for (const k of v.split('')) { ok(keypadKeys(st, q).includes(k), `${tag} part ${i}: key ${k} of ${v} missing from keypad`); const r = press(st, q, k); last = r.event; st = r.state; if (r.event !== 'typed') break; }
        ok(last === 'part' || last === 'solved', `${tag} part ${i}: right spelling ${v} gave ${last}`);
        ok(Math.abs(numValue(v) - numValue(p.answer)) < 1e-9, `${tag} part ${i}: spelling ${v} is not worth ${p.answer}`);
      }
      // random typing on the keypad: whatever is accepted is worth the answer, and nothing hangs for long
      let rnd = 11;
      for (let trial = 0; trial < 20; trial++) {
        let st = base, typedS = '', last = 'typed';
        while (last === 'typed') {
          const ks = keypadKeys(st, q);
          rnd = (rnd * 1103515245 + 12345) % 2147483648;
          const k = ks[rnd % ks.length];
          const x = press(st, q, k); st = x.state;
          if (x.event === 'reject') continue;
          last = x.event; typedS += k;
          if (typedS.length > 8) { fail(`${tag} part ${i}: typing ${typedS} never finished`); break; }
        }
        if (last === 'part' || last === 'solved') ok(Math.abs(numValue(typedS) - numValue(p.answer)) < 1e-9, `${tag} part ${i}: accepted ${typedS} for ${p.answer}`);
      }
    }
    if (p.kind === 'route') {
      ok(press(base, q, 'Z').event === 'reject', `${tag} part ${i}: Z not rejected`);
      // every right route is accepted
      const starts = Object.keys(p.adj).filter(v => !p.startSlip || !p.startSlip(v));
      const routes = findRoutes(p.adj, p.mode, p.closed, starts, 25);
      ok(routes.length > 0 && routes.includes(p.answer) || validRoute(p, p.answer), `${tag} part ${i}: the shown answer ${p.answer} is not a right route`);
      for (const r of routes) {
        let st = base, last = '';
        for (const k of r.split('')) { const x = press(st, q, k); last = x.event; st = x.state; if (x.event !== 'typed') break; }
        ok(last === 'part' || last === 'solved', `${tag} part ${i}: right route ${r} gave ${last}`);
      }
      // random typing: whatever the page accepts as finished really is right; getting stuck clears it
      let rng = 7;
      for (let trial = 0; trial < 12; trial++) {
        let st = base, route = '', last = 'typed';
        while (last === 'typed') {
          if (route.length > 40) { fail(`${tag} part ${i}: route ${route.slice(0, 20)}… never ends`); break; }
          const ks = keypadKeys(st, q);
          if (!ks.length) { fail(`${tag} part ${i}: no keys while typing ${route}`); break; }
          rng = (rng * 1103515245 + 12345) % 2147483648;
          const k = ks[rng % ks.length];
          const x = press(st, q, k); last = x.event; st = x.state; route += k;
          ok(x.event !== 'reject', `${tag} part ${i}: keypad key ${k} rejected after ${route.slice(0, -1)}`);
        }
        if (last === 'part' || last === 'solved') ok(validRoute(p, route), `${tag} part ${i}: accepted ${route}, which is not right`);
        if (last === 'wrong') ok(st.buf === '' && st.cur === i && !!st.message && !validRoute(p, route), `${tag} part ${i}: stuck at ${route} without a message`);
      }
      if (p.startSlip) for (const v of Object.keys(p.adj)) {
        const sl = p.startSlip(v);
        if (!sl) continue;
        ok(findRoutes(p.adj, p.mode, p.closed, [v], 1).length === 0, `${tag} part ${i}: start ${v} called wrong but a route from it exists`);
        const x = press(base, q, v);
        ok(x.event === 'wrong' && x.state.message === sl.message, `${tag} part ${i}: start ${v} gave ${x.event}`);
      }
      // 3 dead ends reveal the answer
      const deadRoute = (() => {
        const all = Object.keys(p.adj);
        let budget = 3000;
        const go = (r: string): string | null => {
          if (--budget < 0 || r.length > 40) return null;
          let st = base, last = '';
          for (const k of r.split('')) { const x = press(st, q, k); last = x.event; st = x.state; }
          if (last === 'wrong') return r;
          if (last !== 'typed') return null;
          for (const k of keypadKeys(st, q)) { const f = go(r + k); if (f) return f; }
          return null;
        };
        for (const v of all) { const f = go(v); if (f) return f; }
        return null;
      })();
      if (deadRoute) {
        let st = base;
        for (let m = 0; m < 3; m++) for (const k of deadRoute.split('')) st = press(st, q, k).state;
        ok(st.misses === 3 && st.reveal === showPath(p.answer), `${tag} part ${i}: no reveal after 3 dead ends`);
      }
    }
    if (p.kind === 'letter') {
      const notAllowed = 'ABCDEFGHJKLMNPQRSTUVWXYZ'.split('').find(c => !p.allowed.includes(c))!;
      ok(press(base, q, notAllowed).event === 'reject', `${tag} part ${i}: letter ${notAllowed} not rejected`);
    }
    if (p.kind === 'path') {
      ok(press(base, q, p.start).event === 'reject', `${tag} part ${i}: start letter not rejected`);
      const unjoined = Object.keys(p.adj).find(v => v !== p.start && !p.adj[p.start].includes(v));
      if (unjoined) ok(press(base, q, unjoined).event === 'reject', `${tag} part ${i}: ${unjoined} is not joined to ${p.start} but was accepted`);
    }

    // 3. each named misconception gives its message, keeps earlier parts, and clears the answer
    for (const sl of reachableSlips(p)) {
      let st = base, last = '';
      for (const k of sl.value.split('')) { const r = press(st, q, k); last = r.event; st = r.state; if (r.event !== 'typed') break; }
      ok(last === 'wrong' && st.message === sl.message && st.cur === i && st.buf === '', `${tag} part ${i}: slip ${sl.value} (${sl.code}) gave ${last} "${st.message}"`);
    }

    // 4. after 3 misses the answer is shown, and typing it still works
    if (p.kind === 'number') {
      // a plain slip: not a misconception and not the start of one
      let wrongVal = exactNumber(p) ? '1' : String(Number(p.answer) + 1);
      const clash = (v: string) => [...spellings(p), ...(p.unsimplified || []), ...(p.slips || []).map(x => x.value)].some(r => r.startsWith(v) || (exactNumber(p) && v.startsWith(r)));
      while (clash(wrongVal)) wrongVal = String(Number(wrongVal) + 1);
      let st = base;
      for (let m = 0; m < 3; m++) for (const k of wrongVal.split('')) { const r = press(st, q, k); st = r.state; if (r.event !== 'typed') break; }
      ok(st.misses === 3 && st.reveal.startsWith(p.answer), `${tag} part ${i}: no reveal after 3 misses (${st.misses}, "${st.reveal}")`);
      let r = { state: st, event: 'none' as string };
      for (const k of p.answer.split('')) r = press(r.state, q, k);
      ok(r.event === 'part' || r.event === 'solved', `${tag} part ${i}: revealed answer not accepted`);
    }
    if (p.kind === 'letter') {
      const wrongL = p.allowed.find(c => c !== p.answer);
      if (wrongL) {
        let st = base;
        for (let m = 0; m < 3; m++) st = press(st, q, wrongL).state;
        ok(st.misses === 3 && st.reveal === p.answer, `${tag} part ${i}: no reveal for letter part`);
      }
    }
  });
}

// ---------------------------------------------------------------- polygons
const N = Number(process.env.N || 400);
for (const level of [1, 2, 3] as const) {
  for (let seed = 1; seed <= N; seed++) {
    const q = generatePolygon(level, seed * 31 + level);
    checkQuestion(q, `polygons L${level} seed ${seed}`);
  }
}
for (const type of POLYGON_TYPES) {
  for (let seed = 1; seed <= N; seed++) {
    const q = generatePolygon(1, seed * 7 + 3, type);
    const m = q.meta, n = m.n;
    const ans = q.parts[q.parts.length - 1].answer;
    const tag = `polygons ${type} seed ${seed}`;
    // the maths, worked out a second way
    if (type === 'sum') ok(Number(ans) === (n - 2) * 180, `${tag}: wrong sum`);
    if (type === 'sides-from-sum' || type === 'sides-from-exterior' || type === 'sides-from-interior') ok(Number(ans) === n, `${tag}: wrong n`);
    if (type === 'exterior') ok(Number(ans) * n === 360, `${tag}: wrong exterior`);
    if (type === 'interior') ok(Number(ans) * n === (n - 2) * 180, `${tag}: wrong interior`);
    if (type === 'missing') {
      ok(m.given.reduce((a: number, b: number) => a + b, 0) + Number(ans) === (n - 2) * 180, `${tag}: angles do not add up`);
      ok(Number(ans) > 0 && Number(ans) < 180 && m.given.every((g: number) => g > 0 && g < 180), `${tag}: an angle is not between 0° and 180°`);
      ok(q.svg!.includes(`${q.parts[1].label[0]}°`), `${tag}: unknown not labelled in the diagram`);
      // the diagram is drawn to scale: every corner measures what its label says
      const all = [...m.given]; all.splice(m.unknown, 0, m.x);
      const drawn = measuredAngles(m.pts);
      ok(drawn.every((d: number, i: number) => Math.abs(d - all[i]) < 0.5), `${tag}: drawn angles ${drawn.map((d: number) => d.toFixed(0))} do not match ${all}`);
      ok(m.pts.every((p: number[]) => p[0] > 20 && p[0] < 320 && p[1] > 15 && p[1] < 235), `${tag}: a corner is off the picture`);
      const lp = labelPoints(m.pts);
      ok(lp.every((p, i) => lp.every((r, j) => j <= i || Math.hypot(p[0] - r[0], p[1] - r[1]) >= 52)), `${tag}: two angle labels are too close`);
    }
    q.parts.forEach(p => ok(/^\d+$/.test(p.answer), `${tag}: answer ${p.answer} is not a whole number`));
  }
}

// ---------------------------------------------------------------- Dijkstra
function shortest(E: Edge[], start: string, end: string): number {
  const d: Record<string, number> = { [start]: 0 };
  for (let k = 0; k < 10; k++) for (const e of E) {
    if (d[e.a] !== undefined && (d[e.b] === undefined || d[e.a] + e.w < d[e.b])) d[e.b] = d[e.a] + e.w;
    if (d[e.b] !== undefined && (d[e.a] === undefined || d[e.b] + e.w < d[e.a])) d[e.a] = d[e.b] + e.w;
  }
  return d[end];
}
function countShortest(E: Edge[], start: string, end: string, best: number): number {
  let count = 0;
  const walk = (route: string) => {
    const v = route[route.length - 1];
    const len = routeLength(E, route);
    if (len > best) return;
    if (v === end) { if (len === best) count++; return; }
    for (const e of E) {
      const u = e.a === v ? e.b : e.b === v ? e.a : '';
      if (u && !route.includes(u)) walk(route + u);
    }
  };
  walk(start);
  return count;
}
/** Dijkstra's algorithm written a second way: the expected answer for every step, in order. */
function expectedSteps(E: Edge[], start: string, end: string, level: number): string[] {
  const d: Record<string, number> = { [start]: 0 }, boxed = new Set([start]);
  const out: string[] = [];
  let cur = start;
  while (true) {
    const ns = E.filter(e => e.a === cur || e.b === cur).map(e => ({ v: e.a === cur ? e.b : e.a, w: e.w }))
      .filter(x => !boxed.has(x.v)).sort((a, b) => (a.v < b.v ? -1 : 1));
    for (const { v, w } of ns) { d[v] = d[v] === undefined ? d[cur] + w : Math.min(d[v], d[cur] + w); out.push(String(d[v])); }
    let best = '';
    for (const v of Object.keys(d)) if (!boxed.has(v) && (best === '' || d[v] < d[best])) best = v;
    if (level >= 2) out.push(best);
    boxed.add(best);
    if (best === end) break;
    cur = best;
  }
  return out;
}

const D = Number(process.env.D || 300);
for (const level of [1, 2, 3] as const) {
  let parts = 0;
  for (let seed = 1; seed <= D; seed++) {
    const q = generateDijkstra(level, seed * 13 + level);
    const tag = `dijkstra L${level} seed ${seed}`;
    checkQuestion(q, tag);
    const m = q.meta;
    const best = shortest(m.E, m.start, m.end);
    ok(best === m.dist, `${tag}: algorithm gave ${m.dist}, true shortest is ${best}`);
    ok(routeLength(m.E, m.path) === best, `${tag}: path ${m.path} is not the shortest`);
    ok(countShortest(m.E, m.start, m.end, best) === 1, `${tag}: more than one shortest path`);
    const lp = layoutProblems(m.V, m.E);
    ok(lp.length === 0, `${tag}: layout: ${lp.join('; ')}`);
    ok(q.parts[q.parts.length - 1].answer === String(best), `${tag}: final distance part is wrong`);
    const steps = q.parts.filter(p => p.kind !== 'path').slice(0, -1).map(p => p.answer);
    ok(steps.join(',') === expectedSteps(m.E, m.start, m.end, level).join(','), `${tag}: steps ${steps.join(',')} differ from a fresh run of the algorithm`);
    ok(q.parts.some(p => p.kind === 'letter') === (level >= 2), `${tag}: box steps at the wrong level`);
    ok(q.parts.some(p => p.kind === 'path') === (level === 3), `${tag}: path step at the wrong level`);
    for (let i = 0; i <= q.parts.length; i++) ok(q.render!(i, false).startsWith('<svg'), `${tag}: no diagram at step ${i}`);
    parts += q.parts.length;
  }
  console.log(`Dijkstra level ${level}: ${(parts / D).toFixed(1)} steps per graph on average`);
}

// ---------------------------------------------------------------- networks
/** Faces of a straight-line drawing, traced round the edges (not from Euler's formula). */
function countFaces(g: Graph): number {
  const at = Object.fromEntries(g.V.map(v => [v.id, v]));
  const nb: Record<string, string[]> = {};
  for (const v of g.V) {
    nb[v.id] = g.E.filter(e => e.includes(v.id)).map(e => (e[0] === v.id ? e[1] : e[0]))
      .sort((a, b) => Math.atan2(at[a].y - v.y, at[a].x - v.x) - Math.atan2(at[b].y - v.y, at[b].x - v.x));
  }
  const seen = new Set<string>();
  let faces = 0;
  for (const [a, b] of g.E) for (const [u0, v0] of [[a, b], [b, a]]) {
    if (seen.has(u0 + v0)) continue;
    faces++;
    let u = u0, v = v0;
    while (!seen.has(u + v)) {
      seen.add(u + v);
      const l = nb[v], k = l.indexOf(u);
      const w = l[(k + 1) % l.length];
      u = v; v = w;
    }
  }
  return faces;
}
/** Can these degrees belong to a simple graph? (Havel–Hakimi) */
function graphical(d: number[]): boolean {
  let s = [...d].sort((a, b) => b - a);
  while (s.length && s[0] > 0) {
    const k = s.shift()!;
    if (k > s.length) return false;
    for (let i = 0; i < k; i++) { s[i]--; if (s[i] < 0) return false; }
    s.sort((a, b) => b - a);
  }
  return true;
}
const degOf = (g: Graph, id: string) => g.E.filter(e => e[0] === id || e[1] === id).length;

// every layout, every flip: nothing crosses or overlaps
for (const L of LAYOUTS) for (const fx of [false, true]) for (const fy of [false, true]) {
  const flip = (d: string) => (fx && d === 'e' ? 'w' : fx && d === 'w' ? 'e' : fy && d === 'n' ? 's' : fy && d === 's' ? 'n' : d);
  const g: Graph = {
    V: L.pts.map(([x, y, d], i) => ({ id: 'ABCDEFG'[i], x: fx ? 440 - x : x, y: fy ? 240 - y : y, dir: flip(d) as any })),
    E: L.edges.map(([a, b]) => ['ABCDEFG'[a], 'ABCDEFG'[b]] as [string, string]),
  };
  const lp = netLayoutProblems(g);
  ok(lp.length === 0, `layout ${LAYOUTS.indexOf(L)} flip ${fx}/${fy}: ${lp.join('; ')}`);
  ok(countFaces(g) === g.E.length - g.V.length + 2, `layout ${LAYOUTS.indexOf(L)}: traced faces do not fit Euler's formula`);
}

const NW = Number(process.env.NW || 300);
const typeCount: Record<string, number> = {};
for (const level of [1, 2, 3] as const) {
  for (let seed = 1; seed <= NW; seed++) {
    const q = generateDegrees(level, seed * 17 + level);
    const tag = `degrees L${level} seed ${seed}`;
    checkQuestion(q, tag);
    const m = q.meta;
    typeCount[`degrees ${m.type}${m.possible === false ? ' (no)' : ''}`] = (typeCount[`degrees ${m.type}${m.possible === false ? ' (no)' : ''}`] || 0) + 1;
    const ans = q.parts.map(p => p.answer);
    if (m.type === 'read') {
      const g: Graph = m.g;
      const mark = q.parts[2].label.match(/of (\w)/)![1];
      ok(ans[0] === String(g.V.length) && ans[1] === String(g.E.length), `${tag}: wrong counts`);
      ok(ans[2] === String(degOf(g, mark)), `${tag}: wrong degree of ${mark}`);
      ok(ans[3] === String(g.V.reduce((t, v) => t + degOf(g, v.id), 0)), `${tag}: wrong sum of degrees`);
      ok(q.svg!.includes('#f59e0b'), `${tag}: the vertex is not marked`);
    }
    if (m.type === 'edges-to-sum') ok(ans[0] === String(2 * m.e), `${tag}: wrong sum`);
    if (m.type === 'list') {
      const sum = m.degs.reduce((a: number, b: number) => a + b, 0);
      ok(ans[0] === String(sum), `${tag}: wrong sum`);
      ok(m.possible === graphical(m.degs) && m.possible === (sum % 2 === 0), `${tag}: ${m.degs} possible=${m.possible}`);
      ok(ans[1] === (m.possible ? 'yes' : 'no'), `${tag}: wrong choice`);
      if (m.possible) ok(ans[2] === String(sum / 2), `${tag}: wrong edges`);
      ok(m.degs.every((d: number) => d >= 1), `${tag}: a vertex of degree 0`);
    }
    if (m.type === 'formula') {
      ok(m.v + m.f === m.e + 2 && m.v >= 3 && m.f >= 2 && m.e <= 3 * m.v - 6, `${tag}: impossible graph ${m.v},${m.e},${m.f}`);
      ok(ans[0] === String(m[m.unknown]), `${tag}: wrong unknown`);
    }
    if (m.type === 'count') {
      ok(ans.join(',') === [m.g.V.length, m.g.E.length, countFaces(m.g)].join(','), `${tag}: counts ${ans} vs traced faces ${countFaces(m.g)}`);
      ok(netLayoutProblems(m.g).length === 0, `${tag}: layout`);
    }
  }
}

for (const level of [1, 2, 3] as const) {
  for (let seed = 1; seed <= NW; seed++) {
    const q = generateWalks(level, seed * 19 + level);
    const tag = `walks L${level} seed ${seed}`;
    checkQuestion(q, tag);
    const m = q.meta, g: Graph = m.g;
    typeCount[`walks ${m.type} ${m.want || m.kind || (m.closed ? 'cycle' : 'path')}`] = (typeCount[`walks ${m.type} ${m.want || m.kind || (m.closed ? 'cycle' : 'path')}`] || 0) + 1;
    ok(netLayoutProblems(g).length === 0, `${tag}: layout`);
    const adj = (a: string, b: string) => g.E.some(e => (e[0] === a && e[1] === b) || (e[0] === b && e[1] === a));
    if (m.type === 'name') {
      const w: string = m.w;
      ok(w.split('').slice(1).every((c, i) => adj(w[i], c)), `${tag}: ${w} does not follow the edges`);
      // classify again, a different way
      const es = w.split('').slice(1).map((c, i) => [w[i], c].sort().join(''));
      const closed = w[0] === w[w.length - 1];
      const vs = closed ? w.slice(1) : w;
      const want = new Set(es).size < es.length ? 'walk' : new Set(vs).size < vs.length ? (closed ? 'circuit' : 'trail') : closed ? 'cycle' : 'path';
      ok(q.parts[0].answer === want, `${tag}: ${w} is a ${want}, page says ${q.parts[0].answer}`);
    }
    if (m.type === 'euler') {
      const odd = g.V.filter(v => degOf(g, v.id) % 2 === 1).length;
      ok(q.parts[0].answer === String(odd), `${tag}: odd vertices`);
      const p0 = { kind: 'route', mode: 'euler', closed: false, adj: Object.fromEntries(g.V.map(v => [v.id, g.E.filter(e => e.includes(v.id)).map(e => (e[0] === v.id ? e[1] : e[0]))])) } as any;
      const any = findRoutes(p0.adj, 'euler', false, g.V.map(v => v.id), 1).length > 0;
      const circuit = findRoutes(p0.adj, 'euler', true, g.V.map(v => v.id), 50).some((r: string) => r[0] === r[r.length - 1]);
      const kind = !any ? 'neither' : circuit ? 'circuit' : 'trail';
      ok(q.parts[1].answer === kind, `${tag}: says ${q.parts[1].answer}, searching says ${kind}`);
      ok((q.parts.length === 3) === (kind !== 'neither'), `${tag}: write-it step at the wrong time`);
    }
    if (m.type === 'hamilton') ok(validRoute(q.parts[0] as RoutePart, q.parts[0].answer), `${tag}: shown answer is not Hamiltonian`);
  }
}
console.log(Object.entries(typeCount).map(([k, v]) => `${k}: ${v}`).join(' | '));
// every kind of question really comes up (at least 1 in 20 of its level)
for (const k of ['degrees read', 'degrees list', 'degrees list (no)', 'degrees edges-to-sum', 'degrees count', 'degrees formula',
  'walks name walk', 'walks name trail', 'walks name path', 'walks name circuit', 'walks name cycle',
  'walks euler circuit', 'walks euler trail', 'walks euler neither', 'walks hamilton path', 'walks hamilton cycle']) {
  ok((typeCount[k] || 0) >= NW / 20, `question type "${k}" came up ${typeCount[k] || 0} times in ${NW}`);
}

// ---------------------------------------------------------------- angle chase
// Each diagram is measured: every arc must measure what its label says (or the typed answer),
// and must sit between two drawn lines with no other line inside it.
type Pt = [number, number];
const sub = (a: Pt, b: Pt): Pt => [a[0] - b[0], a[1] - b[1]];
const len = (v: Pt) => Math.hypot(v[0], v[1]);
const angleAt = (o: Pt, p: Pt, r: Pt) => {
  const a = sub(p, o), b = sub(r, o);
  return Math.acos(Math.max(-1, Math.min(1, (a[0] * b[0] + a[1] * b[1]) / (len(a) * len(b))))) * 180 / Math.PI;
};
const distToSeg = (p: Pt, s: AngleSeg) => {
  const d = sub(s.b, s.a), t = Math.max(0, Math.min(1, ((p[0] - s.a[0]) * d[0] + (p[1] - s.a[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2)));
  return len(sub(p, [s.a[0] + t * d[0], s.a[1] + t * d[1]]));
};
const NA = Number(process.env.NA || 400);
const angleCount: Record<string, number> = {};
const angleTopic = SEAL9_TOPICS.angles;
for (const level of [1, 2, 3] as const) {
  for (let seed = 1; seed <= NA; seed++) {
    const q = angleTopic.generate(level, seed * 13 + level);
    const tag = `angles L${level} ${q.meta.type} seed ${seed}`;
    angleCount[`L${level} ${q.meta.type}`] = (angleCount[`L${level} ${q.meta.type}`] || 0) + 1;
    ok(ANGLE_LEVEL_ITEMS[level].includes(q.meta.type), `${tag}: type not in this level`);
    checkQuestion(q, tag);
    const f: AngleFig = q.meta.fig, answers: Record<string, number> = q.meta.answers;
    // the parts are the lettered angles, in the diagram, with the right answers
    const letters = f.arcs.filter(c => c.unknown).map(c => c.text.replace('°', ''));
    ok(letters.length === q.parts.length && q.parts.every(p => letters.includes(p.label.replace(' =', ''))), `${tag}: parts ${q.parts.map(p => p.label)} do not match the diagram ${letters}`);
    q.parts.forEach(p => {
      ok(p.answer === String(answers[p.label.replace(' =', '')]), `${tag}: ${p.label} ${p.answer} is not the drawn angle`);
      ok(p.suffix === '°' && /^\d+$/.test(p.answer) && Number(p.answer) > 0 && Number(p.answer) < 180, `${tag}: answer ${p.answer} is not a whole angle under 180°`);
      ok(!!angleTopic.slipLabels[p.code || ''], `${tag}: no "Things to watch" name for ${p.code}`);
      for (const sl of p.slips || []) ok(!!angleTopic.slipLabels[sl.code] && sl.value !== p.answer, `${tag}: slip ${sl.code} unnamed or equal to the answer`);
    });
    if (level === 3) ok(q.parts.length === 2 && q.parts[0].label === 'y =' && q.parts[1].label === 'x =', `${tag}: two steps should be y then x`);
    else ok(q.parts.length === 1, `${tag}: one step should have one part`);
    for (const c of f.arcs) {
      const size = angleAt(c.at, c.p1, c.p2);
      const want = c.unknown ? answers[c.text.replace('°', '')] : Number(c.text.replace('°', ''));
      ok(Math.abs(size - want) < 0.01, `${tag}: angle labelled ${c.text} measures ${size.toFixed(2)}° (should be ${want}°)`);
      ok(c.unknown ? /^[a-z]°$/.test(c.text) : /^\d+°$/.test(c.text), `${tag}: odd label ${c.text}`);
      ok(q.svg!.includes(`>${c.text}</text>`), `${tag}: label ${c.text} not drawn`);
      // both arms are drawn lines through the corner, and reach well past the arc
      for (const p of [c.p1, c.p2]) {
        const u = sub(p, c.at), k = (arcRadius(size) + 10) / len(u);
        const far: Pt = [c.at[0] + u[0] * k, c.at[1] + u[1] * k];
        ok(f.segs.some(s => !s.dash && distToSeg(c.at, s) < 0.01 && distToSeg(far, s) < 0.01), `${tag}: an arm of ${c.text} is not a drawn line`);
      }
      // no other line leaves the corner inside the angle
      for (const s of f.segs) {
        if (distToSeg(c.at, s) > 0.01) continue;
        for (const end of [s.a, s.b]) {
          if (len(sub(end, c.at)) < 1) continue;
          const a1 = angleAt(c.at, c.p1, end), a2 = angleAt(c.at, end, c.p2);
          ok(!(a1 > 1 && a2 > 1 && Math.abs(a1 + a2 - size) < 0.01), `${tag}: a line cuts through the angle ${c.text}`);
        }
      }
    }
    // two arcs never mark the same angle
    f.arcs.forEach((c, i) => f.arcs.forEach((d, j) => {
      if (j <= i || len(sub(c.at, d.at)) > 0.01) return;
      const bis = (a: typeof c): Pt => { const u = sub(a.p1, a.at), v = sub(a.p2, a.at); return [u[0] / len(u) + v[0] / len(v), u[1] / len(u) + v[1] / len(v)]; };
      ok(angleAt([0, 0], bis(c), bis(d)) > 1, `${tag}: ${c.text} and ${d.text} mark the same angle`);
    }));
    // arrows only on lines that really are parallel; equal-side marks only on equal sides
    const arrowed = f.segs.filter(s => s.arrows), ticked = f.segs.filter(s => s.ticks);
    ok(arrowed.length !== 1, `${tag}: only one line has arrows`);
    for (const s of arrowed) {
      const u = sub(s.b, s.a), v = sub(arrowed[0].b, arrowed[0].a);
      ok(Math.abs(u[0] * v[1] - u[1] * v[0]) / (len(u) * len(v)) < 1e-9 && u[0] * v[0] + u[1] * v[1] > 0, `${tag}: arrowed lines are not parallel (or point opposite ways)`);
    }
    ok(ticked.length !== 1, `${tag}: only one side has a mark`);
    for (const s of ticked) ok(Math.abs(len(sub(s.b, s.a)) - len(sub(ticked[0].b, ticked[0].a))) < 0.01, `${tag}: marked sides are not equal`);
    ok(ticked.length === 0 || ['iso', 'iso-line'].includes(q.meta.type), `${tag}: equal-side marks on a triangle that is not isosceles`);
    const lp = anglesLayoutProblems(f);
    ok(lp.length === 0, `${tag}: ${lp[0]}`);
    // read the drawing itself: each label sits inside its own angle and clear of every line and other label
    const num = (s: string, k: string) => Number(s.match(new RegExp(`${k}="(-?[\\d.]+)"`))![1]);
    const lines = [...q.svg!.matchAll(/<line [^>]*>/g)].map(m => m[0]).filter(l => !/stroke-width="2.2"/.test(l))
      .map(l => ({ a: [num(l, 'x1'), num(l, 'y1')] as Pt, b: [num(l, 'x2'), num(l, 'y2')] as Pt }));
    const texts = [...q.svg!.matchAll(/<text ([^>]*)>([^<]*)<\/text>/g)].map(m => ({ x: num(m[1], 'x'), y: num(m[1], 'y'), t: m[2] }));
    ok(texts.length === f.arcs.length && lines.length === f.segs.length, `${tag}: drawing has ${texts.length} labels and ${lines.length} lines`);
    texts.forEach((tx, i) => {
      const w = tx.t.length * 9, h = 16;
      for (const l of lines) {
        const L = len(sub(l.b, l.a));
        for (let t = 0; t <= L; t += 0.5) {
          const x = l.a[0] + (l.b[0] - l.a[0]) * t / L, y = l.a[1] + (l.b[1] - l.a[1]) * t / L;
          if (Math.abs(x - tx.x) < w / 2 && Math.abs(y - tx.y) < h / 2) { fail(`${tag}: label ${tx.t} is drawn over a line`); break; }
        }
      }
      texts.forEach((o, j) => { if (j > i) ok(Math.abs(tx.x - o.x) > (w + o.t.length * 9) / 2 || Math.abs(tx.y - o.y) > h, `${tag}: labels ${tx.t} and ${o.t} overlap`); });
      const c = f.arcs[i];   // labels are drawn in the same order as the arcs
      const size = angleAt(c.at, c.p1, c.p2), L: Pt = [tx.x, tx.y];
      ok(Math.abs(angleAt(c.at, c.p1, L) + angleAt(c.at, L, c.p2) - size) < 0.5 && len(sub(L, c.at)) < 130, `${tag}: label ${tx.t} is not inside its own angle`);
    });
    // every step has its named misconception (around a point, 180° − the rest is often below 0)
    if (q.meta.type !== 'point') q.parts.forEach(p => ok(reachableSlips(p).length > 0, `${tag}: ${p.label} has no named misconception`));
  }
}
console.log(Object.entries(angleCount).map(([k, v]) => `${k}: ${v}`).join(' | '));
for (const level of [1, 2, 3] as const) for (const t of new Set(ANGLE_LEVEL_ITEMS[level])) {
  ok((angleCount[`L${level} ${t}`] || 0) >= NA / 20, `angle type "${t}" came up ${angleCount[`L${level} ${t}`] || 0} times in ${NA} at level ${level}`);
}
for (const t of ANGLE_TYPES) ok([1, 2, 3].some(l => ANGLE_LEVEL_ITEMS[l as 1 | 2 | 3].includes(t)), `angle type ${t} is in no level`);

// ---------------------------------------------------------------- similar triangles
// Both pages are measured from the drawing: drawn lengths are in proportion to their labels,
// marked angles measure what they say, and the right answer follows from the labels alone.
type SP = [number, number];
const dst = (a: SP, b: SP) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const rel = (a: number, b: number) => Math.abs(a - b) / Math.max(Math.abs(a), Math.abs(b), 1e-9);

/** The drawing with the italic letters inside a label joined back up (still one label). */
const plain = (svg: string) => svg.replace(/<\/?tspan[^>]*>/g, '');
/** Read the drawing: every label clear of every line and of every other label. */
function svgLabelsClear(svg: string, tag: string, wantLabels: number, wantLines: number) {
  svg = plain(svg);
  const num = (s: string, k: string) => Number(s.match(new RegExp(`${k}="(-?[\\d.]+)"`))![1]);
  const lines = [...svg.matchAll(/<line [^>]*>/g)].map(m => m[0])
    .map(l => ({ a: [num(l, 'x1'), num(l, 'y1')] as SP, b: [num(l, 'x2'), num(l, 'y2')] as SP }));
  const texts = [...svg.matchAll(/<text ([^>]*)>([^<]*)<\/text>/g)].map(m => ({ x: num(m[1], 'x'), y: num(m[1], 'y'), t: m[2], size: num(m[1], 'font-size') }));
  ok(texts.length === wantLabels && lines.length === wantLines, `${tag}: drawing has ${texts.length} labels and ${lines.length} lines (want ${wantLabels}, ${wantLines})`);
  // arrowheads and right-angle marks count as lines too
  for (const m of svg.matchAll(/<polyline points="([^"]*)"/g)) {
    const pts = m[1].trim().split(/\s+/).map(p => p.split(',').map(Number) as SP);
    for (let i = 0; i + 1 < pts.length; i++) lines.push({ a: pts[i], b: pts[i + 1] });
  }
  const wOf = (t: { t: string; size: number }) => t.t.replace('°', '').length * t.size * 0.5 + (t.t.includes('°') ? 4 : 0);
  texts.forEach((tx, i) => {
    const w = wOf(tx), h = tx.size * 0.8;
    for (const l of lines) {
      const L = dst(l.a, l.b);
      for (let t = 0; t <= L; t += 0.5) {
        const x = l.a[0] + (l.b[0] - l.a[0]) * t / L, y = l.a[1] + (l.b[1] - l.a[1]) * t / L;
        if (Math.abs(x - tx.x) < w / 2 && Math.abs(y - tx.y) < h / 2) { fail(`${tag}: label ${tx.t} is drawn over a line`); break; }
      }
    }
    texts.forEach((o, j) => { if (j > i) ok(Math.abs(tx.x - o.x) > (w + wOf(o)) / 2 || Math.abs(tx.y - o.y) > (h + o.size * 0.8) / 2, `${tag}: labels ${tx.t} and ${o.t} overlap`); });
  });
}

/** Every labelled length in a group, drawn length ÷ value, is the same. */
function proportional(items: { a: SP; b: SP; v: number; name: string }[], tag: string) {
  if (items.length < 2) return;
  const unit = dst(items[0].a, items[0].b) / items[0].v;
  for (const it of items) ok(rel(dst(it.a, it.b) / it.v, unit) < 1e-6, `${tag}: ${it.name} is drawn ${(dst(it.a, it.b) / unit).toFixed(2)} long, labelled ${it.v}`);
}
const angAt = (V: SP[], i: number) => angleAt(V[i] as Pt, V[(i + 2) % 3] as Pt, V[(i + 1) % 3] as Pt);
const sortedAngles = (V: SP[]) => [0, 1, 2].map(i => angAt(V, i)).sort((a, b) => a - b);

/** Which similarity tests the marked facts prove, worked out from the labels only. */
function testsShown(t1: SimTri, t2: SimTri): string[] {
  const out: string[] = [];
  const sv = (t: SimTri) => t.side.map(v => (v === null ? null : Number(v)));
  const av = (t: SimTri, i: number) => (t.right === i ? 90 : t.angle[i] === null ? null : Number(t.angle[i]!.replace('°', '')));
  const s1 = sv(t1), s2 = sv(t2);
  const sameRatios = (a: number[], b: number[]) => { const x = [...a].sort((p, q) => p - q), y = [...b].sort((p, q) => p - q); return x.every((v, i) => rel(y[i] / v, y[0] / x[0]) < 1e-9); };
  if (s1.every(v => v !== null) && s2.every(v => v !== null) && sameRatios(s1 as number[], s2 as number[])) out.push('SSS');
  // SAS: a marked angle with both of its sides labelled, in both triangles
  const sas = (t: SimTri, s: (number | null)[]) => [0, 1, 2].filter(i => av(t, i) !== null && s[(i + 2) % 3] !== null && s[i] !== null)
    .map(i => ({ ang: av(t, i)!, sides: [s[(i + 2) % 3]!, s[i]!] }));
  if (sas(t1, s1).some(a => sas(t2, s2).some(b => a.ang === b.ang && sameRatios(a.sides, b.sides)))) out.push('SAS');
  const angles = (t: SimTri) => { const a = [0, 1, 2].map(i => av(t, i)); const known = a.filter(x => x !== null) as number[]; return known.length >= 2 ? (known.length === 2 ? [...known, 180 - known[0] - known[1]] : known).sort((p, q) => p - q) : null; };
  const A1 = angles(t1), A2 = angles(t2);
  if (A1 && A2 && A1.every((v, i) => v === A2[i])) out.push('AAA');
  const rhs = (t: SimTri, s: (number | null)[]) => (t.right === null ? null : (() => { const h = (t.right! + 1) % 3; const legs = [(h + 1) % 3, (h + 2) % 3].filter(j => s[j] !== null); return s[h] !== null && legs.length ? { h: s[h]!, legs: legs.map(j => s[j]!) } : null; })());
  const r1 = rhs(t1, s1), r2 = rhs(t2, s2);
  if (r1 && r2 && r1.legs.some(a => r2.legs.some(b => rel(b / a, r2.h / r1.h) < 1e-9))) out.push('RHS');
  return out;
}

const NS = Number(process.env.NS || 300);
const simCount: Record<string, number> = {};
const simTests = SEAL9_TOPICS.simtests, simFind = SEAL9_TOPICS.simfind;
for (const level of [1, 2, 3] as const) {
  for (let seed = 1; seed <= NS; seed++) {
    // every kind at every level, as well as the random pick
    const lvKinds = [...new Set(TEST_LEVEL_ITEMS[level])];
    const q = simTests.generate(level, seed * 17 + level, seed % 2 ? lvKinds[(seed >> 1) % lvKinds.length] : undefined);
    const kind: TestKind = q.meta.kind;
    const tag = `simtests L${level} ${kind} seed ${seed}`;
    simCount[`tests L${level} ${kind}`] = (simCount[`tests L${level} ${kind}`] || 0) + 1;
    ok(TEST_LEVEL_ITEMS[level].includes(kind), `${tag}: kind not in this level`);
    checkQuestion(q, tag);
    const p = q.parts[0] as ChoicePart;
    ok(p.kind === 'choice', `${tag}: the first part should be the test`);
    ok(q.parts.length === (level === 3 && p.answer !== 'NS' ? 4 : 1), `${tag}: ${q.parts.length} parts`);
    if (level === 3) {
      // the corners are named; each row maps a left corner to the right corner with the same angle
      const [ta, tb]: SimTri[] = q.meta.tris;
      ok(!!ta.names && !!tb.names && new Set([...ta.names!, ...tb.names!]).size === 6, `${tag}: corner names ${ta.names} ${tb.names}`);
      const L1 = ta.names!.slice().sort(), L2 = tb.names!.slice().sort();
      ok(!L1.every((a, j) => tb.names![ta.names!.indexOf(a)] === L2[j]), `${tag}: the corners match in letter order`);
      const rows = q.parts.slice(1) as _LP[];
      rows.forEach((r, j) => {
        ok(r.kind === 'letter' && r.label === `${L1[j]} ↦`, `${tag}: row ${j} is "${r.label}"`);
        const ia = ta.names!.indexOf(L1[j]), ib = tb.names!.indexOf(r.answer);
        ok(Math.abs(angAt(ta.V as SP[], ia) - angAt(tb.V as SP[], ib)) < 0.01, `${tag}: ${L1[j]} ↦ ${r.answer} but the angles are ${angAt(ta.V as SP[], ia).toFixed(1)} and ${angAt(tb.V as SP[], ib).toFixed(1)}`);
        // letters already used can't be typed; the rest can
        const used = rows.slice(0, j).map(x => x.answer);
        ok(r.allowed.slice().sort().join() === L2.filter(l => !used.includes(l)).join(), `${tag}: row ${j} allows ${r.allowed}`);
        for (const u of used) ok(press(advanceTo(q, j + 1), q, u).event === 'reject', `${tag}: row ${j}: used letter ${u} not rejected`);
        // matching by letter order is a named misconception
        if (L2[j] !== r.answer && !used.includes(L2[j])) ok((r.slips || []).some(s => s.value === L2[j] && s.code === 'map-order'), `${tag}: row ${j}: no letter-order slip`);
        for (const s of r.slips || []) ok(!!simTests.slipLabels[s.code], `${tag}: no name for ${s.code}`);
        // 3 misses reveal the corner, and it can then be typed
        const wrongL = r.allowed.find(l => l !== r.answer);
        if (wrongL) {
          let st = advanceTo(q, j + 1);
          for (let m = 0; m < 3; m++) st = press(st, q, wrongL).state;
          ok(st.misses === 3 && st.reveal === r.answer && st.cur === j + 1, `${tag}: row ${j}: no reveal`);
          const x = press(st, q, r.answer);
          ok(x.event === (j === rows.length - 1 ? 'solved' : 'part'), `${tag}: row ${j}: revealed letter gave ${x.event}`);
        }
      });
      // tapping a corner types it
      ok((q.svg!.match(/class="cb-letter"/g) || []).length === 6, `${tag}: corners can't be tapped`);
    }
    ok(p.options.map(o => o.value).join() === (level === 3 ? 'SSS,SAS,AAA,RHS,NS' : 'SSS,SAS,AAA,RHS'), `${tag}: options ${p.options.map(o => o.value)}`);
    ok((p.traps || []).map(t => t.key).join() === 'aas,asa', `${tag}: AAS and ASA are not traps`);
    for (const s of [...(p.slips || []), ...(p.traps || []).map(t => t.slip)]) ok(!!simTests.slipLabels[s.code], `${tag}: no "Things to watch" name for ${s.code}`);
    ok(!!simTests.slipLabels[p.code || ''], `${tag}: no name for ${p.code}`);
    const [t1, t2]: SimTri[] = q.meta.tris;
    for (const [t, nm] of [[t1, 'left'], [t2, 'right']] as [SimTri, string][]) {
      proportional(t.side.map((v, j) => (v === null ? null : { a: t.V[j] as SP, b: t.V[(j + 1) % 3] as SP, v: Number(v), name: `${nm} side ${v}` })).filter(Boolean) as any, tag);
      t.angle.forEach((a, i) => { if (a) ok(Math.abs(angAt(t.V as SP[], i) - Number(a.replace('°', ''))) < 0.01, `${tag}: ${nm} angle ${a} measures ${angAt(t.V as SP[], i).toFixed(2)}`); });
      if (t.right !== null) ok(Math.abs(angAt(t.V as SP[], t.right) - 90) < 0.01, `${tag}: ${nm} right-angle mark is not 90°`);
      ok(sortedAngles(t.V as SP[]).every(a => a > 20), `${tag}: ${nm} triangle has a very thin corner`);
    }
    // the answer follows from the marked facts alone, and agrees with the drawn shapes
    const shown = testsShown(t1, t2);
    const gap = Math.max(...sortedAngles(t1.V as SP[]).map((a, i) => Math.abs(a - sortedAngles(t2.V as SP[])[i])));
    if (p.answer === 'NS') {
      ok(shown.length === 0, `${tag}: answer Not similar, but the labels show ${shown}`);
      ok(gap > 2.9, `${tag}: answer Not similar, but the shapes match (gap ${gap.toFixed(2)}°)`);
    } else {
      ok(shown.length === 1 && shown[0] === p.answer, `${tag}: answer ${p.answer}, but the labels show [${shown}]`);
      ok(gap < 0.01, `${tag}: answer ${p.answer}, but the shapes differ by ${gap.toFixed(2)}°`);
    }
    // the right-angle mark only where it belongs; no right angles hiding in the other kinds
    // level 1: the second triangle is never flipped, and turned by only a few degrees
    {
      const cross = (V: SP[]) => (V[1][0] - V[0][0]) * (V[2][1] - V[0][1]) - (V[1][1] - V[0][1]) * (V[2][0] - V[0][0]);
      const dir = (V: SP[]) => Math.atan2(V[1][1] - V[0][1], V[1][0] - V[0][0]) * 180 / Math.PI;
      const flipped = Math.sign(cross(t1.V as SP[])) !== Math.sign(cross(t2.V as SP[]));
      const turn = Math.abs(((dir(t2.V as SP[]) - dir(t1.V as SP[])) % 360 + 540) % 360 - 180);
      if (level === 1) ok(!flipped && turn < 10, `${tag}: level 1 pair is ${flipped ? 'flipped' : `turned ${turn.toFixed(0)}°`}`);
      if (level === 1 && kind === 'AAA-right') ok(t1.angle.join() === t2.angle.join(), `${tag}: level 1 AAA should mark the same angles`);
      simCount[`L${level} ${flipped ? 'flipped' : 'not flipped'}`] = (simCount[`L${level} ${flipped ? 'flipped' : 'not flipped'}`] || 0) + 1;
    }
    // a right angle is always RHS or AAA (or Not similar), never SAS; AAA with a right angle gives no sides
    if (t1.right !== null || t2.right !== null) {
      ok(['RHS', 'AAA', 'NS'].includes(p.answer), `${tag}: right angle, but the answer is ${p.answer}`);
      if (p.answer === 'AAA') ok([t1, t2].every(t => t.right !== null && t.side.every(v => v === null)), `${tag}: AAA with a right angle should show no sides`);
      if (p.answer === 'RHS') ok([t1, t2].every(t => t.right !== null && t.side[(t.right! + 1) % 3] !== null), `${tag}: RHS without the hypotenuse`);
    }
    // a written angle is never close to 90° (that would look like a right angle that is not marked)
    for (const t of [t1, t2]) for (const a of t.angle) if (a) ok(Math.abs(Number(a.replace('°', '')) - 90) >= 10, `${tag}: angle ${a} is close to a right angle`);
    if (!['AAA-right', 'RHS', 'NS-rhs'].includes(kind)) for (const t of [t1, t2]) ok(sortedAngles(t.V as SP[]).every(a => Math.abs(a - 90) > 4), `${tag}: an unmarked right angle`);
    const fig: SFig = q.meta.fig;
    const lp = simLayoutProblems(fig);
    ok(lp.length === 0, `${tag}: ${lp[0]}`);
    svgLabelsClear(q.svg!, tag, fig.sides.length + fig.arcs.length + fig.corners.length, 6);
  }
}

for (const level of [1, 2, 3] as const) {
  for (let seed = 1; seed <= NS; seed++) {
    const q = simFind.generate(level, seed * 19 + level);
    const kind: FindKind = q.meta.kind;
    const tag = `simfind L${level} ${kind} seed ${seed}`;
    simCount[`find L${level} ${kind}`] = (simCount[`find L${level} ${kind}`] || 0) + 1;
    ok(FIND_LEVEL_ITEMS[level].includes(kind), `${tag}: kind not in this level`);
    checkQuestion(q, tag);
    const parts = q.parts as NumberPart[];
    const byLabel = (l: string) => parts.find(x => x.label === l);
    const sf = parts[0];
    const k = numValue(sf.answer);
    // the label says which way round: from the first triangle in the statement to the second
    const stmt = q.prompt.match(/(Δ[A-Z]{3}) \|\|\| (Δ[A-Z]{3})/);
    ok(!!stmt && sf.label === `scale factor from ${stmt[1]} to ${stmt[2]} =`, `${tag}: scale factor label "${sf.label}" for "${q.prompt}"`);
    // a ratio typed as written in the diagram (e.g. 10/4) turns green, then must be simplified
    const gcdT = (a: number, b: number): number => (b ? gcdT(b, a % b) : a);
    for (const f of sf.forms || []) if (f.includes('/')) { const [a, b] = f.split('/').map(Number); ok(gcdT(a, b) === 1, `${tag}: ${f} is accepted but not simplified`); }
    for (const u of sf.unsimplified || []) {
      const [a, b] = u.split('/').map(Number);
      ok(gcdT(a, b) > 1 && rel(a / b, k) < 1e-9, `${tag}: unsimplified ${u} is not the scale factor unsimplified`);
      let st = createTyping(), last = '';
      for (const ch of u) { const r = press(st, q, ch); last = r.event; st = r.state; }
      ok(last === 'held' && st.held === u && st.cur === 0 && st.buf === '', `${tag}: typing ${u} gave ${last}`);
      const st0 = st;
      for (const ch of u) { const r = press(st, q, ch); last = r.event; st = r.state; if (r.event !== 'typed') break; }
      ok(last === 'wrong' && st.cur === 0 && st.held === u, `${tag}: ${u} accepted again as the simplified answer (${last})`);
      st = st0;
      for (const ch of sf.answer) { const r = press(st, q, ch); last = r.event; st = r.state; }
      ok(last === 'part' && st.cur === 1 && !st.held, `${tag}: simplified ${sf.answer} after ${u} gave ${last}`);
    }
    if (level > 1) for (const sl2 of sf.slips || []) ok(!(sf.unsimplified || []).includes(sl2.value), `${tag}: ${sl2.value} is both a slip and right`);
    ok(rel(k, q.meta.scale) < 1e-9, `${tag}: scale factor ${sf.answer} is not ${q.meta.scale}`);
    for (const x of parts) {
      ok(!!simFind.slipLabels[x.code || ''], `${tag}: no name for ${x.code}`);
      for (const s of x.slips || []) ok(!!simFind.slipLabels[s.code], `${tag}: no "Things to watch" name for ${s.code}`);
      if (x.label !== 'AB =') ok(reachableSlips(x).length > 0, `${tag}: ${x.label} has no named misconception`);
      ok(numValue(x.answer) > 0 && Number.isFinite(numValue(x.answer)), `${tag}: odd answer ${x.answer}`);
    }
    // the scale factor's spellings by level
    if (level === 1) ok([2, 3, 4].includes(k) && /^\d$/.test(sf.answer), `${tag}: L1 scale factor ${sf.answer}`);
    if (level === 2 && kind === 'pair') ok([1.5, 2.5, 0.5, 2, 3].includes(k), `${tag}: L2 scale factor ${sf.answer}`);
    if (level === 3 && kind === 'pair') ok(['1/3', '2/3', '0.75', '4/3', '1.5'].includes(sf.answer), `${tag}: L3 scale factor ${sf.answer}`);
    // the upside-down scale factor is always a named misconception
    ok((sf.slips || []).some(s => s.code === 'sf-upside-down' && rel(numValue(s.value), 1 / k) < 1e-9), `${tag}: no upside-down slip`);
    const ansOf = (t: string) => { const pp = byLabel(`${t} =`); return pp ? numValue(pp.answer) : NaN; };
    const fig: SFig = q.meta.fig;
    const lp = simLayoutProblems(fig);
    ok(lp.length === 0, `${tag}: ${lp[0]}`);
    if (kind === 'pair') {
      const orig: SimTri = q.meta.orig, img: SimTri = q.meta.image;
      ok(q.prompt.startsWith(`Δ${orig.names!.join('')} ||| Δ${img.names!.join('')}.`), `${tag}: statement does not name the original first`);
      // matching corners have equal angles, so the statement is true
      for (let i = 0; i < 3; i++) ok(Math.abs(angAt(orig.V as SP[], i) - angAt(img.V as SP[], i)) < 1e-6, `${tag}: corner ${orig.names![i]} does not match ${img.names![i]}`);
      const val = (t: SimTri, j: number) => (t.side[j] === null ? null : t.unknown?.[j] ? ansOf(t.side[j]!) : Number(t.side[j]));
      for (const [t, nm] of [[orig, 'original'], [img, 'image']] as [SimTri, string][]) {
        proportional([0, 1, 2].filter(j => val(t, j) !== null).map(j => ({ a: t.V[j] as SP, b: t.V[(j + 1) % 3] as SP, v: val(t, j)!, name: `${nm} ${t.side[j]}` })), tag);
      }
      // every side labelled in both triangles is in the ratio of the scale factor (this checks x and y)
      let pairs = 0;
      for (let j = 0; j < 3; j++) {
        const a = val(orig, j), b = val(img, j);
        if (a === null || b === null) continue;
        pairs++;
        ok(rel(b / a, k) < 1e-9, `${tag}: ${img.names![j]}${img.names![(j + 1) % 3]} ÷ ${orig.names![j]}${orig.names![(j + 1) % 3]} is ${b / a}, not the scale factor ${k}`);
      }
      ok(pairs === parts.length, `${tag}: ${pairs} matched pairs for ${parts.length} parts`);
      ok(orig.unknown!.filter(Boolean).length + img.unknown!.filter(Boolean).length === parts.length - 1, `${tag}: unknowns do not match the parts`);
      if (level === 1) ok(parts.length === 2 && parts[1].label === 'x =', `${tag}: L1 should be scale factor then x`);
      svgLabelsClear(q.svg!, tag, fig.sides.length + fig.corners.length, 6);
    } else {
      const pt: Record<string, SP> = q.meta.points;
      // the whole figure is drawn to scale: every labelled length, x and y included
      const L: Record<string, number> = q.meta.lengths;
      const items = fig.sides.map(s => ({ a: s.a as SP, b: s.b as SP, v: s.unknown ? ansOf(s.text) : Number(s.text), name: s.text }));
      ok(items.every(it => Number.isFinite(it.v)), `${tag}: a label has no value`);
      proportional(items, tag);
      const unit = dst(items[0].a, items[0].b) / items[0].v;
      const on = (p: SP, a: SP, b: SP) => Math.abs(dst(a, p) + dst(p, b) - dst(a, b)) < 1e-6;
      const arrowed = fig.segs.filter(s => s.arrows);
      ok(arrowed.length === 2, `${tag}: ${arrowed.length} arrowed lines`);
      const u = [arrowed[0].b[0] - arrowed[0].a[0], arrowed[0].b[1] - arrowed[0].a[1]], v = [arrowed[1].b[0] - arrowed[1].a[0], arrowed[1].b[1] - arrowed[1].a[1]];
      ok(Math.abs(u[0] * v[1] - u[1] * v[0]) / (Math.hypot(u[0], u[1]) * Math.hypot(v[0], v[1])) < 1e-9 && u[0] * v[0] + u[1] * v[1] > 0, `${tag}: arrowed lines are not parallel (or point opposite ways)`);
      if (kind === 'cross') {
        ok(on(pt.C, pt.A, pt.E) && on(pt.C, pt.B, pt.D), `${tag}: C is not where AE and BD cross`);
        ok(rel(dst(pt.E, pt.D) / dst(pt.A, pt.B), k) < 1e-9, `${tag}: ED ÷ AB is not the scale factor`);
        ok(q.prompt.startsWith('AB ∥ DE, so ΔABC ||| ΔEDC.'), `${tag}: prompt ${q.prompt}`);
        svgLabelsClear(q.svg!, tag, fig.sides.length + fig.corners.length, 4);
      } else {
        ok(on(pt.D, pt.A, pt.B) && on(pt.E, pt.A, pt.C), `${tag}: D or E is not on the sides`);
        const big = dst(pt.A, pt.B) / dst(pt.A, pt.D);
        ok(rel(k, q.meta.reverse ? 1 / big : big) < 1e-9, `${tag}: scale factor is not AB ÷ AD`);
        ok(q.prompt.startsWith(q.meta.reverse ? 'DE ∥ BC, so ΔABC ||| ΔADE.' : 'DE ∥ BC, so ΔADE ||| ΔABC.'), `${tag}: prompt ${q.prompt}`);
        if (kind === 'nested') ok((sf.slips || []).some(s => s.code === 'part-side'), `${tag}: no "used DB" slip`);
        if (kind === 'nested-part') {
          ok(rel(ansOf('AB'), dst(pt.A, pt.B) / unit) < 1e-9, `${tag}: AB = ${ansOf('AB')} is not the drawn AB`);
          ok(rel(ansOf('x'), dst(pt.D, pt.B) / unit) < 1e-9, `${tag}: x is not DB`);
        }
        ok(L.AB === L.AD + L.DB, `${tag}: AB is not AD + DB`);
        svgLabelsClear(q.svg!, tag, fig.sides.length + fig.corners.length, 4);
      }
    }
  }
}
console.log(Object.entries(simCount).map(([k, v]) => `${k}: ${v}`).join(' | '));
for (const level of [1, 2, 3] as const) {
  for (const t of new Set(TEST_LEVEL_ITEMS[level])) ok((simCount[`tests L${level} ${t}`] || 0) >= NS / 25, `similarity test "${t}" came up ${simCount[`tests L${level} ${t}`] || 0} times in ${NS} at level ${level}`);
  for (const t of new Set(FIND_LEVEL_ITEMS[level])) ok((simCount[`find L${level} ${t}`] || 0) >= NS / 25, `find x "${t}" came up ${simCount[`find L${level} ${t}`] || 0} times in ${NS} at level ${level}`);
}
for (const t of TEST_KINDS) ok([1, 2, 3].some(l => TEST_LEVEL_ITEMS[l as 1 | 2 | 3].includes(t)), `similarity kind ${t} is in no level`);
for (const t of FIND_KINDS) ok([1, 2, 3].some(l => FIND_LEVEL_ITEMS[l as 1 | 2 | 3].includes(t)), `find x kind ${t} is in no level`);
// every level has all four tests (and Level 3 also has Not similar)
for (const level of [1, 2, 3] as const) ok(Object.keys(TEST_GROUPS[level]).sort().join() === (level === 3 ? 'AAA,NS,RHS,SAS,SSS' : 'AAA,RHS,SAS,SSS'), `simtests L${level}: tests ${Object.keys(TEST_GROUPS[level])}`);
// each round's plan: every answer comes up, the answers share the round evenly, and the
// same answer never comes up 3 times in a row (also across the join between two plans)
for (const level of [1, 2, 3] as const) {
  const n = simTests.levels[level].roundLength;
  const groups = TEST_GROUPS[level], answers = Object.keys(groups);
  for (let seed = 1; seed <= 400; seed++) {
    let prev: string[] = [];
    let all: string[] = [];
    for (let r = 0; r < 3; r++) {
      const d = simTestsDeck(level, n, prev, seed * 31 + r);
      const tag = `simtests deck L${level} seed ${seed} part ${r}`;
      ok(d.kinds.length === n && d.answers.length === n, `${tag}: ${d.kinds.length} questions`);
      const c = answers.map(a => d.answers.filter(x => x === a).length);
      ok(Math.min(...c) >= 1 && Math.max(...c) - Math.min(...c) <= 1, `${tag}: counts ${c}`);
      d.kinds.forEach((k, j) => ok(groups[d.answers[j]].includes(k as TestKind), `${tag}: ${k} is not a ${d.answers[j]} question`));
      all = [...all, ...d.answers];
      prev = all.slice(-2);
    }
    for (let j = 2; j < all.length; j++) ok(!(all[j] === all[j - 1] && all[j] === all[j - 2]), `simtests deck L${level} seed ${seed}: ${all[j]} 3 times in a row at ${j}`);
  }
  // the kinds within an answer are spread out over a round (e.g. both SAS kinds come up),
  // and over many rounds every kind comes up
  for (const a of answers) if (groups[a].length > 1) {
    let spread = 0;
    const seen = new Set<string>();
    for (let seed = 1; seed <= 100; seed++) {
      const d = simTestsDeck(level, n, [], seed);
      const mine = d.kinds.filter((_, j) => d.answers[j] === a);
      mine.forEach(k => seen.add(k));
      if (new Set(mine).size === Math.min(mine.length, new Set(groups[a]).size)) spread++;
    }
    ok(spread === 100, `simtests deck L${level}: the ${a} kinds were spread in only ${spread} of 100 rounds`);
    ok(groups[a].every(k => seen.has(k)), `simtests deck L${level}: some ${a} kinds never came up`);
  }
}

// typed AAS mid-way does not fill in AAA too early (the early-stop rule)
{
  const q = simTests.generate(1, 5);
  let s = createTyping();
  for (const k of 'aa') s = press(s, q, k).state;
  ok(!s.solved && s.buf === 'aa', 'simtests: "aa" filled in an option before AAS could be finished');
}

// ---------------------------------------------------------------- circles
// Every drawing is measured: points sit on the circle (or outside it, for tangents), every
// marked angle measures what its label says, and every answer is worked out again from the
// drawn points by name (∠AOB, AM, d, r, PB) or from the labels with x put in.
const evalExpr = (t: string, x: number) => {
  const s = t.replace(/[()°\s]/g, '').replace(/−/g, '-').replace(/cm$/, '');
  if (/^\d+$/.test(s)) return Number(s);
  const m = s.match(/^(\d*)x([+-]\d+)?$/);
  return m ? (m[1] ? Number(m[1]) : 1) * x + (m[2] ? Number(m[2]) : 0) : NaN;
};
const arcSize = (c: CArc) => { const s = angleAt(c.at, c.p1, c.p2); return c.reflex ? 360 - s : s; };
/** Every label clear of the circle (read from the drawing). */
function svgClearOfCircle(svg: string, tag: string) {
  const num = (s: string, k: string) => Number(s.match(new RegExp(`${k}="(-?[\\d.]+)"`))![1]);
  const c = svg.match(/<circle ([^>]*r="110"[^>]*)>/);
  ok(!!c, `${tag}: no circle drawn`);
  if (!c) return;
  const cx = num(c[1], 'cx'), cy = num(c[1], 'cy');
  for (const m of svg.matchAll(/<text ([^>]*)>([^<]*)<\/text>/g)) {
    const x = num(m[1], 'x'), y = num(m[1], 'y'), size = num(m[1], 'font-size');
    const w = m[2].replace('°', '').length * size * 0.5 + (m[2].includes('°') ? 4 : 0), h = size * 0.8;
    for (let a = 0; a < 360; a += 0.5) {
      const px = cx + 110 * Math.cos(a * Math.PI / 180), py = cy + 110 * Math.sin(a * Math.PI / 180);
      if (Math.abs(px - x) < w / 2 && Math.abs(py - y) < h / 2) { fail(`${tag}: label ${m[2]} is drawn over the circle`); break; }
    }
  }
}
const NC = Number(process.env.NC || 300);
const circCount: Record<string, number> = {};
const ON_CIRCLE = new Set(['A', 'B', 'C', 'D']);
for (const [key, items, types] of [['chords', CHORD_LEVEL_ITEMS, CHORD_TYPES], ['circles', CIRCLE_LEVEL_ITEMS, CIRCLE_TYPES]] as const) {
  const topic = SEAL9_TOPICS[key];
  for (const level of [1, 2, 3] as const) {
    let oneParts = true;
    for (let seed = 1; seed <= NC; seed++) {
      const q = topic.generate(level, seed * 17 + level);
      const type: string = q.meta.type, f: CFig = q.meta.fig, ans: Record<string, number> = q.meta.answers;
      const tag = `${key} L${level} ${type} seed ${seed}`;
      circCount[`${key} L${level} ${type}`] = (circCount[`${key} L${level} ${type}`] || 0) + 1;
      ok((items[level] as readonly string[]).includes(type), `${tag}: type not in this level`);
      if (q.parts.length > 1) oneParts = false;
      checkQuestion(q, tag);
      const lp = circLayoutProblems(f);
      ok(lp.length === 0, `${tag}: ${lp[0]}`);

      // the points
      const P: Record<string, Pt> = {};
      for (const p of f.points) { ok(!P[p.name], `${tag}: two points named ${p.name}`); P[p.name] = p.at; }
      ok(P.O ? len(sub(P.O, f.O)) < 1e-9 : ["same-arc", "cyclic", "alg-cyclic"].includes(type), `${tag}: O is not the centre`);
      const tangentEnds = type === 'tan-tri' ? ['B'] : [];
      for (const [n, at] of Object.entries(P)) {
        const r = len(sub(at, f.O));
        if (ON_CIRCLE.has(n) && !tangentEnds.includes(n)) ok(Math.abs(r - f.R) < 1e-6, `${tag}: ${n} is not on the circle`);
        if (n === 'P' || n === 'T' || tangentEnds.includes(n)) ok(r > f.R + 20, `${tag}: ${n} is not well outside the circle`);
      }
      // every line runs through a point or well clear of it
      for (const [n, at] of Object.entries(P)) for (const sg of f.segs) { const g = distToSeg(at, sg); ok(g < 1e-6 || g >= 12, `${tag}: a line passes ${g.toFixed(1)}px from ${n}`); }
      const seg = (a: string, b: string) => f.segs.some(s => (len(sub(s.a, P[a])) < 1e-6 || distToSeg(P[a], s) < 1e-6) && (len(sub(s.b, P[b])) < 1e-6 || distToSeg(P[b], s) < 1e-6));
      const dot = (o: Pt, p: Pt, r: Pt) => { const u = sub(p, o), v = sub(r, o); return (u[0] * v[0] + u[1] * v[1]) / (len(u) * len(v)); };
      if (key === 'chords') {
        ok(len(sub(P.M, [(P.A[0] + P.B[0]) / 2, (P.A[1] + P.B[1]) / 2])) < 1e-6, `${tag}: M is not the midpoint of AB`);
        ok(Math.abs(dot(P.M, P.O, P.A)) < 1e-9, `${tag}: OM is not perpendicular to AB`);
        ok(f.rights.length === 1 && len(sub(f.rights[0].at, P.M)) < 1e-9, `${tag}: no right-angle mark at M`);
        ok(seg('A', 'B') && seg('O', 'M'), `${tag}: chord or OM not drawn`);
      }
      if (type === 'tan-tri' || type === 'alg-tanangle') {
        const T = P.T || P.B;
        ok(Math.abs(dot(P.A, P.O, T)) < 1e-9, `${tag}: the tangent is not at 90° to the radius`);
        ok(seg('O', 'A') && seg('A', type === 'tan-tri' ? 'B' : 'T'), `${tag}: tangent or radius not drawn`);
      }
      if (['tan-quad', 'tan-len', 'alg-tanlen'].includes(type)) {
        ok(Math.abs(dot(P.A, P.O, P.P)) < 1e-9 && Math.abs(dot(P.B, P.O, P.P)) < 1e-9, `${tag}: PA or PB is not a tangent`);
        ok(seg('P', 'A') && seg('P', 'B'), `${tag}: tangents not drawn`);
      }
      if (['semi', 'alg-semi'].includes(type)) ok(distToSeg(f.O, { a: P.A, b: P.B }) < 1e-6 && seg('A', 'B'), `${tag}: AB is not a drawn diameter`);
      if (type === 'semi-sum') ok(distToSeg(f.O, { a: P.A, b: P.C }) < 1e-6 && seg('A', 'C'), `${tag}: AC is not a drawn diameter`);
      if (['cyclic', 'alg-cyclic'].includes(type)) ok(seg('A', 'B') && seg('B', 'C') && seg('C', 'D') && seg('D', 'A'), `${tag}: quadrilateral not drawn`);
      if (['centre', 'circ', 'reflex', 'alg-centre', 'iso-centre'].includes(type)) ok(seg('O', 'A') && seg('O', 'B') && seg('C', 'A') && seg('C', 'B'), `${tag}: radii or chords not drawn`);

      // a length scale from any labelled length or a length in the question
      const known: { a: Pt; b: Pt; v: number; name: string }[] = [];
      const x = ans.x ?? NaN;
      for (const s of f.sides) {
        const v = s.unknown ? ans[s.text] : evalExpr(s.text, x);
        ok(Number.isFinite(v) && v > 0, `${tag}: side label ${s.text} has no value`);
        known.push({ a: s.a, b: s.b, v, name: s.text });
        ok(plain(q.svg!).includes(`>${s.text}</text>`), `${tag}: label ${s.text} not drawn`);
      }
      for (const m of q.prompt.matchAll(/\b([A-Z])([A-Z]) = (\d+) cm/g)) known.push({ a: P[m[1]], b: P[m[2]], v: Number(m[3]), name: m[1] + m[2] });
      proportional(known, tag);
      const unit = known.length ? dst(known[0].a, known[0].b) / known[0].v : NaN;
      // angles in the question, e.g. ∠AOB = 110°
      for (const m of q.prompt.matchAll(/∠([A-Z])([A-Z])([A-Z]) = (\d+)°/g)) {
        const size = angleAt(P[m[2]], P[m[1]], P[m[3]]);
        ok(Math.abs(size - Number(m[4])) < 1e-6, `${tag}: ∠${m[1]}${m[2]}${m[3]} is drawn ${size.toFixed(2)}°, the question says ${m[4]}°`);
      }

      // every marked angle measures what its label says, between two drawn lines, with no line inside it
      for (const c of f.arcs) {
        const size = arcSize(c);
        const want = c.unknown ? ans[c.text.replace('°', '')] : evalExpr(c.text, x);
        ok(Number.isFinite(want) && Math.abs(size - want) < 1e-6, `${tag}: angle labelled ${c.text} measures ${size.toFixed(2)}° (should be ${want}°)`);
        ok(plain(q.svg!).includes(`>${c.text}</text>`), `${tag}: label ${c.text} not drawn`);
        ok(!!c.reflex === size > 180, `${tag}: ${c.text} reflex flag does not match its size`);
        for (const p of [c.p1, c.p2]) {
          const u = sub(p, c.at), k = (circArcRadiusOf(c) + 10) / len(u);
          const far: Pt = [c.at[0] + u[0] * k, c.at[1] + u[1] * k];
          ok(f.segs.some(s => distToSeg(c.at, s) < 1e-6 && distToSeg(far, s) < 1e-6), `${tag}: an arm of ${c.text} is not a drawn line`);
        }
        const short = angleAt(c.at, c.p1, c.p2);
        for (const s of f.segs) {
          if (distToSeg(c.at, s) > 1e-6) continue;
          for (const end of [s.a, s.b]) {
            if (len(sub(end, c.at)) < 1) continue;
            const a1 = angleAt(c.at, c.p1, end), a2 = angleAt(c.at, end, c.p2);
            const inShort = a1 > 1 && a2 > 1 && Math.abs(a1 + a2 - short) < 1e-6;
            const onArm = a1 < 1 || a2 < 1;
            ok(c.reflex ? inShort || onArm : !inShort, `${tag}: a line runs through the angle ${c.text}`);
          }
        }
        // the label sits inside its angle and nearest its own corner: every other lettered or
        // marked corner is clearly further away, so it cannot be read as that corner's angle
        const esc = c.text.replace(/[()+]/g, ch => '\\' + ch);
        const lm = plain(q.svg!).match(new RegExp(`<text x="(-?[\\d.]+)" y="(-?[\\d.]+)"[^>]*>${esc}</text>`));
        if (lm) {
          const at: Pt = [Number(lm[1]), Number(lm[2])], own = len(sub(at, c.at));
          if (!c.reflex) ok(Math.abs(angleAt(c.at, c.p1, at) + angleAt(c.at, at, c.p2) - short) < 1e-6, `${tag}: label ${c.text} is outside its angle`);
          const others = [...Object.values(P), ...f.arcs.map(d => d.at)].filter(p => len(sub(p, c.at)) > 1 && !f.rights.some(r => len(sub(r.at, p)) < 1))   // a right-angle mark shows its own angle
            .filter(p => f.segs.some(s => len(sub(s.a, p)) < 1 || len(sub(s.b, p)) < 1));    // O part-way along a diameter is not a corner
          ok(others.every(p => len(sub(p, at)) > own * 1.1), `${tag}: label ${c.text} is as near another corner as its own`);
          ok(own < 75, `${tag}: label ${c.text} is ${own.toFixed(0)}px from its corner`);
        }
      }
      f.arcs.forEach((c, i) => f.arcs.forEach((d, j) => { if (j > i) ok(len(sub(c.at, d.at)) > 1, `${tag}: two angles marked at one point`); }));

      // each answer, worked out again
      q.parts.forEach((p, pi) => {
        const a = Number(p.answer), name = p.label.replace(' =', '');
        ok(/^\d+$/.test(p.answer) && a > 0, `${tag}: answer ${p.answer} is not a positive whole number`);
        ok(!!topic.slipLabels[p.code || ''], `${tag}: no "Things to watch" name for ${p.code}`);
        for (const sl of p.slips || []) ok(!!topic.slipLabels[sl.code] && sl.value !== p.answer && !!sl.message, `${tag}: slip ${sl.code} unnamed or equal to the answer`);
        let m: RegExpMatchArray | null;
        if ((m = name.match(/^∠([A-Z])([A-Z])([A-Z])$/))) {
          ok(Math.abs(angleAt(P[m[2]], P[m[1]], P[m[3]]) - a) < 1e-6, `${tag}: ${name} is drawn ${angleAt(P[m[2]], P[m[1]], P[m[3]]).toFixed(2)}°, answer ${a}`);
          ok(p.suffix === '°', `${tag}: ${name} has no ° after it`);
        } else if ((m = name.match(/^([A-Z])([A-Z])$/))) {
          ok(Number.isFinite(unit) && rel(dst(P[m[1]], P[m[2]]) / unit, a) < 1e-6, `${tag}: ${name} is drawn ${(dst(P[m[1]], P[m[2]]) / unit).toFixed(2)} long, answer ${a}`);
        } else if (name === 'd') ok(rel(dst(P.O, P.M) / unit, a) < 1e-6, `${tag}: d is drawn ${(dst(P.O, P.M) / unit).toFixed(2)}, answer ${a}`);
        else if (name === 'r') ok(rel(dst(P.O, P.A) / unit, a) < 1e-6, `${tag}: r is drawn ${(dst(P.O, P.A) / unit).toFixed(2)}, answer ${a}`);
        else if (/^[a-z]$/.test(name)) {
          ok(ans[name] === a, `${tag}: ${name} = ${a} but the drawing says ${ans[name]}`);
        } else {
          // an expression in x: its value with x put in, and it is what the marked expressions add to
          ok(evalExpr(name, x) === a, `${tag}: ${name} with x = ${x} is ${evalExpr(name, x)}, not ${a}`);
          const marked = [...f.arcs.filter(c => /x/.test(c.text)).map(c => c.text)];
          ok(marked.length > 0 && (marked.length === 1 ? evalExpr(marked[0], x) === a : marked.reduce((t, e) => t + evalExpr(e, x), 0) === a), `${tag}: ${name} = ${a} does not match the marked angles ${marked}`);
        }
        if (!['solve'].includes(p.code || '') && !['tan-len', 'alg-tanlen'].includes(type)) ok(reachableSlips(p).length > 0, `${tag}: ${p.label} has no named misconception`);
        // each misconception's value is what that mistake really gives
        const Ln = (u: string, v: string) => dst(P[u], P[v]) / unit;
        const givenAngles = f.arcs.filter(c => !c.unknown && /^\d+°$/.test(c.text)).map(c => Number(c.text.replace('°', '')));
        const algebra = name.length > 1 && /x/.test(name);
        const expect: Record<string, () => number[]> = {
          'not-halved': () => [2 * a], 'not-doubled': () => [a / 2], 'angle-not-halved': () => [2 * a], 'angle-not-doubled': () => [a / 2],
          'no-root': () => [a * a], 'stopped-am': () => [a / 2],
          'minus-lengths': () => [name === 'd' ? Ln('O', 'A') - Ln('A', 'M') : Ln('O', 'A') - Ln('O', 'M')], 'added-lengths': () => [Ln('A', 'M') + Ln('O', 'M')],
          'halved': () => [algebra ? a / 2 : a / 4], 'doubled': () => [4 * a], 'not-reflex': () => [a > 180 ? 360 - a : 180 - a],
          'semi-180': () => [180], 'semi-forgot-90': () => [a + 90], 'same-arc-supp': () => [180 - a], 'same-arc-double': () => [2 * a],
          'cyclic-equal': () => [180 - a], 'cyclic-360': () => [algebra ? 360 : a + 180], 'cyclic-adjacent': () => givenAngles.map(g => 180 - g),
          'tan-no-right': () => [algebra ? 180 : a + 90], 'tan-quad': () => [a + 180], 'iso-one-base': () => [(180 + a) / 2],
        };
        for (const sl of p.slips || []) {
          const e = expect[sl.code];
          ok(!!e && e().some(v => Math.abs(v - Number(sl.value)) < 1e-6), `${tag}: slip ${sl.value} (${sl.code}) on ${p.label} is not what that mistake gives`);
          ok(!q.parts.some((o, oi) => oi > pi && o.answer === sl.value), `${tag}: slip ${sl.value} on ${p.label} is the answer to a later step`);
        }
      });
      if (q.parts.some(p => p.label === 'x =') && f.sides.some(s => /x/.test(s.text))) {
        const vals = f.sides.map(s => evalExpr(s.text, x));
        ok(vals.every(v => v === vals[0]), `${tag}: the tangent lengths are not equal when x = ${x}`);
      }
      // read the drawing: labels clear of the lines, the right-angle marks, the circle and each other
      svgLabelsClear(q.svg!, tag, f.sides.length + f.arcs.length + f.points.length, f.segs.length);
      svgClearOfCircle(q.svg!, tag);
      ok((q.svg!.match(/<path /g) || []).length === f.arcs.length, `${tag}: arcs drawn do not match the marked angles`);
      // read each drawn arc: it starts on one arm, turns through the marked size, and ends on the other arm
      const drawnArcs = [...q.svg!.matchAll(/<path d="M(-?[\d.]+),(-?[\d.]+) A([\d.]+),[\d.]+ 0 ([01]) 1 (-?[\d.]+),(-?[\d.]+)"/g)];
      ok(drawnArcs.length === f.arcs.length, `${tag}: could not read every drawn arc`);
      drawnArcs.forEach((m, i) => {
        const c = f.arcs[i];
        if (!c) return;
        const S: Pt = [Number(m[1]), Number(m[2])], E: Pt = [Number(m[5]), Number(m[6])];
        const hd = (p: Pt) => Math.atan2(p[1] - c.at[1], p[0] - c.at[0]) * 180 / Math.PI;
        const sweep = (((hd(E) - hd(S)) % 360) + 360) % 360, size = arcSize(c);
        ok(Math.abs(sweep - size) < 0.5 && (m[4] === '1') === size > 180, `${tag}: the arc for ${c.text} is drawn ${sweep.toFixed(1)}°, not ${size.toFixed(1)}°`);
        const arms = [hd(c.p1), hd(c.p2)], near = (a: number, b: number) => Math.abs((((a - b) % 360) + 540) % 360 - 180) < 0.5;
        ok(arms.some(a => near(a, hd(S))) && arms.some(a => near(a, hd(E))), `${tag}: the arc for ${c.text} does not run from arm to arm`);
      });
    }
    ok(topic.levels[level].roundLength === (oneParts ? 20 : 10), `${key} L${level}: round of ${topic.levels[level].roundLength} for ${oneParts ? 'one-part' : 'two-part'} questions`);
  }
  for (const level of [1, 2, 3] as const) for (const t of new Set(items[level] as readonly string[])) {
    ok((circCount[`${key} L${level} ${t}`] || 0) >= NC / 25, `${key} "${t}" came up ${circCount[`${key} L${level} ${t}`] || 0} times in ${NC} at level ${level}`);
  }
  for (const t of types as readonly string[]) ok([1, 2, 3].some(l => (items[l as 1 | 2 | 3] as readonly string[]).includes(t)), `${key} type ${t} is in no level`);
}
console.log(Object.entries(circCount).map(([k, v]) => `${k}: ${v}`).join(' | '));

// topics hold together
for (const [key, t] of Object.entries(SEAL9_TOPICS)) {
  for (const l of [1, 2, 3] as const) ok(t.levels[l].roundLength > 0 && !!t.levels[l].name, `${key} L${l}: missing level data`);
}

console.log(`${checks} checks, ${failures} failures`);
if (failures) process.exit(1);
