/**
 * Class link: a student joins with their own code plus the class code on the
 * board, and every finished round is then sent to the teacher's Google Sheet
 * (teacher/apps-script/Code.gs). Nothing here runs while a question is on
 * screen: rounds are sent from the summary screen, in the background.
 *
 * Results that cannot be sent (no internet) wait in localStorage and are sent
 * on the next round or the next visit.
 *
 * A class code can be locked to one activity. Then the site shows only that
 * activity (components/ClassLink.tsx ClassActivityHome) and only its rounds are sent.
 */
import { AssignedActivity, activityLevelKey } from './classActivities';

/** The Apps Script web app address (Deploy > Web app URL). Empty hides the Class button. */
export const CLASS_LINK_URL = 'https://script.google.com/macros/s/AKfycbz6s4GnL_rUJ8WNC-9zvy_nWAUK7jDJJ4kugNL_Xem2nN39Ize7u-FRDmT_MumdJQbPQw/exec';

export const STUDENT_CODE_LENGTH = 6;
export const CLASS_CODE_LENGTH = 5;
const LATE_GRACE_MS = 15 * 60 * 1000; // matches Code.gs
const APP_VERSION = 'class-link-1';

const LINK_KEY = 'mfClassLink';
const STUDENT_KEY = 'mfStudentCode';
const OUTBOX_KEY = 'mfClassOutbox';
const ENDPOINT_KEY = 'mfClassEndpoint'; // testing only: points this browser at another address
const OUTBOX_MAX = 50;

export interface ClassLink { student: string; session: string; cls: string; endsAt: number; activity?: AssignedActivity | null }

export interface RoundResult {
  page: string;          // e.g. "9seal/skill/dijkstra" or "mode/MULTIPLICATION"
  pageTitle: string;
  level?: number;
  roundType: 'FIXED_PROBLEMS' | 'TIME_ATTACK' | string;
  correct: number;
  attempts: number;
  accuracy: number;
  pace?: number;
  paceUnit?: string;
  seconds: number;
  bestStreak?: number;
  done?: number;
  startedAt: number;     // ms
  finishedAt: number;    // ms
  slips?: Record<string, number>;
}

export type SendStatus = 'off' | 'sending' | 'sent' | 'queued' | 'refused';

interface Queued { student: string; session: string; result: Record<string, unknown> }

// ------------------------------------------------------------------ storage

const read = <T,>(k: string): T | null => {
  try { const v = localStorage.getItem(k); return v ? JSON.parse(v) as T : null; } catch { return null; }
};
const linkListeners = new Set<() => void>();
/** Calls fn whenever the student joins or leaves a class. Returns a function that stops it. */
export const onClassLinkChange = (fn: () => void) => { linkListeners.add(fn); return () => { linkListeners.delete(fn); }; };

const write = (k: string, v: unknown) => {
  try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage blocked */ }
  if (k === LINK_KEY) linkListeners.forEach(fn => fn());
};

export const classEndpoint = (): string => {
  const override = read<string>(ENDPOINT_KEY);
  return (typeof override === 'string' && /^https?:\/\//.test(override)) ? override : CLASS_LINK_URL;
};
export const classLinkEnabled = () => classEndpoint() !== '';

export const cleanCode = (s: string, max: number) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, max);

/** The current link, or null once the class code has finished (plus the late-send grace). */
export const getClassLink = (now = Date.now()): ClassLink | null => {
  const link = read<ClassLink>(LINK_KEY);
  if (!link || typeof link.endsAt !== 'number') return null;
  if (now > link.endsAt + LATE_GRACE_MS) { write(LINK_KEY, null); return null; }
  return link;
};

export const rememberedStudentCode = () => read<string>(STUDENT_KEY) || '';

export const leaveClass = () => write(LINK_KEY, null);

/** The activity the class code is locked to, while the class code is open; otherwise null. */
export const lockedActivity = (now = Date.now()): AssignedActivity | null => {
  const link = getClassLink(now);
  return link && link.activity && now <= link.endsAt ? link.activity : null;
};

const readActivity = (a: unknown): AssignedActivity | null => {
  if (!a || typeof a !== 'object') return null;
  const o = a as Record<string, unknown>;
  if (typeof o.page !== 'string' || !/^[a-z0-9][a-z0-9_/-]{0,119}$/i.test(o.page)) return null;
  const level = Number(o.level);
  return {
    page: o.page,
    title: typeof o.title === 'string' && o.title ? o.title : o.page,
    level: level >= 1 && level <= 3 ? Math.round(level) : undefined,
    roundType: o.roundType === 'TIME_ATTACK' ? 'TIME_ATTACK' : 'FIXED_PROBLEMS',
  };
};

// ------------------------------------------------------------------ network

async function post(body: Record<string, unknown>): Promise<{ ok: boolean; error?: string; [k: string]: unknown }> {
  const res = await fetch(classEndpoint(), {
    method: 'POST',
    // text/plain keeps this a "simple" request, which Apps Script accepts from any site
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(body),
    redirect: 'follow',
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

const JOIN_ERRORS: Record<string, string> = {
  student: "That student code isn't on the list. Check it with your teacher.",
  session: "That class code isn't right. Check the board.",
  'not-open': "That class code hasn't started yet.",
  closed: 'That class code has finished.',
  class: 'That class code is for a different class.',
  busy: 'Too many wrong codes. Wait a few minutes and try again.',
};

export async function joinClass(studentRaw: string, sessionRaw: string): Promise<{ ok: true; link: ClassLink } | { ok: false; message: string }> {
  const student = cleanCode(studentRaw, STUDENT_CODE_LENGTH);
  const session = cleanCode(sessionRaw, CLASS_CODE_LENGTH);
  if (student.length !== STUDENT_CODE_LENGTH) return { ok: false, message: `Your code has ${STUDENT_CODE_LENGTH} characters.` };
  if (session.length !== CLASS_CODE_LENGTH) return { ok: false, message: `The class code has ${CLASS_CODE_LENGTH} characters.` };
  let r;
  try { r = await post({ action: 'join', student, session }); }
  catch { return { ok: false, message: "Couldn't reach your teacher's class list. Check the internet and try again." }; }
  if (!r.ok) return { ok: false, message: JOIN_ERRORS[r.error || ''] || 'Something went wrong. Try again.' };
  const activity = readActivity(r.activity);
  const link: ClassLink = { student, session, cls: String(r.class || ''), endsAt: Number(r.endsAt) || Date.now() + 3600000, activity };
  // start the activity at the teacher's level; the page then remembers any level-ups
  const levelKey = activity && activity.level ? activityLevelKey(activity.page) : null;
  if (levelKey) { try { localStorage.setItem(levelKey, String(activity!.level)); } catch { /* storage blocked */ } }
  write(LINK_KEY, link);
  write(STUDENT_KEY, student);
  void flushOutbox();
  return { ok: true, link };
}

const outbox = (): Queued[] => { const q = read<Queued[]>(OUTBOX_KEY); return Array.isArray(q) ? q : []; };

const PERMANENT = new Set(['student', 'session', 'closed', 'class', 'activity', 'bad-request']);

/** Sends one item. true = done with it (sent, or refused for good), false = try again later. */
async function deliver(item: Queued): Promise<{ done: boolean; sent: boolean }> {
  try {
    const r = await post({ action: 'submit', student: item.student, session: item.session, result: item.result });
    if (r.ok) return { done: true, sent: true };
    return { done: PERMANENT.has(r.error || ''), sent: false };
  } catch { return { done: false, sent: false }; }
}

let flushing: Promise<void> | null = null;
/** Sends any results that are waiting. Safe to call often. */
export function flushOutbox(): Promise<void> {
  if (!classLinkEnabled()) return Promise.resolve();
  if (flushing) return flushing;
  flushing = (async () => {
    const items = outbox();
    const keep: Queued[] = [];
    for (const item of items) { const r = await deliver(item); if (!r.done) keep.push(item); }
    // anything queued while we were sending is kept too
    const added = outbox().slice(items.length);
    write(OUTBOX_KEY, keep.concat(added).slice(-OUTBOX_MAX));
  })().finally(() => { flushing = null; });
  return flushing;
}

const sends = new Map<string, Promise<SendStatus>>();

/** Sends a finished round if this student has joined a class. The same round is only sent once. */
export function sendRound(r: RoundResult): Promise<SendStatus> {
  if (!classLinkEnabled()) return Promise.resolve('off');
  const link = getClassLink();
  if (!link) return Promise.resolve('off');
  if (r.finishedAt > link.endsAt + LATE_GRACE_MS) return Promise.resolve('off');
  if (link.activity && r.page !== link.activity.page) return Promise.resolve('off'); // not the class activity
  const submissionId = `${link.student}-${r.page}-${r.startedAt}`.slice(0, 64);
  let p = sends.get(submissionId);
  if (!p) { p = sendNow(r, link, submissionId); sends.set(submissionId, p); }
  return p;
}

async function sendNow(r: RoundResult, link: ClassLink, submissionId: string): Promise<SendStatus> {
  const item: Queued = {
    student: link.student,
    session: link.session,
    result: {
      ...r,
      accuracy: Math.round(r.accuracy),
      startedAt: new Date(r.startedAt).toISOString(),
      finishedAt: new Date(r.finishedAt).toISOString(),
      submissionId,
      appVersion: APP_VERSION,
    },
  };
  await flushing;
  const res = await deliver(item);
  if (res.sent) { void flushOutbox(); return 'sent'; }
  if (res.done) return 'refused';
  write(OUTBOX_KEY, outbox().concat([item]).slice(-OUTBOX_MAX));
  return 'queued';
}
