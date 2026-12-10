// Tests teacher/apps-script/Code.gs against a pretend Sheet.  npm run test:class
import assert from 'node:assert/strict';
import { makeBackend } from './class-link-mock.mjs';

const isDate = (v) => Object.prototype.toString.call(v) === '[object Date]';
let passed = 0;
const t = (name, fn) => { fn(); passed++; console.log('  ✓ ' + name); };

const b = makeBackend();
const key = b.key();
let lockedCode = '';
const jeq = (a, b2) => assert.equal(JSON.stringify(a), JSON.stringify(b2));
const result = (extra = {}) => ({ page: '9seal/skill/dijkstra', pageTitle: 'Dijkstra', level: 2, roundType: 'FIXED_PROBLEMS', correct: 9, attempts: 10, accuracy: 90, pace: 4, paceUnit: 'QPM', seconds: 130, bestStreak: 6, done: 3, startedAt: new Date(Date.now() - 130000).toISOString(), finishedAt: new Date().toISOString(), slips: { alpha: 2 }, submissionId: 'S' + Math.random(), ...extra });

t('setup makes four tabs with headers and a 64-character key', () => {
  for (const n of ['Students', 'Class codes', 'Joins', 'Submissions']) assert.ok(b.tab(n).rows[0].length > 3, n);
  assert.match(key, /^[0-9a-f]{64}$/);
});

t('teacher actions need the key', () => {
  assert.equal(b.post({ action: 'export' }).error, 'key');
  assert.equal(b.post({ action: 'export', key: key.slice(0, -1) + 'x' }).error, 'key');
  assert.equal(b.post({ action: 'addStudents', key: 'nope', codes: [{ code: 'AAAAAA' }] }).error, 'key');
  assert.equal(b.post({ action: 'startClass', key: '' }).error, 'key');
  b.clearCache();
});

t('addStudents stores codes only, and skips repeats and bad codes', () => {
  const r = b.post({ action: 'addStudents', key, codes: [{ code: 'ABC234', class: '9A' }, { code: 'xyz789', class: '9A' }, { code: 'ABC234', class: '9A' }, { code: 'SHORT' }, { code: 'QQQ222', class: '9B' }] });
  assert.deepEqual([r.added, r.skipped], [3, 2]);
  assert.deepEqual(b.tab('Students').rows.slice(1).map(x => x[0]), ['ABC234', 'XYZ789', 'QQQ222']);
});

let code9A, codeAny;
t('startClass makes a 5-character code open for the given minutes', () => {
  const r = b.post({ action: 'startClass', key, class: '9A', minutes: 50 });
  code9A = r.classCode.code;
  assert.match(code9A, /^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{5}$/);
  const row = b.tab('Class codes').rows.at(-1);
  assert.equal(Math.round((row[3] - row[2]) / 60000), 50);
  codeAny = b.post({ action: 'startClass', key, minutes: 20 }).classCode.code;
});

t('join: right codes work, lower case and spaces are fine', () => {
  const r = b.post({ action: 'join', student: 'abc 234', session: code9A.toLowerCase() });
  assert.equal(r.ok, true); assert.equal(r.class, '9A'); assert.ok(r.endsAt > Date.now());
  const j = b.tab('Joins').rows.at(-1);
  assert.deepEqual([j[0], j[2], j[3], j[4]], [1, 'ABC234', '9A', code9A]);
  assert.ok(isDate(j[1]));
});

t('join: wrong student code, wrong class code, other class', () => {
  assert.equal(b.post({ action: 'join', student: 'ZZZ999', session: code9A }).error, 'student');
  assert.equal(b.post({ action: 'join', student: 'ABC234', session: 'ZZZZZ' }).error, 'session');
  assert.equal(b.post({ action: 'join', student: 'QQQ222', session: code9A }).error, 'class');
  assert.equal(b.post({ action: 'join', student: 'QQQ222', session: codeAny }).ok, true, 'a code with no class lets anyone in');
  b.clearCache();
});

t('submit stores every number, a time stamp and the client times', () => {
  const r = result();
  assert.equal(b.post({ action: 'submit', student: 'ABC234', session: code9A, result: r }).ok, true);
  const row = b.tab('Submissions').rows.at(-1);
  const head = b.tab('Submissions').rows[0];
  const o = Object.fromEntries(head.map((h, i) => [h, row[i]]));
  assert.equal(o.Id, 1); assert.ok(isDate(o.Received));
  assert.equal(o['Student code'], 'ABC234'); assert.equal(o.Class, '9A'); assert.equal(o.Page, '9seal/skill/dijkstra');
  assert.deepEqual([o.Level, o.Correct, o.Attempts, o['Accuracy %'], o.Pace, o.Seconds, o['Best streak'], o['Questions done']], [2, 9, 10, 90, 4, 130, 6, 3]);
  assert.ok(isDate(o.Started) && isDate(o.Finished));
  assert.equal(o['Things to watch'], 'alpha ×2');
});

t('the same submission sent twice is stored once', () => {
  const r = result();
  b.post({ action: 'submit', student: 'ABC234', session: code9A, result: r });
  const n = b.tab('Submissions').rows.length;
  assert.equal(b.post({ action: 'submit', student: 'ABC234', session: code9A, result: r }).duplicate, true);
  assert.equal(b.tab('Submissions').rows.length, n);
});

t('text that looks like a formula is stored as plain text, numbers are clamped', () => {
  b.post({ action: 'submit', student: 'ABC234', session: code9A, result: result({ pageTitle: '=HYPERLINK("http://x")', accuracy: 900, correct: 'lots', slips: { '=1+1': 3 } }) });
  const row = b.tab('Submissions').rows.at(-1);
  assert.equal(row[6], '\'=HYPERLINK("http://x")');
  assert.equal(row[11], 100);
  assert.equal(row[9], '');
});

t('a class code only works inside its window (plus 15 minutes for late rounds)', () => {
  const rows = b.tab('Class codes').rows;
  const row = rows.find(r => r[0] === code9A);
  row[2] = new Date(Date.now() + 60000); row[3] = new Date(Date.now() + 3600000);
  assert.equal(b.post({ action: 'join', student: 'ABC234', session: code9A }).error, 'not-open');
  row[2] = new Date(Date.now() - 3600000); row[3] = new Date(Date.now() - 60000);
  assert.equal(b.post({ action: 'join', student: 'ABC234', session: code9A }).error, 'closed', 'no new sign-ins after the end');
  assert.equal(b.post({ action: 'submit', student: 'ABC234', session: code9A, result: result() }).ok, true, 'a round finishing just after still counts');
  row[3] = new Date(Date.now() - 16 * 60000);
  assert.equal(b.post({ action: 'submit', student: 'ABC234', session: code9A, result: result() }).error, 'closed');
  row[3] = new Date(Date.now() + 3600000);
});

t('a turned-off student code is refused', () => {
  b.tab('Students').rows.find(r => r[0] === 'XYZ789')[2] = false;
  b.clearCache();
  assert.equal(b.post({ action: 'join', student: 'XYZ789', session: code9A }).error, 'student');
  b.clearCache();
});

t('guessing student codes is stopped after 60 tries per class code', () => {
  let busy = 0;
  for (let i = 0; i < 70; i++) if (b.post({ action: 'join', student: 'GUESS' + String.fromCharCode(65 + (i % 26)), session: code9A }).error === 'busy') busy++;
  assert.equal(busy, 10);
  assert.equal(b.post({ action: 'join', student: 'ABC234', session: code9A }).error, 'busy', 'even a right code waits');
  assert.equal(b.post({ action: 'join', student: 'QQQ222', session: codeAny }).ok, true, 'other class codes still work');
  b.clearCache();
});

t('export gives new rows after the given ids, with ISO times', () => {
  const all = b.post({ action: 'export', key, after: {} });
  assert.equal(all.submissions.rows.length, b.tab('Submissions').rows.length - 1);
  assert.match(all.submissions.rows[0][1], /^\d{4}-\d\d-\d\dT/);
  const last = all.submissions.rows.at(-1)[0];
  assert.equal(b.post({ action: 'export', key, after: { submissions: last, joins: 999 } }).submissions.rows.length, 0);
  assert.equal(b.post({ action: 'export', key, after: { submissions: last - 1 } }).submissions.rows.length, 1);
});

t('ids keep counting after the teacher deletes rows', () => {
  const s = b.tab('Submissions'); s.rows = [s.rows[0]];
  b.post({ action: 'submit', student: 'ABC234', session: code9A, result: result() });
  assert.ok(s.rows[1][0] > 3);
});

t('a class code locked to an activity tells students what it is', () => {
  const r = b.post({ action: 'startClass', key, class: '9A', minutes: 30, activity: { page: '9seal/skill/polygons', title: 'Polygon Angles', level: 2, roundType: 'TIME_ATTACK' } });
  assert.equal(r.ok, true);
  const row = b.tab('Class codes').rows.at(-1);
  jeq(row.slice(5), ['9seal/skill/polygons', 'Polygon Angles', 2, 'Time']);
  const j = b.post({ action: 'join', student: 'ABC234', session: r.classCode.code });
  jeq(j.activity, { page: '9seal/skill/polygons', title: 'Polygon Angles', level: 2, roundType: 'TIME_ATTACK' });
  lockedCode = r.classCode.code;
});

t('a locked class code only takes rounds from its activity', () => {
  const before = b.tab('Submissions').rows.length;
  assert.equal(b.post({ action: 'submit', student: 'ABC234', session: lockedCode, result: result({ page: 'mode/multiplication' }) }).error, 'activity');
  assert.equal(b.post({ action: 'submit', student: 'ABC234', session: lockedCode, result: result({ page: '9seal/skill/polygons-x' }) }).error, 'activity');
  assert.equal(b.post({ action: 'submit', student: 'ABC234', session: lockedCode, result: result({ page: '9seal/skill/polygons', level: 3 }) }).ok, true);
  assert.equal(b.tab('Submissions').rows.length, before + 1);
});

t('an open class code still takes any page, and says no activity', () => {
  const r = b.post({ action: 'startClass', key, class: '9A', minutes: 30 });
  assert.equal(b.post({ action: 'join', student: 'ABC234', session: r.classCode.code }).activity, null);
  assert.equal(b.post({ action: 'submit', student: 'ABC234', session: r.classCode.code, result: result({ page: 'mode/addition' }) }).ok, true);
});

t('activities without levels, edited rows and bad activities', () => {
  const r = b.post({ action: 'startClass', key, minutes: 30, activity: { page: 'mode/multiplication', title: 'Multiplication' } });
  jeq(b.tab('Class codes').rows.at(-1).slice(5), ['mode/multiplication', 'Multiplication', '', 'Fixed']);
  assert.equal(b.post({ action: 'join', student: 'ABC234', session: r.classCode.code }).activity.level, null);
  // the teacher types a different activity into the Sheet by hand
  const row = b.tab('Class codes').rows.at(-1); row[5] = 'mode/division'; row[8] = 'time';
  const j = b.post({ action: 'join', student: 'ABC234', session: r.classCode.code });
  jeq([j.activity.page, j.activity.roundType], ['mode/division', 'TIME_ATTACK']);
  for (const page of ['', '=HYPERLINK("x")', '../../etc', 'a b', 'x'.repeat(200)])
    assert.equal(b.post({ action: 'startClass', key, minutes: 5, activity: { page } }).error, 'bad-request', page);
  b.clearCache();
});

t('the Sheet dialog starts a locked code, and old Sheets get the new headings', () => {
  const tab = b.tab('Class codes'); tab.rows[0] = ['Class code', 'Class', 'Starts', 'Ends', 'Note'];
  const r = b.ctx.startFromDialog({ cls: '9A', minutes: '45', activity: { page: '9seal/congruence/tests', title: 'Congruence Tests', level: 1, roundType: 'FIXED_PROBLEMS' } });
  assert.match(r.code, /^[A-Z2-9]{5}$/);
  assert.equal(r.activity, 'Congruence Tests, Level 1, Fixed');
  jeq(tab.rows[0].slice(5), ['Activity', 'Activity name', 'Level', 'Round type']);
  assert.equal(b.ctx.startFromDialog({ cls: '', minutes: 'x' }).activity, '');
});

t('bad requests are refused cleanly', () => {
  assert.equal(b.post('not json').error, 'bad-request');
  assert.equal(b.post({ action: 'delete everything' }).error, 'bad-request');
  assert.equal(b.post({ action: 'submit' }).error, 'session');
});

console.log(`\nclass link: ${passed} checks passed`);
