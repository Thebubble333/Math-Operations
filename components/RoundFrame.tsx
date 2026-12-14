import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameType } from '../types';
import { ClassReport } from './ClassLink';
import { getClassLink } from '../utils/classLink';

/* ----------------------------------------------------------------------------
 * The round frame for pages that run their own questions (Alt 5, Both Sides,
 * Partial Fractions). It keeps score the same way as the other pages: Fixed or
 * Time rounds, QPM, streak, the summary card, and the class report.
 *
 *   const round = useRound({ gameType, timeLimit, target: 10 });
 *   round.record(true)          // after each question (true = right first time)
 *   round.ended                 // show <RoundSummary> instead of the question
 *   round.restart()             // Play Again
 * -------------------------------------------------------------------------- */

export interface RoundSession {
  correct: number; attempts: number; combo: number; best: number; done: number;
  start: number; end: number | null;
}
const fresh = (): RoundSession => ({ correct: 0, attempts: 0, combo: 0, best: 0, done: 0, start: Date.now(), end: null });

export interface Round {
  session: RoundSession;
  gameType: GameType;
  target: number;
  timeLimit: number;
  elapsed: number;       // seconds
  qpm: number;
  ended: boolean;
  /** Record one finished question. Returns true when that ends a Fixed round. */
  record: (right: boolean) => boolean;
  /** A wrong try on a question that is not finished yet (streak resets, counts as an attempt). */
  miss: () => void;
  finish: () => void;
  restart: () => void;
}

export function useRound({ gameType, timeLimit, target }: { gameType: GameType; timeLimit: number; target: number }): Round {
  const [session, setSession] = useState<RoundSession>(fresh);
  const [now, setNow] = useState(Date.now());
  const ref = useRef(session); ref.current = session;

  useEffect(() => {
    if (session.end) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [session.end]);
  const elapsed = Math.max(0, ((session.end || now) - session.start) / 1000);
  useEffect(() => {
    if (gameType === 'TIME_ATTACK' && !session.end && elapsed >= timeLimit) setSession(s => ({ ...s, end: Math.min(Date.now(), s.start + timeLimit * 1000) }));
  }, [elapsed, gameType, timeLimit, session.end]);

  const record = useCallback((right: boolean) => {
    const s = ref.current;
    if (s.end) return true;
    const done = s.done + 1;
    const combo = right ? s.combo + 1 : 0;
    const ends = gameType === 'FIXED_PROBLEMS' && done >= target;
    const next = { ...s, done, combo, best: Math.max(s.best, combo), correct: s.correct + (right ? 1 : 0), attempts: s.attempts + 1 };
    ref.current = next;
    setSession(next);
    return ends;
  }, [gameType, target]);

  const miss = useCallback(() => {
    const s = ref.current;
    if (s.end) return;
    const next = { ...s, combo: 0, attempts: s.attempts + 1 };
    ref.current = next;
    setSession(next);
  }, []);

  const finish = useCallback(() => setSession(s => (s.end ? s : { ...s, end: Date.now() })), []);
  const restart = useCallback(() => { const s = fresh(); ref.current = s; setSession(s); setNow(Date.now()); }, []);

  const qpm = session.done > 0 && elapsed > 0 ? Math.round(session.correct / (elapsed / 60)) : 0;
  return { session, gameType, target, timeLimit, elapsed, qpm, ended: !!session.end, record, miss, finish, restart };
}

/** Thin progress bar along the top, plus QPM, streak and "Problem n / N" (or the time left). */
export const RoundStatus: React.FC<{ round: Round; className?: string }> = ({ round, className = '' }) => {
  const { session, gameType, target, timeLimit, elapsed } = round;
  const progress = gameType === 'TIME_ATTACK' ? Math.min(100, (elapsed / timeLimit) * 100) : Math.min(100, (session.done / target) * 100);
  const left = Math.max(0, Math.ceil(timeLimit - elapsed));
  return (
    <>
      <div className="fixed top-0 left-0 w-full h-1.5 bg-slate-200 dark:bg-slate-800 z-50">
        <div className="h-full bg-indigo-500 transition-all duration-300 ease-out" style={{ width: `${progress}%` }} />
      </div>
      <div className={`flex items-center gap-2 shrink-0 ${className}`}>
        <div className="px-3 py-1.5 bg-white dark:bg-slate-800 rounded-xl shadow-sm text-center min-w-[3.5rem]">
          <div className="text-sm font-black text-indigo-500 leading-none">{round.qpm}</div>
          <div className="text-[8px] uppercase font-bold text-slate-400">QPM</div>
        </div>
        <div className="px-3 py-1.5 bg-white dark:bg-slate-800 rounded-xl shadow-sm text-center min-w-[3.5rem]">
          <div className="text-sm font-black text-orange-500 leading-none">{session.combo}</div>
          <div className="text-[8px] uppercase font-bold text-slate-400">Streak</div>
        </div>
        <div className="px-3 py-1.5 bg-white dark:bg-slate-800 rounded-xl shadow-sm text-center min-w-[4.5rem]">
          <div className="text-sm font-black text-slate-700 dark:text-slate-200 leading-none">
            {gameType === 'TIME_ATTACK' ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : `${Math.min(session.done + 1, target)} / ${target}`}
          </div>
          <div className="text-[8px] uppercase font-bold text-slate-400">{gameType === 'TIME_ATTACK' ? 'Time' : 'Problem'}</div>
        </div>
      </div>
    </>
  );
};

/** The summary card, as on the other pages. `page` is the address the round is recorded under. */
export const RoundSummary: React.FC<{
  round: Round;
  page: string;
  title: string;
  subtitle?: string;
  /** false: the round is not sent to the teacher (e.g. self-marked rounds) */
  report?: boolean;
  onPlayAgain: () => void;
  onBack: () => void;
  children?: React.ReactNode;
}> = ({ round, page, title, subtitle, report = true, onPlayAgain, onBack, children }) => {
  const { session, gameType } = round;
  const accuracy = session.attempts ? Math.round((session.correct / session.attempts) * 100) : 100;
  const secs = Math.round(round.elapsed);
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-slate-50 dark:bg-slate-900">
      <div className="bg-white dark:bg-slate-800 w-full max-w-md rounded-[3rem] p-10 shadow-2xl border-b-8 border-slate-200 dark:border-slate-700 text-center">
        <div className="w-16 h-16 bg-emerald-500 rounded-full flex items-center justify-center text-white text-3xl mx-auto mb-4 shadow-xl">✓</div>
        <h2 className="text-4xl font-black text-slate-800 dark:text-slate-100 italic">{gameType === 'TIME_ATTACK' ? "TIME'S UP" : 'SESSION CLEAR'}</h2>
        <span className="inline-block mt-2 mb-6 px-3 py-1 bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400 text-xs font-bold uppercase tracking-widest rounded-full">
          {title}{subtitle ? ` · ${subtitle}` : ''}
        </span>
        {report && session.end && (
          <ClassReport result={{ page, pageTitle: title, roundType: gameType, correct: session.correct, attempts: session.attempts, accuracy, pace: round.qpm, paceUnit: 'QPM', seconds: secs, bestStreak: session.best, done: session.done, startedAt: session.start, finishedAt: session.end }} />
        )}
        {!report && getClassLink() && (
          <p className="-mt-2 mb-5 text-xs font-bold text-slate-400">Self-marked rounds are not sent to your teacher.</p>
        )}
        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="bg-slate-50 dark:bg-slate-900/50 p-5 rounded-3xl col-span-2 flex justify-between items-center px-8">
            <div className="text-left">
              <div className="text-4xl font-black text-slate-800 dark:text-white">{session.correct}<span className="text-slate-300 dark:text-slate-600 text-2xl">/{session.attempts}</span></div>
              <div className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Score</div>
            </div>
            <div className="text-right">
              <div className="text-4xl font-black text-indigo-500">{accuracy}%</div>
              <div className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Accuracy</div>
            </div>
          </div>
          <div className="bg-slate-50 dark:bg-slate-900/50 p-5 rounded-3xl">
            <div className="text-3xl font-black text-orange-500">{round.qpm}</div>
            <div className="text-[9px] uppercase font-bold text-slate-400">Avg QPM</div>
          </div>
          <div className="bg-slate-50 dark:bg-slate-900/50 p-5 rounded-3xl">
            <div className="text-3xl font-black text-emerald-500">{gameType === 'TIME_ATTACK' ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}` : `${secs}s`}</div>
            <div className="text-[9px] uppercase font-bold text-slate-400">Time</div>
          </div>
          <div className="bg-slate-50 dark:bg-slate-900/50 p-5 rounded-3xl col-span-2">
            <div className="text-3xl font-black text-violet-500">{session.best}</div>
            <div className="text-[9px] uppercase font-bold text-slate-400">Best Streak</div>
          </div>
        </div>
        {children}
        <button onClick={onPlayAgain} className="w-full py-5 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-3xl shadow-lg transition-all active:scale-95 mb-4 uppercase tracking-tight">Play Again</button>
        <button onClick={onBack} className="w-full py-5 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 font-black rounded-3xl transition-all uppercase tracking-tight">Back to Menu</button>
      </div>
    </div>
  );
};
