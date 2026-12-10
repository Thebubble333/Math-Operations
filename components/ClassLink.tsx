import React, { useEffect, useRef, useState } from 'react';
import {
  CLASS_CODE_LENGTH, STUDENT_CODE_LENGTH, ClassLink, RoundResult, SendStatus,
  classLinkEnabled, cleanCode, getClassLink, joinClass, leaveClass, lockedActivity, onClassLinkChange, rememberedStudentCode, sendRound,
} from '../utils/classLink';
import { AssignedActivity } from '../utils/classActivities';

const timeText = (ms: number) => new Date(ms).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

/** Re-reads a value from the class link whenever the student joins or leaves, and every 30 seconds (class codes end). */
function useClassValue<T>(get: () => T): T {
  const [v, setV] = useState<T>(get);
  useEffect(() => {
    const update = () => setV(get());
    const stop = onClassLinkChange(update);
    const t = setInterval(update, 30000);
    return () => { stop(); clearInterval(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return v;
}

/** The activity this student's class code is locked to, or null. */
export const useLockedActivity = () => useClassValue(() => lockedActivity());

const roundText = (a: AssignedActivity) =>
  (a.level ? `Level ${a.level} · ` : '') + (a.roundType === 'TIME_ATTACK' ? 'Timed round' : 'Fixed round');

/** Small "Class" button for the top right of the main menu. Hidden until a class link address is set. */
export const ClassButton: React.FC = () => {
  const link = useClassValue(() => getClassLink());
  const [open, setOpen] = useState(false);
  if (!classLinkEnabled()) return null;
  const live = link && Date.now() <= link.endsAt;
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="absolute top-3 right-3 sm:top-4 sm:right-4 z-40 flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold tracking-wide bg-white/70 dark:bg-slate-800/70 text-slate-400 dark:text-slate-500 hover:text-indigo-500 dark:hover:text-indigo-400 border border-slate-200 dark:border-slate-700 shadow-sm backdrop-blur transition"
        title={live ? `Signed in to class until ${timeText(link!.endsAt)}` : 'Join your class'}
      >
        <span className={`w-2 h-2 rounded-full ${live ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'}`} />
        {live ? (link!.cls || 'Class') : 'Class'}
      </button>
      {open && <ClassDialog link={live ? link : null} onClose={() => setOpen(false)} />}
    </>
  );
};

const ClassDialog: React.FC<{ link: ClassLink | null; onClose: () => void }> = ({ link, onClose }) => {
  const [student, setStudent] = useState(rememberedStudentCode);
  const [session, setSession] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [joined, setJoined] = useState<ClassLink | null>(null);
  const studentRef = useRef<HTMLInputElement>(null);
  const sessionRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (link) return;
    (student.length === STUDENT_CODE_LENGTH ? sessionRef : studentRef).current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const submit = async (s = student, c = session) => {
    if (busy || s.length !== STUDENT_CODE_LENGTH || c.length !== CLASS_CODE_LENGTH) return;
    setBusy(true); setMessage('');
    const r = await joinClass(s, c);
    setBusy(false);
    if ('link' in r) setJoined(r.link);
    else { setMessage(r.message); setSession(''); setTimeout(() => sessionRef.current?.focus(), 0); }
  };

  const onStudent = (v: string) => {
    const s = cleanCode(v, STUDENT_CODE_LENGTH);
    setStudent(s); setMessage('');
    if (s.length === STUDENT_CODE_LENGTH) sessionRef.current?.focus();
  };
  const onSession = (v: string) => {
    const c = cleanCode(v, CLASS_CODE_LENGTH);
    setSession(c); setMessage('');
    if (c.length === CLASS_CODE_LENGTH) void submit(student, c);
  };

  const shown = joined || link;
  const field = 'w-full text-center font-mono text-2xl tracking-[0.3em] uppercase py-3 rounded-2xl bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 border-2 border-slate-200 dark:border-slate-700 focus:border-indigo-400 outline-none';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4" onClick={onClose}>
      <div className="bg-white dark:bg-slate-800 w-full max-w-xs rounded-[2rem] p-8 shadow-2xl text-center" onClick={e => e.stopPropagation()} role="dialog" aria-label="Join your class">
        {shown ? (
          <>
            <div className="w-12 h-12 bg-emerald-500 rounded-full flex items-center justify-center text-white text-2xl mx-auto mb-3">✓</div>
            <h2 className="text-xl font-black text-slate-800 dark:text-slate-100">{joined ? "You're in" : 'Signed in'}{shown.cls ? ` · ${shown.cls}` : ''}</h2>
            {shown.activity ? (
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                Your teacher has set <span className="font-bold text-slate-700 dark:text-slate-200">{shown.activity.title}</span>. Only that activity goes to your teacher, until {timeText(shown.endsAt)}.
              </p>
            ) : (
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                Your rounds go to your teacher until {timeText(shown.endsAt)}.
              </p>
            )}
            <p className="mt-1 text-xs font-mono tracking-widest text-slate-400">{shown.student}</p>
            <button onClick={onClose} className="mt-6 w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-2xl uppercase tracking-tight">Start practising</button>
            <button onClick={() => { leaveClass(); onClose(); }} className="mt-2 w-full py-2 text-xs font-bold text-slate-400 hover:text-rose-500 uppercase tracking-wider">Sign out</button>
          </>
        ) : (
          <form onSubmit={e => { e.preventDefault(); void submit(); }}>
            <h2 className="text-xl font-black text-slate-800 dark:text-slate-100 mb-5">Join your class</h2>
            <label className="block text-[10px] uppercase font-black tracking-widest text-slate-400 mb-1" htmlFor="mf-student">Your code</label>
            <input id="mf-student" ref={studentRef} value={student} onChange={e => onStudent(e.target.value)} className={field}
              autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={STUDENT_CODE_LENGTH + 4} disabled={busy} />
            <label className="block text-[10px] uppercase font-black tracking-widest text-slate-400 mt-4 mb-1" htmlFor="mf-session">Class code</label>
            <input id="mf-session" ref={sessionRef} value={session} onChange={e => onSession(e.target.value)} className={field}
              autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={CLASS_CODE_LENGTH + 4} disabled={busy} />
            <p className={`mt-4 min-h-[2.5rem] text-sm ${message ? 'text-rose-500' : 'text-slate-400'}`}>
              {busy ? 'Checking…' : message || 'The class code is on the board.'}
            </p>
            <button type="submit" disabled={busy} className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-black rounded-2xl uppercase tracking-tight">Join</button>
            <button type="button" onClick={onClose} className="mt-2 w-full py-2 text-xs font-bold text-slate-400 hover:text-slate-600 uppercase tracking-wider">Cancel</button>
          </form>
        )}
      </div>
    </div>
  );
};

/**
 * Shown in place of the menus while the class code is locked to one activity:
 * the activity, a Start button, and a way to sign out.
 */
export const ClassActivityHome: React.FC<{ activity: AssignedActivity; onStart: () => void }> = ({ activity, onStart }) => {
  const link = getClassLink();
  const startRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    startRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Enter' && document.activeElement === document.body) onStart(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onStart]);
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-slate-50 dark:bg-slate-900">
      <div className="bg-white dark:bg-slate-800 w-full max-w-md rounded-[3rem] p-10 shadow-2xl border-b-8 border-slate-200 dark:border-slate-700 text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-300 text-[10px] font-black uppercase tracking-widest">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />Class activity{link?.cls ? ` · ${link.cls}` : ''}
        </div>
        <h1 className="mt-5 text-3xl font-black text-slate-800 dark:text-slate-100 tracking-tight">{activity.title}</h1>
        <p className="mt-2 text-sm font-bold text-slate-400 uppercase tracking-wider">{roundText(activity)}</p>
        <button ref={startRef} onClick={onStart}
          className="mt-8 w-full py-5 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-3xl shadow-lg transition-all active:scale-95 uppercase tracking-tight">
          Start
        </button>
        {link && (
          <p className="mt-6 text-xs text-slate-400">
            Your rounds go to your teacher until {timeText(link.endsAt)}.
            <span className="block mt-1 font-mono tracking-widest">{link.student}</span>
          </p>
        )}
        <button onClick={() => leaveClass()} className="mt-3 text-[10px] font-bold text-slate-400 hover:text-rose-500 uppercase tracking-wider">Sign out of class</button>
      </div>
    </div>
  );
};

const STATUS_TEXT: Partial<Record<SendStatus, string>> = {
  sending: 'Sending to your teacher…',
  sent: '✓ Sent to your teacher',
  queued: 'Saved. It will send when you are back online.',
  refused: "Not sent: your class code has finished.",
};

/** Sends a finished round once (if the student has joined a class) and shows one quiet line. */
export const ClassReport: React.FC<{ result: RoundResult }> = ({ result }) => {
  const [status, setStatus] = useState<SendStatus>(() => (getClassLink() ? 'sending' : 'off'));
  const id = `${result.page}-${result.startedAt}`;
  useEffect(() => {
    let alive = true;
    sendRound(result).then(s => { if (alive) setStatus(s); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  const text = STATUS_TEXT[status];
  if (!text) return null;
  return <p className={`-mt-2 mb-5 text-xs font-bold ${status === 'sent' ? 'text-emerald-500' : 'text-slate-400'}`}>{text}</p>;
};
