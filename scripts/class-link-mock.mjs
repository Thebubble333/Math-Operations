// Runs teacher/apps-script/Code.gs in Node with a pretend Google Sheet, so the
// class link can be tested without a Google account.
//
//   node scripts/class-link-mock.mjs [port]     serves it on http://localhost:8787
//   import { makeBackend } from './class-link-mock.mjs'   for tests
//
// Debug routes (mock only): GET /__sheet (all tabs), GET /__key (download key),
// POST /__rows { tab, rows } (replace a tab's data rows).
import fs from 'node:fs';
import http from 'node:http';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const CODE = fs.readFileSync(path.join(here, '..', 'teacher', 'apps-script', 'Code.gs'), 'utf8');

class Sheet {
  constructor(name) { this.name = name; this.rows = []; }
  getLastRow() { return this.rows.length; }
  appendRow(row) { this.rows.push(row.slice()); return this; }
  setFrozenRows() { return this; }
  getRange(r, c, nr = 1, nc = 1) {
    const sh = this;
    const range = {
      getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => {
        const v = (sh.rows[r - 1 + i] || [])[c - 1 + j];
        return v === undefined ? '' : v;
      })),
      setValues: (vals) => {
        vals.forEach((row, i) => { const target = sh.rows[r - 1 + i] || (sh.rows[r - 1 + i] = []); row.forEach((v, j) => { target[c - 1 + j] = v; }); });
        return range;
      },
      setValue: (v) => range.setValues([[v]]),
      setFontWeight: () => range,
    };
    return range;
  }
}

export function makeBackend() {
  const sheets = new Map();
  const props = new Map();
  const cache = new Map();
  const ss = {
    getSheetByName: (n) => sheets.get(n) || null,
    insertSheet: (n) => { const s = new Sheet(n); sheets.set(n, s); return s; },
    getSpreadsheetTimeZone: () => 'Australia/Melbourne',
  };
  const ctx = {
    console,
    SpreadsheetApp: { getActiveSpreadsheet: () => ss, getActive: () => ss, getUi: () => { throw new Error('no UI in mock'); } },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props.has(k) ? props.get(k) : null, setProperty: (k, v) => props.set(k, String(v)) }) },
    CacheService: {
      getScriptCache: () => ({
        get: (k) => { const e = cache.get(k); if (!e || e.until < Date.now()) return null; return e.v; },
        put: (k, v, s = 600) => cache.set(k, { v: String(v), until: Date.now() + s * 1000 }),
        remove: (k) => cache.delete(k),
      }),
    },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (s) => ({ body: s, setMimeType() { return this; } }) },
    Utilities: { getUuid: () => crypto.randomUUID(), formatDate: (d) => d.toISOString() },
  };
  vm.createContext(ctx);
  vm.runInContext(CODE, ctx, { filename: 'Code.gs' });
  ctx.setup();
  const post = (body) => JSON.parse(ctx.doPost({ postData: { contents: typeof body === 'string' ? body : JSON.stringify(body) } }).body);
  const tab = (name) => ss.getSheetByName(name);
  return { ctx, post, tab, sheets, cache, key: () => props.get('TEACHER_KEY'), clearCache: () => cache.clear() };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.argv[2]) || 8787;
  const b = makeBackend();
  const send = (res, code, obj) => {
    res.writeHead(code, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
    res.end(JSON.stringify(obj));
  };
  http.createServer((req, res) => {
    let data = '';
    req.on('data', (c) => { data += c; });
    req.on('end', () => {
      if (req.method === 'OPTIONS') { res.writeHead(405); return res.end(); } // real Apps Script has no preflight either
      if (req.url === '/__sheet') return send(res, 200, Object.fromEntries([...b.sheets].map(([n, s]) => [n, s.rows])));
      if (req.url === '/__key') return send(res, 200, { key: b.key() });
      if (req.url === '/__rows' && req.method === 'POST') {
        const { tab, rows } = JSON.parse(data);
        const s = b.tab(tab); s.rows = [s.rows[0], ...rows]; b.clearCache();
        return send(res, 200, { ok: true });
      }
      if (req.method === 'GET') return send(res, 200, JSON.parse(b.ctx.doGet().body));
      return send(res, 200, b.post(data));
    });
  }).listen(port, () => console.log(`MathFlow class link mock on http://localhost:${port}  (key ${b.key()})`));
}
