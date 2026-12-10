/**
 * MathFlow class link: the free "mailbox" between students and the teacher.
 *
 * Paste this whole file into a Google Sheet's Extensions > Apps Script editor,
 * then follow teacher/README.md. It keeps four tabs in the Sheet:
 *
 *   Students     student codes only (names stay on the teacher's computer)
 *   Class codes  one row per class code, open from Starts to Ends, optionally
 *                locked to one activity (then only that page's rounds count)
 *   Joins        each time a student signs in
 *   Submissions  one row per finished round, with every number from the summary
 *
 * Students' pages call doPost with { action: 'join' | 'submit', ... }.
 * The teacher's computer calls doPost with { action: 'export' | 'addStudents' |
 * 'startClass', key } where key is the secret made by "Set up".
 */

var STUDENT_CODE_LENGTH = 6;
var CLASS_CODE_LENGTH = 5;
var ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no I, L, O, 0 or 1
var LATE_GRACE_MS = 15 * 60 * 1000;   // a round finished near the end still counts
var FAIL_WINDOW_S = 600;              // wrong-code limits are counted over 10 minutes
var FAILS_PER_CLASS_CODE = 60;        // wrong student codes allowed per class code
var FAILS_OVERALL = 300;              // wrong codes of any kind, across everyone
var EXPORT_PAGE = 2000;
// The MathFlow site. "Start a class code…" reads the list of activities from it.
var SITE_URL = 'https://thebubble333.github.io/Math-Operations/';
var ROUND_TYPES = { FIXED_PROBLEMS: 'Fixed', TIME_ATTACK: 'Time' };

var TABS = {
  students: { name: 'Students', head: ['Code', 'Class', 'Active', 'Added'] },
  classes: { name: 'Class codes', head: ['Class code', 'Class', 'Starts', 'Ends', 'Note', 'Activity', 'Activity name', 'Level', 'Round type'] },
  joins: { name: 'Joins', head: ['Id', 'Received', 'Student code', 'Class', 'Class code'] },
  submissions: {
    name: 'Submissions',
    head: ['Id', 'Received', 'Student code', 'Class', 'Class code', 'Page', 'Page title', 'Level',
      'Round type', 'Correct', 'Attempts', 'Accuracy %', 'Pace', 'Pace unit', 'Seconds',
      'Best streak', 'Questions done', 'Started', 'Finished', 'Things to watch', 'Submission id', 'App version'],
  },
};

// ------------------------------------------------------------------ web entry points

function doGet() {
  return json_({ ok: true, service: 'MathFlow class link' });
}

function doPost(e) {
  var body;
  try { body = JSON.parse((e && e.postData && e.postData.contents) || '{}'); }
  catch (err) { return json_({ ok: false, error: 'bad-request' }); }
  try {
    switch (body.action) {
      case 'join': return json_(join_(body));
      case 'submit': return json_(submit_(body));
      case 'export': return json_(teacherOnly_(body, exportRows_));
      case 'addStudents': return json_(teacherOnly_(body, addStudents_));
      case 'startClass': return json_(teacherOnly_(body, startClass_));
      default: return json_({ ok: false, error: 'bad-request' });
    }
  } catch (err) {
    console.error(err);
    return json_({ ok: false, error: 'server' });
  }
}

// ------------------------------------------------------------------ students

function join_(body) {
  var check = checkCodes_(body.student, body.session, 0);
  if (!check.ok) return check;
  withLock_(function () {
    appendWithId_(TABS.joins, [new Date(), check.student, check.cls, check.session]);
  });
  return { ok: true, class: check.cls, endsAt: check.endsAt, activity: check.activity };
}

function submit_(body) {
  var check = checkCodes_(body.student, body.session, LATE_GRACE_MS);
  if (!check.ok) return check;
  var r = body.result || {};
  // a class code locked to one activity only takes rounds from that page
  if (check.activity && String(r.page || '') !== check.activity.page) return { ok: false, error: 'activity' };
  var sid = text_(r.submissionId, 64);
  var cache = CacheService.getScriptCache();
  if (sid && cache.get('sub:' + sid)) return { ok: true, duplicate: true };
  withLock_(function () {
    if (sid && cache.get('sub:' + sid)) return;
    appendWithId_(TABS.submissions, [
      new Date(), check.student, check.cls, check.session,
      text_(r.page, 120), text_(r.pageTitle, 120), num_(r.level, 0, 99),
      text_(r.roundType, 20), num_(r.correct, 0, 100000), num_(r.attempts, 0, 100000),
      num_(r.accuracy, 0, 100), num_(r.pace, 0, 100000), text_(r.paceUnit, 20),
      num_(r.seconds, 0, 86400), num_(r.bestStreak, 0, 100000), num_(r.done, 0, 100000),
      date_(r.startedAt), date_(r.finishedAt), text_(slips_(r.slips), 2000),
      sid, text_(r.appVersion, 40),
    ]);
    if (sid) cache.put('sub:' + sid, '1', 21600);
  });
  return { ok: true };
}

/** Checks a student code and a class code. graceMs lets a late submission through. */
function checkCodes_(studentRaw, sessionRaw, graceMs) {
  var cache = CacheService.getScriptCache();
  if (count_(cache, 'fail:all') >= FAILS_OVERALL) return { ok: false, error: 'busy' };
  var student = clean_(studentRaw), session = clean_(sessionRaw);

  var cls = findClassCode_(session);
  if (!cls) { bump_(cache, 'fail:all'); return { ok: false, error: 'session' }; }
  var now = Date.now();
  if (now < cls.starts) return { ok: false, error: 'not-open' };
  if (now > cls.ends + graceMs) return { ok: false, error: 'closed' };

  var failKey = 'fail:' + session;
  if (count_(cache, failKey) >= FAILS_PER_CLASS_CODE) return { ok: false, error: 'busy' };
  var st = findStudent_(student);
  if (!st || !st.active) { bump_(cache, failKey); bump_(cache, 'fail:all'); return { ok: false, error: 'student' }; }
  if (cls.cls && st.cls && cls.cls !== st.cls) return { ok: false, error: 'class' };

  return { ok: true, student: student, session: session, cls: cls.cls || st.cls, endsAt: cls.ends, activity: cls.activity };
}

function findStudent_(code) {
  if (code.length !== STUDENT_CODE_LENGTH) return null;
  var cache = CacheService.getScriptCache();
  var map = null;
  var hit = cache.get('students');
  if (hit) map = JSON.parse(hit);
  else {
    map = {};
    var rows = values_(TABS.students);
    for (var i = 0; i < rows.length; i++) {
      var c = clean_(rows[i][0]);
      if (!c) continue;
      var active = rows[i][2];
      map[c] = { cls: String(rows[i][1] || '').trim(), active: !(active === false || /^(false|no|n|0)$/i.test(String(active))) };
    }
    cache.put('students', JSON.stringify(map), 60);
  }
  return map[code] || null;
}

function findClassCode_(code) {
  if (code.length !== CLASS_CODE_LENGTH) return null;
  var rows = values_(TABS.classes);
  for (var i = rows.length - 1; i >= 0; i--) {
    if (clean_(rows[i][0]) !== code) continue;
    var starts = toTime_(rows[i][2]), ends = toTime_(rows[i][3]);
    if (starts === null || ends === null) return null;
    return { cls: String(rows[i][1] || '').trim(), starts: starts, ends: ends, activity: activityFromRow_(rows[i]) };
  }
  return null;
}

// ------------------------------------------------------------------ teacher's computer

function teacherOnly_(body, fn) {
  var key = PropertiesService.getScriptProperties().getProperty('TEACHER_KEY');
  if (!key || !sameText_(String(body.key || ''), key)) {
    bump_(CacheService.getScriptCache(), 'fail:all');
    return { ok: false, error: 'key' };
  }
  return fn(body);
}

/** Rows with Id greater than after.joins / after.submissions, oldest first. */
function exportRows_(body) {
  var after = body.after || {};
  var out = { ok: true };
  ['joins', 'submissions'].forEach(function (k) {
    var tab = TABS[k], from = Number(after[k]) || 0;
    var rows = values_(tab).filter(function (r) { return Number(r[0]) > from; });
    rows.sort(function (a, b) { return Number(a[0]) - Number(b[0]); });
    var more = rows.length > EXPORT_PAGE;
    out[k] = { head: tab.head, rows: rows.slice(0, EXPORT_PAGE).map(function (r) { return r.map(cellOut_); }), more: more };
  });
  return out;
}

/** body.codes: [{ code, class }]. Adds only codes not already there. */
function addStudents_(body) {
  var added = 0, skipped = 0;
  withLock_(function () {
    var have = {};
    values_(TABS.students).forEach(function (r) { have[clean_(r[0])] = true; });
    var rows = [];
    (body.codes || []).forEach(function (s) {
      var code = clean_(s && s.code);
      if (code.length !== STUDENT_CODE_LENGTH || have[code]) { skipped++; return; }
      have[code] = true;
      rows.push([code, text_(s.class, 40), true, new Date()]);
    });
    if (rows.length) {
      var sh = sheet_(TABS.students);
      sh.getRange(sh.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
    }
    added = rows.length;
  });
  CacheService.getScriptCache().remove('students');
  return { ok: true, added: added, skipped: skipped };
}

/** body.class (optional), body.minutes, body.activity (optional): { page, title, level, roundType }. */
function startClass_(body) {
  var minutes = num_(body.minutes, 1, 24 * 60) || 60;
  var activity = null;
  if (body.activity) {
    activity = cleanActivity_(body.activity);
    if (!activity) return { ok: false, error: 'bad-request' };
  }
  return { ok: true, classCode: newClassCode_(text_(body.class, 40), minutes, text_(body.note, 200), activity) };
}

function newClassCode_(cls, minutes, note, activity) {
  var code;
  withLock_(function () {
    var used = {};
    values_(TABS.classes).forEach(function (r) { used[clean_(r[0])] = true; });
    do { code = randomCode_(CLASS_CODE_LENGTH); } while (used[code]);
    var starts = new Date();
    var ends = new Date(starts.getTime() + minutes * 60000);
    var sh = sheet_(TABS.classes);
    fillHead_(sh, TABS.classes);
    sh.appendRow([code, cls, starts, ends, note || ''].concat(activity
      ? [activity.page, activity.title, activity.level || '', ROUND_TYPES[activity.roundType]]
      : ['', '', '', '']));
  });
  return { code: code, class: cls, endsAt: Date.now() + minutes * 60000, activity: activity };
}

/** A checked copy of an activity, or null. page is the address-like name the site records rounds under. */
function cleanActivity_(a) {
  if (!a || typeof a !== 'object') return null;
  var page = String(a.page || '').trim();
  if (!/^[a-z0-9][a-z0-9_\/-]{0,119}$/i.test(page)) return null;
  var level = (a.level == null || a.level === "") ? "" : num_(a.level, 1, 3);
  return {
    page: page,
    title: text_(a.title || page, 120),
    level: level === '' ? null : Math.round(level),
    roundType: a.roundType === 'TIME_ATTACK' ? 'TIME_ATTACK' : 'FIXED_PROBLEMS',
  };
}

/** The activity stored on a Class codes row (columns F to I), or null when the code is open to any page. */
function activityFromRow_(r) {
  var page = String(r[5] || '').trim();
  if (!page) return null;
  var rt = String(r[8] || '').trim();
  return cleanActivity_({
    page: page, title: String(r[6] || ''), level: r[7] === '' ? null : r[7],
    roundType: /^time/i.test(rt) || rt === 'TIME_ATTACK' ? 'TIME_ATTACK' : 'FIXED_PROBLEMS',
  });
}

// ------------------------------------------------------------------ Sheet menu (teacher, in the Sheet)

function onOpen() {
  SpreadsheetApp.getUi().createMenu('MathFlow')
    .addItem('Start a class code…', 'menuStartClass')
    .addItem('Close all open class codes now', 'menuCloseAll')
    .addSeparator()
    .addItem('Set up / show the download key', 'setup')
    .addToUi();
}

function menuStartClass() {
  var html = HtmlService.createHtmlOutput(START_DIALOG_HTML.replace('__SITE__', SITE_URL)).setWidth(420).setHeight(470);
  SpreadsheetApp.getUi().showModalDialog(html, 'Start a class code');
}

/** Called by the "Start a class code" dialog (only people who can edit this Sheet can run it). */
function startFromDialog(form) {
  form = form || {};
  var minutes = Math.min(Math.max(Math.round(Number(form.minutes)) || 60, 1), 24 * 60);
  var activity = form.activity ? cleanActivity_(form.activity) : null;
  var r = newClassCode_(text_(form.cls, 40), minutes, '', activity);
  return {
    code: r.code,
    until: Utilities.formatDate(new Date(r.endsAt), SpreadsheetApp.getActive().getSpreadsheetTimeZone(), 'h:mm a'),
    activity: activity ? activity.title + (activity.level ? ', Level ' + activity.level : '') + ', ' + ROUND_TYPES[activity.roundType] : '',
  };
}

// The dialog. It loads the activity list from the MathFlow site; if that fails
// the code is still made, open to every page.
var START_DIALOG_HTML = [
  '<!DOCTYPE html><html><head><base target="_top"><style>',
  'body{font-family:Arial,sans-serif;font-size:14px;margin:0;padding:4px 8px;color:#222}',
  'label{display:block;font-weight:bold;margin:12px 0 4px}input,select{width:100%;box-sizing:border-box;padding:6px;font-size:14px}',
  '.row{display:flex;gap:10px}.row>div{flex:1}.hint{color:#777;font-size:12px;margin-top:3px}',
  'button{margin-top:18px;padding:8px 18px;font-size:14px;font-weight:bold;background:#4f46e5;color:#fff;border:0;border-radius:6px;cursor:pointer}',
  'button:disabled{opacity:.5}#code{font:bold 46px monospace;letter-spacing:6px;text-align:center;margin:18px 0 6px}#done{display:none;text-align:center}',
  '</style></head><body><div id="form">',
  '<label for="cls">Class</label><input id="cls" placeholder="for example 9A"><div class="hint">Leave blank to let any student code in.</div>',
  '<label for="minutes">Minutes open</label><input id="minutes" type="number" min="1" max="1440" value="60">',
  '<label for="act">Activity</label><select id="act"><option value="">Any page (students choose)</option></select>',
  '<div class="hint" id="acthint">Loading the activity list…</div>',
  '<div class="row" id="opts" style="display:none"><div><label for="level">Start at level</label><select id="level"><option>1</option><option>2</option><option>3</option></select></div>',
  '<div><label for="rt">Round</label><select id="rt"><option value="FIXED_PROBLEMS">Fixed</option><option value="TIME_ATTACK">Time</option></select></div></div>',
  '<button id="go">Start class code</button></div>',
  '<div id="done"><div>Write this on the board:</div><div id="code"></div><div id="until"></div><div id="what" class="hint"></div>',
  '<button onclick="google.script.host.close()">Done</button></div>',
  '<script>',
  'var acts=[],$=function(i){return document.getElementById(i)};',
  'function sync(){var a=acts[$("act").value];$("opts").style.display=a?"flex":"none";$("level").parentNode.style.visibility=a&&a.levels?"visible":"hidden";}',
  'fetch("__SITE__class-activities.json",{cache:"no-store"}).then(function(r){return r.json()}).then(function(j){',
  ' acts=j.activities||[];var groups={};acts.forEach(function(a,i){var g=groups[a.group];if(!g){g=groups[a.group]=document.createElement("optgroup");g.label=a.group;$("act").appendChild(g);}',
  ' var o=document.createElement("option");o.value=i;o.textContent=a.title;g.appendChild(o);});',
  ' $("acthint").textContent="Pick one to send everyone straight to it. Only that activity is recorded.";',
  '}).catch(function(){$("acthint").textContent="Could not load the activity list, so this code will be open to every page.";});',
  '$("act").onchange=sync;',
  '$("go").onclick=function(){var a=acts[$("act").value],b=$("go");b.disabled=true;b.textContent="Starting…";',
  ' var form={cls:$("cls").value,minutes:$("minutes").value,activity:a?{page:a.id,title:a.title,level:a.levels?Number($("level").value):null,roundType:$("rt").value}:null};',
  ' google.script.run.withSuccessHandler(function(r){$("form").style.display="none";$("done").style.display="block";$("code").textContent=r.code;',
  '  $("until").textContent="It works until "+r.until+".";$("what").textContent=r.activity?"Activity: "+r.activity:"Open to every page.";})',
  ' .withFailureHandler(function(e){b.disabled=false;b.textContent="Start class code";alert(e.message||e);}).startFromDialog(form);};',
  '</script></body></html>',
].join('\n');

function menuCloseAll() {
  var sh = sheet_(TABS.classes), rows = values_(TABS.classes), now = new Date(), n = 0;
  rows.forEach(function (r, i) {
    var ends = toTime_(r[3]);
    if (ends !== null && ends > now.getTime()) { sh.getRange(i + 2, 4).setValue(now); n++; }
  });
  SpreadsheetApp.getUi().alert(n ? 'Closed ' + n + ' class code' + (n === 1 ? '' : 's') + '.' : 'No class codes were open.');
}

/** Makes the tabs and the teacher's secret download key (once), then shows the key. */
function setup() {
  Object.keys(TABS).forEach(function (k) { fillHead_(sheet_(TABS[k]), TABS[k]); });
  var props = PropertiesService.getScriptProperties();
  var key = props.getProperty('TEACHER_KEY');
  if (!key) {
    key = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
    props.setProperty('TEACHER_KEY', key);
  }
  try {
    SpreadsheetApp.getUi().alert('MathFlow is set up',
      'Your download key (keep it secret, paste it into class-data\\config.json):\n\n' + key,
      SpreadsheetApp.getUi().ButtonSet.OK);
  } catch (err) { console.log('Download key: ' + key); }
}

// ------------------------------------------------------------------ helpers

/** Adds any missing column headings (a Sheet set up before a column was added). */
function fillHead_(sh, tab) {
  var have = sh.getRange(1, 1, 1, tab.head.length).getValues()[0];
  for (var i = 0; i < tab.head.length; i++) {
    if (String(have[i] || '') !== tab.head[i]) { sh.getRange(1, 1, 1, tab.head.length).setValues([tab.head]).setFontWeight('bold'); return; }
  }
}

function sheet_(tab) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(tab.name);
  if (!sh) {
    sh = ss.insertSheet(tab.name);
    sh.getRange(1, 1, 1, tab.head.length).setValues([tab.head]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function values_(tab) {
  var sh = sheet_(tab);
  var n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, tab.head.length).getValues();
}

function appendWithId_(tab, row) {
  var props = PropertiesService.getScriptProperties();
  var name = 'NEXT_ID_' + tab.name.toUpperCase();
  var id = Number(props.getProperty(name)) || 1;
  props.setProperty(name, String(id + 1));
  sheet_(tab).appendRow([id].concat(row));
}

function withLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); } finally { lock.releaseLock(); }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function clean_(v) { return String(v == null ? '' : v).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20); }

/** Plain text, cut to max, and never read by the Sheet as a formula. */
function text_(v, max) {
  var s = String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').slice(0, max);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function num_(v, lo, hi) {
  var n = Number(v);
  if (!isFinite(n)) return '';
  return Math.min(Math.max(Math.round(n * 100) / 100, lo), hi);
}

function date_(v) {
  var t = Date.parse(v);
  return isNaN(t) ? '' : new Date(t);
}

function toTime_(v) {
  if (v instanceof Date) return v.getTime();
  var t = Date.parse(v);
  return isNaN(t) ? null : t;
}

function cellOut_(v) { return v instanceof Date ? v.toISOString() : v; }

function slips_(s) {
  if (!s || typeof s !== 'object') return '';
  return Object.keys(s).slice(0, 30).map(function (k) { return String(k).slice(0, 40) + ' ×' + num_(s[k], 0, 9999); }).join('; ');
}

function count_(cache, k) { return Number(cache.get(k)) || 0; }
function bump_(cache, k) { cache.put(k, String(count_(cache, k) + 1), FAIL_WINDOW_S); }

function sameText_(a, b) {
  if (a.length !== b.length) return false;
  var d = 0;
  for (var i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

function randomCode_(len) {
  var hex = '', out = '';
  while (hex.length < len * 2) hex += Utilities.getUuid().replace(/-/g, '');
  for (var i = 0; i < len; i++) out += ALPHABET.charAt(parseInt(hex.substr(i * 2, 2), 16) % ALPHABET.length);
  return out;
}
