import React, { useState, useEffect, useRef } from 'react';
import Latex from 'react-latex-next';
import { GameMode, GameStats, CurrentStats, MathProblem, GraphConfig, FeedbackToken } from '../types';
import Numpad from './Numpad';
import GraphCard from './GraphCard';
import TrigGame from './TrigGame';
import SampleProportionsGame from './SampleProportionsGame';
import MathText from './MathText';

interface ActiveGameProps {
  mode: GameMode;
  setMode: (mode: GameMode) => void;
  session: CurrentStats;
  problem: MathProblem | null;
  setProblem: React.Dispatch<React.SetStateAction<MathProblem | null>>;
  input: string;
  setInput: (val: string) => void;
  isShaking: boolean;
  isCorrectFlash: boolean;
  isSuccess: boolean;
  setIsSuccess: React.Dispatch<React.SetStateAction<boolean>>;
  isError: boolean;
  handleInputChange: (val: string) => void;
  handleCorrect: () => void;
  triggerError: (isSignError?: boolean, wipeInput?: boolean, delayMs?: number) => void;
  handleSkip: () => void;
  stats: GameStats;
  accuracy: number;
  targetProblems: number;
  inputRef: React.RefObject<HTMLInputElement>;
  graphConfig: GraphConfig;
  unsimplifiedAnswer?: string | null;
  granularFeedback?: FeedbackToken[] | null;
  lastIncorrectFeedback?: FeedbackToken[] | null;
  lastPartialFeedback?: FeedbackToken[] | null;
  onSubmitAnswer?: () => void;
}

const ActiveGame: React.FC<ActiveGameProps> = ({
  mode,
  setMode,
  session,
  problem,
  setProblem,
  input,
  setInput,
  isShaking,
  isCorrectFlash,
  isSuccess,
  setIsSuccess,
  isError,
  handleInputChange,
  handleCorrect,
  triggerError,
  handleSkip,
  stats,
  accuracy,
  targetProblems,
  inputRef,
  graphConfig,
  unsimplifiedAnswer,
  granularFeedback,
  lastIncorrectFeedback,
  lastPartialFeedback,
  onSubmitAnswer,
}) => {
  const [surdOutside, setSurdOutside] = useState('');
  const [surdInside, setSurdInside] = useState('');
  const [surdFocus, setSurdFocus] = useState<'outside'|'inside'>('outside');

  const [sciA, setSciA] = useState('');
  const [sciN, setSciN] = useState('');
  const [sciFocus, setSciFocus] = useState<'a'|'n'>('a');

  const [fracFocus, setFracFocus] = useState<'num' | 'den'>('den');
  const numRef = useRef<HTMLInputElement>(null);
  const denRef = useRef<HTMLInputElement>(null);

  const [showingAnswer, setShowingAnswer] = useState(false);
  const [canGoNext, setCanGoNext] = useState(false);
  const [timeRemaining, setTimeRemaining] = useState(session.timeLimit || 0);

  const isAlgebraMode = mode === GameMode.EXPANDING_NEGATIVES || 
                        mode === GameMode.YEAR8_ADD_SUB_ALGEBRA || 
                        mode === GameMode.YEAR8_MULT_DIV_ALGEBRA || 
                        mode === GameMode.YEAR8_EXPANDING || 
                        mode === GameMode.YEAR8_FACTORISING ||
                        mode === GameMode.SEAL8_FACTORISE_DOTS ||
                        mode === GameMode.SEAL8_FACTORISE_MONIC ||
                        mode === GameMode.SEAL8_COMPLETING_SQUARE ||
                        mode === GameMode.TWO_STEP_EQUATIONS;

  const progressPercentage = session.gameType === 'TIME_ATTACK' && session.timeLimit
    ? ((session.timeLimit - timeRemaining) / session.timeLimit) * 100
    : (session.correctCount / targetProblems) * 100;

  useEffect(() => {
    if (session.gameType === 'TIME_ATTACK' && session.timeLimit && session.startTime) {
      const interval = setInterval(() => {
        const elapsed = (Date.now() - session.startTime!) / 1000;
        const remaining = Math.max(0, session.timeLimit! - elapsed);
        setTimeRemaining(remaining);
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [session.gameType, session.timeLimit, session.startTime]);

  const renderFeedbackToken = (text: string) => {
    if (!isAlgebraMode) return text;
    const parts = text.split('^');
    if (parts.length === 1) return text;

    const elements = [<span key={0} className="align-baseline">{parts[0]}</span>];
    for (let i = 1; i < parts.length; i++) {
        const pStr = parts[i];
        let power = '';
        let rest = '';
        const match = pStr.match(/^(\d+)(.*)$/);
        if (match) {
            power = match[1];
            rest = match[2];
        } else {
            power = pStr.charAt(0);
            rest = pStr.substring(1);
        }
        elements.push(
            <sup key={`p${i}`} className="text-[0.6em] font-bold relative inline-block mx-[1px] tracking-tight text-inherit">
                {power}
            </sup>
        );
        if (rest) {
            elements.push(<span key={`r${i}`} className="align-baseline">{rest}</span>);
        }
    }
    return <span className="inline-flex items-baseline">{elements}</span>;
  };

  const renderAlgebraInputOverlay = (text: string, isActive: boolean) => {
    const parts = text.split('^');
    if (parts.length === 1) {
      return (
        <span className="inline-flex items-baseline justify-center h-full">
          <span>{parts[0]}</span>
          {isActive && <span className={`w-1 h-[1em] bg-indigo-400 ml-1 inline-block ${isSuccess || showingAnswer ? 'opacity-0' : 'animate-pulse opacity-80'}`} style={{ verticalAlign: 'baseline' }} />}
        </span>
      );
    }

    const elements = [];
    elements.push(<span key={0} className="align-baseline">{parts[0]}</span>);
    
    for (let i = 1; i < parts.length; i++) {
        const pStr = parts[i];
        
        let power = '';
        let rest = '';
        const match = pStr.match(/^(\d+)(.*)$/);
        if (match) {
           power = match[1];
           rest = match[2];
        } else {
           power = pStr.charAt(0);
           rest = pStr.substring(1);
        }

        const isLast = i === parts.length - 1;
        const isTypingPower = isLast && power === '';

        elements.push(
            <sup key={`p${i}`} className={`text-[0.6em] font-bold ${isSuccess ? 'text-emerald-500' : isError ? 'text-rose-500' : 'text-indigo-500'} relative inline-block mx-[2px] tracking-tight`}>
                {power}
                {isActive && isTypingPower && (
                  <span className={`absolute top-0 -right-[4px] w-[3px] h-[1em] bg-indigo-400 inline-block ${isSuccess || showingAnswer ? 'opacity-0' : 'animate-pulse opacity-80'}`} />
                )}
            </sup>
        );
        if (rest) {
            elements.push(<span key={`r${i}`} className="align-baseline">{rest}</span>);
        }
    }
    
    const lastPart = parts[parts.length - 1];
    const matchLine = lastPart.match(/^(\d+)(.*)$/);
    const lastRest = matchLine ? matchLine[2] : lastPart.substring(1);
    
    const isTypingPowerOverall = parts.length > 1 && lastRest === '';
    
    if (isActive && !isTypingPowerOverall) {
        elements.push(
            <span key="cursor" className={`w-1 h-[1em] bg-indigo-400 ml-1 inline-block ${isSuccess || showingAnswer ? 'opacity-0' : 'animate-pulse opacity-80'}`} style={{ verticalAlign: 'baseline' }} />
        );
    }

    return <span className="inline-flex items-baseline justify-center h-full">{elements}</span>;
  };

  useEffect(() => {
    setSurdOutside('');
    setSurdInside('');
    setSurdFocus('outside');
    setSciA('');
    setSciN('');
    setSciFocus('a');
    if (mode === GameMode.SEAL8_COMPLETING_SQUARE || mode === GameMode.SEAL8_FACTORISE_DOTS || mode === GameMode.SEAL8_FACTORISE_MONIC) {
      setInput('(');
    } else {
      setInput('');
    }
    setShowingAnswer(false);
    setCanGoNext(false);
    
    // Focus the appropriate input
    setTimeout(() => {
      if (mode === GameMode.SEAL8_COMPLETING_SQUARE) {
        numRef.current?.focus();
      } else {
        inputRef.current?.focus();
      }
    }, 50);
  }, [problem, setInput, mode, inputRef]);

  useEffect(() => {
    if (!isError) {
      if (mode === GameMode.SIMPLIFY_SURDS) {
        setSurdOutside('');
        setSurdInside('');
        setSurdFocus('outside');
      } else if (mode === GameMode.SIG_FIGS_SCI_NOTATION) {
        setSciA('');
        setSciN('');
        setSciFocus('a');
        setInput('');
      }
    }
  }, [isError, mode, setInput]);

  const handleSciInput = (val: string) => {
    if (!problem || session.endTime || isSuccess || isError) return;

    const ans = JSON.parse(problem.answer);
    const isSci = ans.type === 'sci';

    if (val === 'Backspace' || val === 'C') {
      if (isSci) {
        if (sciFocus === 'n') {
          if (sciN.length > 0) {
            setSciN(sciN.slice(0, -1));
          } else {
            setSciFocus('a');
          }
        } else {
          setSciA(sciA.slice(0, -1));
        }
      } else {
        setInput(input.slice(0, -1));
      }
      return;
    }

    if (isSci && (val === 'EXP' || val === 'e' || val === 'E')) {
      setSciFocus('n');
      return;
    }

    if (!/[0-9.-]/.test(val)) return;

    if (isSci) {
      if (sciFocus === 'a') {
        if (val === '-' && sciA.length > 0) return;
        if (val === '.' && sciA.includes('.')) return;
        const newA = sciA + val;
        setSciA(newA);
        
        if (newA === ans.a) {
          setTimeout(() => setSciFocus('n'), 50);
        } else if (newA.length >= ans.a.length && newA !== ans.a) {
          triggerError();
        }
      } else {
        if (val === '-' && sciN.length > 0) return;
        if (val === '.') return; // No decimals in exponent
        const newN = sciN + val;
        setSciN(newN);
        
        if (newN === ans.n && sciA === ans.a) {
          setIsSuccess(true);
          setTimeout(() => {
            handleCorrect();
            setIsSuccess(false);
          }, 250);
        } else if (newN.length >= ans.n.length && newN !== ans.n) {
          triggerError();
        }
      }
    } else {
      if (val === '-' && input.length > 0) return;
      if (val === '.' && input.includes('.')) return;
      
      const newVal = input + val;
      setInput(newVal);
      
      if (newVal === ans.value) {
        setIsSuccess(true);
        setTimeout(() => {
          handleCorrect();
          setIsSuccess(false);
        }, ans.type === 'count_sf' ? 500 : 250);
      } else if (newVal.length >= ans.value.length && newVal !== ans.value) {
        triggerError();
      }
    }
  };

  const handleSurdInput = (val: string) => {
    if (!problem || session.endTime || isSuccess || isError) return;

    if (val === 'Backspace' || val === 'C') {
      if (surdFocus === 'inside') {
        if (surdInside.length > 0) {
          setSurdInside(surdInside.slice(0, -1));
        } else {
          setSurdFocus('outside');
        }
      } else {
        setSurdOutside(surdOutside.slice(0, -1));
      }
      return;
    }

    if (val === 'r' || val === 'R' || val === '√') {
      setSurdFocus('inside');
      return;
    }

    if (!/[0-9]/.test(val)) return;

    const ans = JSON.parse(problem.answer);
    const expectedV = ans.v;
    const expectedO = ans.o;
    const expectedI = ans.i;

    if (surdFocus === 'outside') {
      const newOut = surdOutside + val;
      const o = parseInt(newOut);
      
      if (o * o > expectedV) {
        triggerError();
        return;
      }

      const canAppend = (o * 10) * (o * 10) <= expectedV;
      const isValidNow = expectedV % (o * o) === 0;

      setSurdOutside(newOut);

      if (o === expectedO) {
        setTimeout(() => setSurdFocus('inside'), 50);
      } else if (!canAppend) {
        if (isValidNow) {
          setTimeout(() => setSurdFocus('inside'), 50);
        } else {
          triggerError();
        }
      }
    } else {
      const newIn = surdInside + val;
      setSurdInside(newIn);
      
      const o = parseInt(surdOutside) || 1;
      const i = parseInt(newIn);
      const userV = o * o * i;

      if (userV === expectedV) {
        if (o === expectedO && i === expectedI) {
          setIsSuccess(true);
          setTimeout(() => {
            handleCorrect();
            setIsSuccess(false);
          }, 250);
        } else if (o > ans.a) {
          setIsSuccess(true);
          setTimeout(() => {
            setProblem(prev => {
              if (!prev) return prev;
              const newAns = { ...ans, a: o, n: i };
              return {
                ...prev,
                question: o === 1 ? `\\sqrt{${i}}` : `${o}\\sqrt{${i}}`,
                answer: JSON.stringify(newAns)
              };
            });
            setSurdOutside('');
            setSurdInside('');
            setSurdFocus('outside');
            setIsSuccess(false);
          }, 500);
        } else {
          triggerError();
        }
      } else {
        if (userV > expectedV || userV * 10 > expectedV) {
          triggerError();
        }
      }
    }
  };

  const onShowAnswerClick = () => {
    setShowingAnswer(true);
    if (problem) {
      if (mode === GameMode.EXPANDING_NEGATIVES) {
        const ans = JSON.parse(problem.answer);
        let ansStr = '';
        if (ans.x !== 0) {
          if (ans.x === 1) ansStr += 'x';
          else if (ans.x === -1) ansStr += '-x';
          else ansStr += `${ans.x}x`;
        }
        if (ans.c !== 0) {
          if (ans.c > 0 && ansStr !== '') ansStr += `+${ans.c}`;
          else ansStr += `${ans.c}`;
        }
        if (ansStr === '') ansStr = '0';
        setInput(ansStr);
      } else if (mode === GameMode.YEAR8_ADD_SUB_ALGEBRA || mode === GameMode.YEAR8_EXPANDING || mode === GameMode.YEAR8_MULT_DIV_ALGEBRA || mode === GameMode.YEAR8_FACTORISING) {
        const ans = JSON.parse(problem.answer);
        if (ans.type === 'multivar') {
          let str = '';
          const terms = ans.terms;
          const vars = Object.keys(terms).filter(k => k !== 'constant').sort();
          for (let i = 0; i < vars.length; i++) {
            const v = vars[i];
            const coef = terms[v];
            if (coef === 0) continue;
            if (str !== '' && coef > 0) str += '+';
            if (coef === -1) str += '-';
            else if (coef !== 1) str += coef;
            str += v;
          }
          if (terms.constant) {
            if (terms.constant > 0 && str !== '') str += '+';
            str += terms.constant;
          }
          if (str === '') str = '0';
          setInput(str);
        } else if (ans.isDiv) {
          setInput(ans.str);
        } else if (ans.type === 'factorise') {
          setInput(ans.str);
        } else {
          setInput(problem.answer.toString());
        }
      } else if (mode === GameMode.SEAL8_FACTORISE_DOTS || mode === GameMode.SEAL8_FACTORISE_MONIC || mode === GameMode.SEAL8_COMPLETING_SQUARE) {
        const ans = JSON.parse(problem.answer);
        if (ans.type === 'dots') {
           const aStr = ans.a === 1 ? '' : ans.a;
           setInput(`(${aStr}${ans.letter}-${ans.b})(${aStr}${ans.letter}+${ans.b})`);
        } else if (ans.type === 'monic_quadratic') {
           const pStr1 = ans.p > 0 ? `+${ans.p}` : `${ans.p}`;
           const qStr1 = ans.q > 0 ? `+${ans.q}` : `${ans.q}`;
           setInput(`(${ans.letter}${pStr1})(${ans.letter}${qStr1})`);
        } else if (ans.type === 'completing_square') {
           if (ans.b % 2 === 0) {
             const halfB = ans.b / 2;
             const sq = halfB * halfB;
             const sign = halfB > 0 ? '+' : ''; 
             setInput(`(${ans.letter}${sign}${halfB})^2-${sq}`);
           } else {
             const sqTop = ans.b * ans.b;
             const bAbs = Math.abs(ans.b);
             const sign = ans.b > 0 ? '+' : '-';
             setInput(`(${ans.letter}${sign}${bAbs}/2)^2-${sqTop}/4`);
           }
        }
      } else if (mode === GameMode.TWO_STEP_EQUATIONS) {
        const ans = JSON.parse(problem.answer);
        const ansStr = ans.den === 1 ? `${ans.num}` : `${ans.num}/${ans.den}`;
        setInput(ansStr);
      } else if (mode === GameMode.SIMPLIFY_SURDS) {
        const ans = JSON.parse(problem.answer);
        setSurdOutside(ans.o === 1 ? '' : ans.o.toString());
        setSurdInside(ans.i.toString());
      } else if (mode === GameMode.SIG_FIGS_SCI_NOTATION) {
        const ans = JSON.parse(problem.answer);
        if (ans.type === 'sci') {
          setSciA(ans.a);
          setSciN(ans.n);
        } else {
          setInput(ans.value);
        }
      } else if (problem.options) {
        // Multiple choice modes (Domain, Range, Calculus, Sample Proportions, Graphs, etc.)
        setInput(problem.answer.toString());
      } else {
        // Fallback for arithmetic modes (ADD_SUB, MULT_DIV, INDEX_LAWS, MIXED, etc.)
        setInput(problem.answer.toString());
      }
    }
    
    // Allow advancing immediately upon showing answer
    setCanGoNext(true);
  };

  useEffect(() => {
    if (mode === GameMode.SIMPLIFY_SURDS) {
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Backspace') {
          handleSurdInput('Backspace');
        } else if (e.key.toLowerCase() === 'r') {
          handleSurdInput('r');
        } else if (/[0-9]/.test(e.key) && e.key.length === 1) {
          handleSurdInput(e.key);
        }
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    } else if (mode === GameMode.SIG_FIGS_SCI_NOTATION) {
      const handleKeyDown = (e: KeyboardEvent) => {
        // Only handle keydown if we are not focused on the input element
        if (document.activeElement === inputRef.current) return;
        
        if (e.key === 'Backspace') {
          handleSciInput('Backspace');
        } else if (e.key.toLowerCase() === 'e') {
          handleSciInput('EXP');
        } else if (/[0-9.-]/.test(e.key) && e.key.length === 1) {
          handleSciInput(e.key);
        }
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }
  }, [mode, surdOutside, surdInside, surdFocus, sciA, sciN, sciFocus, input, problem, isSuccess, isError]);

  // Typing must work even after the student clicks somewhere else on the page.
  // If a key is pressed while no text box has focus, put focus back on the
  // answer box first, so the key lands there as normal.
  // (Surds and Sig Figs have their own window listeners above.)
  useEffect(() => {
    if (mode === GameMode.SIMPLIFY_SURDS || mode === GameMode.SIG_FIGS_SCI_NOTATION) return;
    const refocus = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const isTypingKey = (e.key.length === 1 && e.key !== ' ') || e.key === 'Backspace';
      if (!isTypingKey) return;
      const active = document.activeElement;
      if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) return;
      const target =
        (fracFocus === 'den' && denRef.current) ? denRef.current :
        (numRef.current || inputRef.current);
      if (target && !target.disabled) target.focus();
    };
    window.addEventListener('keydown', refocus);
    return () => window.removeEventListener('keydown', refocus);
  }, [mode, fracFocus, inputRef]);

  return (
    <div className={`min-h-screen transition-all duration-300 flex flex-col p-4 ${isCorrectFlash ? 'success-glow' : ''} bg-slate-50 dark:bg-slate-900`}>
      {/* Progress Bar */}
      <div className="fixed top-0 left-0 w-full h-1.5 bg-slate-200 dark:bg-slate-800 z-50">
        <div 
          className={`h-full bg-indigo-500 shadow-[0_0_10px_rgba(99,102,241,0.5)] ${session.gameType === 'TIME_ATTACK' ? 'transition-all duration-1000 ease-linear' : 'transition-all duration-300 ease-out'}`}
          style={{ width: `${progressPercentage}%` }}
        />
      </div>

      {/* Header Info */}
      <div className={`flex justify-between items-center mb-4 pt-6 mx-auto w-full ${mode === GameMode.METHODS_GRAPHS ? 'max-w-[98vw]' : 'max-w-4xl'}`}>
        <button 
          onClick={() => setMode(GameMode.NONE)}
          className="p-3 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-2xl font-black hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors shadow-sm"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M10 19l-7-7m0 0l7-7m-7 7h18"/></svg>
        </button>
        
        <div className="flex gap-4">
          <div className="bg-white dark:bg-slate-800 px-6 py-2 rounded-2xl shadow-sm border-b-4 border-indigo-100 dark:border-slate-950">
            <div className="text-xl font-black text-indigo-500 italic leading-none">{session.qpm}</div>
            <div className="text-[9px] uppercase tracking-tighter text-slate-400 font-black">QPM</div>
          </div>
          <div className="bg-white dark:bg-slate-800 px-6 py-2 rounded-2xl shadow-sm border-b-4 border-orange-100 dark:border-slate-950">
            <div className="text-xl font-black text-orange-500 italic leading-none">{session.combo}</div>
            <div className="text-[9px] uppercase tracking-tighter text-slate-400 font-black">Streak</div>
          </div>
        </div>
      </div>

      {/* Main Game Area */}
      <div className={`flex-1 flex flex-col items-center justify-center mx-auto w-full ${mode === GameMode.METHODS_GRAPHS ? 'max-w-[98vw]' : 'max-w-4xl'}`}>
        <div className={`text-center space-y-8 w-full transition-transform duration-100 ${isShaking ? 'shake' : ''}`}>
          <div className="relative mt-10 md:mt-0">
            <div className="text-[12px] absolute -top-8 left-1/2 -translate-x-1/2 font-black text-slate-300 dark:text-slate-700 uppercase tracking-[0.4em] whitespace-nowrap">
              {session.gameType === 'TIME_ATTACK' ? (
                <span>
                  Time: {Math.floor(timeRemaining / 60)}:{(Math.floor(timeRemaining) % 60).toString().padStart(2, '0')}
                </span>
              ) : (
                <span>Problem {session.correctCount + 1} / {targetProblems}</span>
              )}
            </div>
            {(() => {
              const isLatexMode = [
                GameMode.METHODS_GRAPHS,
                GameMode.METHODS_DERIVATIVES,
                GameMode.METHODS_ANTIDERIVATIVES,
                GameMode.METHODS_MIXED_CALCULUS,
                GameMode.YEAR12_MAXIMAL_DOMAIN,
                GameMode.YEAR12_RANGE,
                GameMode.TRIG_EXACT_VALUES,
                GameMode.INVERSE_TRIG_EXACT_VALUES,
                GameMode.INDEX_LAWS,
                GameMode.SIMPLIFY_SURDS,
                GameMode.SIG_FIGS_SCI_NOTATION,
                GameMode.EXPANDING_NEGATIVES,
                GameMode.TWO_STEP_EQUATIONS,
                GameMode.YEAR8_ADD_SUB_ALGEBRA,
                GameMode.YEAR8_MULT_DIV_ALGEBRA,
                GameMode.YEAR8_EXPANDING,
                GameMode.YEAR8_FACTORISING,
                GameMode.SEAL8_FACTORISE_DOTS,
                GameMode.SEAL8_FACTORISE_MONIC,
                GameMode.SEAL8_COMPLETING_SQUARE
              ].includes(mode);

              const isCalculusMode = [
                GameMode.METHODS_DERIVATIVES,
                GameMode.METHODS_ANTIDERIVATIVES,
                GameMode.METHODS_MIXED_CALCULUS,
              ].includes(mode);

              const isDomainRangeMode = mode === GameMode.YEAR12_MAXIMAL_DOMAIN || mode === GameMode.YEAR12_RANGE;
              const isSampleProportionsMode = [
                GameMode.METHODS_SAMPLE_PROPORTIONS,
                GameMode.METHODS_MARGIN_STEPS,
                GameMode.METHODS_NORMAL_SYMMETRY,
                GameMode.METHODS_TRIG_EQUATIONS,
                GameMode.METHODS_PROBABILITY
              ].includes(mode);

              if (isSampleProportionsMode) {
                return null;
              }

              return (
                <div className={`${isLatexMode ? (isDomainRangeMode ? 'text-2xl sm:text-4xl py-2' : isCalculusMode ? 'text-3xl sm:text-5xl py-4' : 'text-3xl sm:text-6xl py-4') : 'text-7xl sm:text-[10rem]'} !leading-normal font-black tracking-tight text-slate-800 dark:text-slate-50 tabular-nums select-none drop-shadow-sm flex justify-center items-center max-w-full px-2 text-center`}>
                  {isLatexMode ? (
                    problem && mode === GameMode.SIG_FIGS_SCI_NOTATION && JSON.parse(problem.answer).type === 'count_sf' ? (
                      <div className="flex items-center justify-center">
                        <Latex>{`$\\text{Sig figs in }$`}</Latex>
                        <span className="ml-2 font-mono tracking-widest relative">
                          {(() => {
                            const ans = JSON.parse(problem.answer);
                            const numStr = ans.numStr;
                            const sigStart = ans.sigStart;
                            const sigEnd = ans.sigEnd;
                            
                            return (
                              <>
                                <span>{numStr.slice(0, sigStart)}</span>
                                <span className={`${isSuccess ? 'bg-emerald-300/50 dark:bg-emerald-500/50 rounded px-0.5 transition-colors duration-300' : ''}`}>
                                  {numStr.slice(sigStart, sigEnd)}
                                </span>
                                <span>{numStr.slice(sigEnd)}</span>
                              </>
                            );
                          })()}
                        </span>
                        <Latex>{`$?$`}</Latex>
                      </div>
                    ) : (
                      <MathText content={problem?.question || ''} />
                    )
                  ) : (
                    problem?.question
                  )}
                </div>
              );
            })()}
          </div>
          
          {problem?.graph && (
            <div className="w-full max-w-sm mx-auto px-4 mb-4">
              <GraphCard 
                params={problem.graph}
                config={graphConfig}
                className="w-full shadow-sm"
              />
            </div>
          )}
          
          {mode === GameMode.METHODS_GRAPHS && problem?.options ? (
            <div 
              className="grid grid-cols-2 md:[grid-template-columns:repeat(var(--graph-cols),minmax(0,1fr))] gap-3 md:gap-6 max-w-[95vw] mx-auto w-full px-2 md:px-4"
              style={{ '--graph-cols': graphConfig.gridColumns } as React.CSSProperties}
            >
              {problem.options.map((opt, idx) => {
                const isSelectedAndCorrect = (showingAnswer || isSuccess) && idx.toString() === problem.answer.toString();
                const isSelectedAndWrong = isError && input === idx.toString();
                return (
                  <GraphCard 
                    key={idx}
                    params={opt}
                    config={graphConfig}
                    onClick={() => !showingAnswer && !isSuccess && !isError && handleInputChange(idx.toString())}
                    selected={isSelectedAndCorrect || isSelectedAndWrong}
                    isCorrect={isSelectedAndCorrect}
                    isError={isSelectedAndWrong}
                    className={`w-full shadow-sm hover:shadow-xl transition-shadow duration-200 ${(showingAnswer || isSuccess) && !isSelectedAndCorrect ? 'opacity-50' : ''}`}
                  />
                );
              })}
            </div>
          ) : ([GameMode.METHODS_DERIVATIVES, GameMode.METHODS_ANTIDERIVATIVES, GameMode.METHODS_MIXED_CALCULUS, GameMode.YEAR12_MAXIMAL_DOMAIN, GameMode.YEAR12_RANGE].includes(mode)) && problem?.options ? (
            <div className={`grid grid-cols-1 sm:grid-cols-2 ${problem.options.length === 6 ? 'lg:grid-cols-3' : ''} gap-4 sm:gap-6 w-full ${problem.options.length === 6 ? 'max-w-5xl' : 'max-w-4xl'} mx-auto px-4 mt-2 sm:mt-6 mb-8`}>
              {problem.options.map((opt: string, idx: number) => {
                const isSelectedAndCorrect = (showingAnswer || isSuccess) && idx.toString() === problem.answer.toString();
                const isSelectedAndWrong = isError && input === idx.toString();
                return (
                  <button
                    key={idx}
                    onClick={() => !showingAnswer && !isSuccess && !isError && handleInputChange(idx.toString())}
                    disabled={showingAnswer || isSuccess || isError}
                    className={`min-h-[100px] sm:min-h-[120px] text-base sm:text-2xl !leading-normal p-4 sm:p-6 rounded-3xl border-4 transition-all flex items-center justify-center font-bold tracking-wider shadow-sm
                      ${isSelectedAndCorrect ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 shadow-emerald-500/20' :
                        isSelectedAndWrong ? 'border-rose-500 bg-rose-500/10 text-rose-700 dark:text-rose-300 shadow-rose-500/20' :
                        'border-slate-200/80 dark:border-slate-700/80 hover:border-indigo-400 hover:shadow-xl hover:bg-slate-50 dark:hover:bg-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100'
                      } ${(showingAnswer || isSuccess) && !isSelectedAndCorrect ? 'opacity-40 grayscale-[0.5]' : ''}`}
                  >
                    <div className="max-w-full overflow-x-auto overflow-y-hidden scrollbar-none whitespace-nowrap flex items-center justify-center px-1">
                      <MathText content={opt} />
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (mode === GameMode.TRIG_EXACT_VALUES || mode === GameMode.INVERSE_TRIG_EXACT_VALUES) && problem ? (
            <TrigGame 
              problem={problem}
              onAnswer={handleInputChange}
              isSuccess={isSuccess}
              isError={isError}
              isInverse={mode === GameMode.INVERSE_TRIG_EXACT_VALUES}
              showingAnswer={showingAnswer}
              correctAnswer={problem.answer.toString()}
            />
          ) : ([
            GameMode.METHODS_SAMPLE_PROPORTIONS,
            GameMode.METHODS_MARGIN_STEPS,
            GameMode.METHODS_NORMAL_SYMMETRY,
            GameMode.METHODS_TRIG_EQUATIONS,
            GameMode.METHODS_PROBABILITY
          ].includes(mode)) && problem ? (
            <SampleProportionsGame 
              problem={problem}
              onAnswer={handleInputChange}
              isSuccess={isSuccess}
              isError={isError}
              showingAnswer={showingAnswer}
            />
          ) : mode === GameMode.SIMPLIFY_SURDS ? (
            <>
              <div className="flex items-center justify-center text-5xl sm:text-7xl font-black py-4">
                <div 
                  className={`px-2 min-w-[1ch] text-right border-b-8 transition-all ${
                    isSuccess ? 'border-emerald-500 text-emerald-500' :
                    isError ? 'border-rose-500 text-rose-500' :
                    surdFocus === 'outside' ? 'border-indigo-500 text-indigo-500' : 'border-transparent text-slate-900 dark:text-white'
                  } ${showingAnswer ? 'pointer-events-none' : ''}`}
                  onClick={() => setSurdFocus('outside')}
                >
                  {surdOutside || (surdFocus === 'outside' ? <span className="opacity-20">?</span> : '')}
                </div>
                <div className={`text-slate-900 dark:text-white pb-2 mx-1 select-none ${isSuccess ? 'text-emerald-500' : isError ? 'text-rose-500' : ''}`}>
                  √
                </div>
                <div 
                  className={`px-2 min-w-[1ch] text-left border-b-8 transition-all ${
                    isSuccess ? 'border-emerald-500 text-emerald-500' :
                    isError ? 'border-rose-500 text-rose-500' :
                    surdFocus === 'inside' ? 'border-indigo-500 text-indigo-500' : 'border-transparent text-slate-900 dark:text-white'
                  } ${showingAnswer ? 'pointer-events-none' : ''}`}
                  onClick={() => setSurdFocus('inside')}
                >
                  {surdInside || (surdFocus === 'inside' ? <span className="opacity-20">?</span> : '')}
                </div>
              </div>
              <div className={showingAnswer ? "pointer-events-none opacity-50" : ""}>
                <Numpad 
                  onKeyPress={(key) => handleSurdInput(key)} 
                  onClear={() => handleSurdInput('C')}
                  mode={mode}
                />
              </div>
            </>
          ) : mode === GameMode.SIG_FIGS_SCI_NOTATION && problem && JSON.parse(problem.answer).type === 'sci' ? (
            <>
              <div className="flex items-center justify-center text-5xl sm:text-7xl font-black py-4">
                <div 
                  className={`px-2 min-w-[1ch] text-right border-b-8 transition-all ${
                    isSuccess ? 'border-emerald-500 text-emerald-500' :
                    isError ? 'border-rose-500 text-rose-500' :
                    sciFocus === 'a' ? 'border-indigo-500 text-indigo-500' : 'border-transparent text-slate-900 dark:text-white'
                  } ${showingAnswer ? 'pointer-events-none' : ''}`}
                  onClick={() => setSciFocus('a')}
                >
                  {sciA || (sciFocus === 'a' ? <span className="opacity-20">?</span> : '')}
                </div>
                <div className={`text-slate-900 dark:text-white pb-2 mx-1 select-none text-3xl sm:text-5xl ${isSuccess ? 'text-emerald-500' : isError ? 'text-rose-500' : ''}`}>
                  ×10
                </div>
                <div className="flex flex-col justify-start h-full pb-8">
                  <div 
                    className={`px-1 min-w-[1ch] text-left border-b-4 transition-all text-2xl sm:text-4xl ${
                      isSuccess ? 'border-emerald-500 text-emerald-500' :
                      isError ? 'border-rose-500 text-rose-500' :
                      sciFocus === 'n' ? 'border-indigo-500 text-indigo-500' : 'border-transparent text-slate-900 dark:text-white'
                    } ${showingAnswer ? 'pointer-events-none' : ''}`}
                    onClick={() => setSciFocus('n')}
                  >
                    {sciN || (sciFocus === 'n' ? <span className="opacity-20">?</span> : '')}
                  </div>
                </div>
              </div>
              <div className={showingAnswer ? "pointer-events-none opacity-50" : ""}>
                <Numpad 
                  onKeyPress={(key) => handleSciInput(key)} 
                  onClear={() => handleSciInput('C')}
                  mode={mode}
                />
              </div>
            </>
          ) : (
            <>
              <div className="relative w-full max-w-xl mx-auto">
                {unsimplifiedAnswer && (
                  <div className="text-center text-4xl sm:text-5xl font-black py-2 text-emerald-500 mb-4 opacity-80 whitespace-nowrap">
                    {unsimplifiedAnswer}
                  </div>
                )}
                {lastPartialFeedback && (
                  <div className="flex flex-col items-center mb-4">
                    <div className="text-center text-4xl sm:text-5xl font-black py-2 text-emerald-500 opacity-80 whitespace-nowrap">
                      {mode === GameMode.YEAR8_MULT_DIV_ALGEBRA ? 'Remove the 1' : 'Factorise fully'}
                    </div>
                    <div className="text-center text-5xl font-black opacity-80">
                      {lastPartialFeedback.map((fb, i) => (
                        <span key={i} className={fb.color}>
                          {isAlgebraMode ? renderFeedbackToken(fb.text) : fb.text}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {lastIncorrectFeedback && (
                  <div className="text-center text-5xl font-black py-2 mb-4 opacity-80 decoration-rose-500/50 line-through">
                    {lastIncorrectFeedback.map((fb, i) => (
                      <span key={i} className={fb.color}>
                        {isAlgebraMode ? renderFeedbackToken(fb.text) : fb.text}
                      </span>
                    ))}
                  </div>
                )}
                
                {(() => {
                  return mode === GameMode.SEAL8_COMPLETING_SQUARE ? (
                    <div className="relative flex flex-col items-center justify-center space-y-1 mb-6 w-full max-w-[350px] mx-auto">
                      <div 
                         className="relative flex items-center justify-center font-black border-b-[6px] border-indigo-500/30 hover:border-indigo-500 focus-within:border-indigo-500 pb-2 w-full transition-colors cursor-text"
                         onClick={() => numRef.current?.focus()}
                      >
                        <div className="text-5xl md:text-6xl tracking-tight text-slate-800 dark:text-white flex items-center justify-center whitespace-nowrap min-h-[6rem]">
                          {(() => {
                            const renderPart = (text: string) => {
                                const fracMatch = text.match(/([0-9a-zA-Z]+)\/([0-9]+)/);
                                if (fracMatch) {
                                  const before = text.substring(0, fracMatch.index);
                                  const num = fracMatch[1];
                                  const den = fracMatch[2];
                                  const after = text.substring(fracMatch.index! + fracMatch[0].length);
                                  return (
                                     <span className="inline-flex items-center">
                                        <span>{before}</span>
                                        <span className="inline-flex flex-col items-center justify-center mx-1 text-4xl md:text-5xl translate-y-1">
                                          <span className="border-b-[3px] border-slate-800 dark:border-white w-full text-center px-1 pb-1 leading-none">{num}</span>
                                          <span className="pt-1 leading-none">{den}</span>
                                        </span>
                                        <span>{after}</span>
                                     </span>
                                  );
                                }
                                return <span>{text}</span>;
                            };

                            const parts = input.split('^');
                            const base = parts[0];
                            const powerAndRest = parts.length > 1 ? parts[1] : '';
                            const match = powerAndRest.match(/^(\d*)(.*)$/);
                            const power = match ? match[1] : powerAndRest.charAt(0);
                            const rest = match ? match[2] : powerAndRest.substring(1);
                            
                            const isTypingPower = parts.length > 1 && power === '';
                            
                            return (
                              <div className="flex items-center">
                                {renderPart(base)}
                                {parts.length > 1 && (
                                  <span className="text-3xl md:text-4xl -translate-y-6 md:-translate-y-8 font-bold text-indigo-500 ml-0.5 relative min-w-[0.5rem] inline-block">
                                    {power}
                                    {isTypingPower && (
                                       <span className={`absolute top-0 -right-2 w-1 h-8 md:h-10 bg-indigo-400 inline-block ${isSuccess || showingAnswer ? 'opacity-0' : 'animate-pulse opacity-80'}`} />
                                    )}
                                  </span>
                                )}
                                {renderPart(rest)}
                                {!isTypingPower && (
                                  <span className={`w-1 h-12 md:h-14 bg-indigo-400 ml-1 inline-block ${isSuccess || showingAnswer ? 'opacity-0' : 'animate-pulse opacity-80'}`} />
                                )}
                              </div>
                            );
                          })()}
                        </div>
                        <input
                          ref={numRef}
                          type="text"
                          inputMode="text"
                          value={input}
                          onChange={(e) => handleInputChange(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !isSuccess) {
                              if (onSubmitAnswer) onSubmitAnswer(); else triggerError(false, true, 250);
                            }
                          }}
                          className="absolute bottom-0 left-0 w-full h-[5rem] opacity-0 text-transparent cursor-text outline-none caret-transparent"
                          autoComplete="off" 
                          autoCorrect="off" 
                          autoCapitalize="off" 
                          spellCheck="false"
                        />
                      </div>
                    </div>
                  ) : (input.includes('/') && mode !== GameMode.SEAL8_COMPLETING_SQUARE) ? (
                    <div className="flex flex-col items-center justify-center space-y-1 mb-6">
                      <div className="relative w-full">
                        {isAlgebraMode && (
                          <div className="absolute inset-0 pointer-events-none flex items-center justify-center border-b-[6px] border-transparent pt-6 pb-2 z-10 w-full px-4 sm:px-0 mx-auto h-full">
                            <div className={`text-5xl sm:text-7xl font-black whitespace-nowrap overflow-visible h-full flex items-end justify-center ${isSuccess ? 'text-emerald-500' : isError ? 'text-rose-500' : 'text-slate-900 dark:text-white'}`}>
                               {renderAlgebraInputOverlay(input.split('/')[0], fracFocus === 'num')}
                            </div>
                          </div>
                        )}
                        <input
                          ref={numRef}
                          type={isAlgebraMode ? "text" : "tel"}
                          inputMode={isAlgebraMode ? "text" : "numeric"}
                          value={input.split('/')[0]}
                          onFocus={() => setFracFocus('num')}
                          onChange={(e) => {
                            const v = e.target.value;
                            if (v.includes('/')) {
                              setFracFocus('den');
                              denRef.current?.focus();
                            } else {
                              handleInputChange(`${v}/${input.split('/')[1] || ''}`);
                            }
                          }}
                          onKeyDown={(e) => {
                            if (e.key === '/') {
                              e.preventDefault();
                              setFracFocus('den');
                              denRef.current?.focus();
                            } else if (e.key === 'ArrowDown') {
                              e.preventDefault();
                              setFracFocus('den');
                              denRef.current?.focus();
                            } else if (e.key === 'Enter' && (mode === GameMode.EXPANDING_NEGATIVES || mode === GameMode.TWO_STEP_EQUATIONS || mode === GameMode.YEAR8_MULT_DIV_ALGEBRA) && !isSuccess) {
                              triggerError(false, true, 250);
                            }
                          }}
                          disabled={showingAnswer}
                          className={`w-full bg-transparent text-center text-5xl sm:text-7xl font-black pt-6 pb-2 outline-none border-b-[6px] transition-all ${
                            isAlgebraMode ? 'caret-transparent text-transparent' : 'caret-indigo-500'
                          } ${
                            isAlgebraMode
                            ? isSuccess ? 'border-emerald-500' : isError ? 'border-rose-500' : 'border-slate-800 dark:border-white focus:border-indigo-500'
                            : isSuccess 
                              ? 'text-emerald-500 border-emerald-500' 
                              : isError 
                                ? 'text-rose-500 border-rose-500' 
                                : 'text-slate-900 border-slate-900 dark:text-white dark:border-white focus:border-indigo-500 dark:focus:border-indigo-400'
                          }`}
                          autoComplete="off"
                          autoCorrect="off" 
                          autoCapitalize="off" 
                          spellCheck="false"
                        />
                      </div>
                      
                      <div className="relative w-full">
                        {isAlgebraMode && (
                          <div className="absolute inset-0 pointer-events-none flex items-center justify-center pt-6 pb-2 z-10 w-full px-4 sm:px-0 mx-auto h-full">
                            <div className={`text-5xl sm:text-7xl font-black whitespace-nowrap overflow-visible h-full flex items-end justify-center ${isSuccess ? 'text-emerald-500' : isError ? 'text-rose-500' : 'text-slate-900 dark:text-white'}`}>
                               {renderAlgebraInputOverlay(input.split('/')[1] || '', fracFocus === 'den')}
                            </div>
                          </div>
                        )}
                        <input
                          ref={denRef}
                          type={isAlgebraMode ? "text" : "tel"}
                          inputMode={isAlgebraMode ? "text" : "numeric"}
                          value={input.split('/')[1] || ''}
                          onFocus={() => setFracFocus('den')}
                          onChange={(e) => {
                            const v = e.target.value.replace(/\//g, '');
                            handleInputChange(`${input.split('/')[0]}/${v}`);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Backspace' && (input.split('/')[1] || '') === '') {
                              e.preventDefault();
                              handleInputChange(input.split('/')[0]);
                              setFracFocus('num');
                              setTimeout(() => inputRef.current?.focus(), 10);
                            } else if (e.key === 'ArrowUp') {
                              e.preventDefault();
                              setFracFocus('num');
                              numRef.current?.focus();
                            } else if (e.key === 'Enter' && (mode === GameMode.EXPANDING_NEGATIVES || mode === GameMode.TWO_STEP_EQUATIONS || mode === GameMode.YEAR8_MULT_DIV_ALGEBRA) && !isSuccess) {
                              triggerError(false, true, 250);
                            }
                          }}
                          disabled={showingAnswer}
                          className={`w-full bg-transparent text-center text-5xl sm:text-7xl font-black pt-6 pb-2 outline-none border-b-[6px] border-transparent transition-all ${
                            isAlgebraMode ? 'caret-transparent text-transparent' : 'caret-indigo-500'
                          } ${
                            isAlgebraMode 
                              ? ''
                              : isSuccess 
                                ? 'text-emerald-500' 
                                : isError 
                                  ? 'text-rose-500' 
                                  : 'text-slate-900 dark:text-white focus:text-indigo-600 dark:focus:text-indigo-400'
                          }`}
                          autoComplete="off"
                          autoCorrect="off" 
                          autoCapitalize="off" 
                          spellCheck="false"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="relative w-full">
                      {granularFeedback && (
                        <div className="absolute inset-0 pointer-events-none flex items-center justify-center border-b-8 border-transparent pt-10 pb-4 z-10 w-full px-4 sm:px-0 mx-auto">
                          <div className="text-7xl font-black whitespace-nowrap overflow-visible flex items-end">
                             {granularFeedback.map((fb, i) => (
                                <span key={i} className={fb.color}>
                                  {isAlgebraMode ? renderFeedbackToken(fb.text) : fb.text}
                                </span>
                             ))}
                          </div>
                        </div>
                      )}
                      
                      {(!granularFeedback && isAlgebraMode) && (
                        <div className="absolute inset-0 pointer-events-none flex items-center justify-center border-b-8 border-transparent pt-10 pb-4 z-10 w-full px-4 sm:px-0 mx-auto h-full">
                          <div className={`text-7xl font-black whitespace-nowrap overflow-visible h-full flex items-end justify-center ${isSuccess ? 'text-emerald-500' : isError ? 'text-rose-500' : 'text-slate-900 dark:text-white'}`}>
                             {renderAlgebraInputOverlay(input, true)}
                          </div>
                        </div>
                      )}

                      <input
                        ref={inputRef}
                        type={isAlgebraMode ? "text" : (mode === GameMode.SIG_FIGS_SCI_NOTATION ? "text" : "tel")}
                        inputMode={isAlgebraMode ? "text" : (mode === GameMode.SIG_FIGS_SCI_NOTATION ? "decimal" : "numeric")}
                        autoFocus
                        disabled={showingAnswer}
                        value={input}
                        onChange={(e) => {
                          if (mode === GameMode.SIG_FIGS_SCI_NOTATION) {
                            const val = e.target.value;
                            // If the user pasted or typed multiple characters at once
                            if (Math.abs(val.length - input.length) > 1) {
                              setInput(val.replace(/[^0-9.-]/g, ''));
                              
                              // Check if it matches
                              if (!problem) return;
                              const ans = JSON.parse(problem.answer as string);
                              if (ans.type !== 'sci') {
                                const cleanVal = val.replace(/[^0-9.-]/g, '');
                                if (cleanVal === ans.value) {
                                  setIsSuccess(true);
                                  setTimeout(() => {
                                    handleCorrect();
                                    setIsSuccess(false);
                                  }, ans.type === 'count_sf' ? 500 : 250);
                                } else if (cleanVal.length >= ans.value.length && cleanVal !== ans.value) {
                                  triggerError();
                                }
                              }
                            } else if (val.length < input.length) {
                              handleSciInput('Backspace');
                            } else {
                              handleSciInput(val.slice(-1));
                            }
                          } else {
                            const v = e.target.value;
                            handleInputChange(v);
                            if (v.includes('/') && !input.includes('/') && mode !== GameMode.SEAL8_COMPLETING_SQUARE) {
                              setFracFocus('den');
                              setTimeout(() => denRef.current?.focus(), 10);
                            }
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && (mode === GameMode.EXPANDING_NEGATIVES || mode === GameMode.TWO_STEP_EQUATIONS || mode === GameMode.YEAR8_ADD_SUB_ALGEBRA || mode === GameMode.YEAR8_MULT_DIV_ALGEBRA || mode === GameMode.YEAR8_EXPANDING || mode === GameMode.YEAR8_FACTORISING || mode === GameMode.SEAL8_FACTORISE_DOTS || mode === GameMode.SEAL8_FACTORISE_MONIC || mode === GameMode.SEAL8_COMPLETING_SQUARE) && !isSuccess) {
                            if (onSubmitAnswer) onSubmitAnswer();
                            else triggerError(false, true, 250);
                          }
                        }}
                        className={`w-full bg-transparent text-center text-7xl font-black pt-10 pb-4 outline-none border-b-8 transition-all ${
                          (granularFeedback || isAlgebraMode) ? 'caret-transparent text-transparent' : 'caret-indigo-500'
                        } ${
                          (granularFeedback || isAlgebraMode)
                            ? isSuccess ? 'border-emerald-500' : 'border-rose-500'
                            : isSuccess 
                              ? 'text-emerald-500 border-emerald-500' 
                              : isError 
                                ? 'text-rose-500 border-rose-500' 
                                : 'text-slate-900 dark:text-white border-slate-200 dark:border-slate-800 focus:border-indigo-500 dark:focus:border-indigo-400'
                        } ${(granularFeedback || isAlgebraMode) ? (!isSuccess && !isError ? 'border-slate-200 dark:border-slate-800 focus:border-indigo-500 dark:focus:border-indigo-400' : '') : ''}`}
                        placeholder=""
                        autoComplete="off"
                        autoCorrect="off" 
                        autoCapitalize="off" 
                        spellCheck="false"
                      />
                    </div>
                  );
                })()}
              </div>

              {(() => {
                let symbols: string[] = [];
                if (mode === GameMode.EXPANDING_NEGATIVES || mode === GameMode.YEAR8_ADD_SUB_ALGEBRA || mode === GameMode.YEAR8_EXPANDING) {
                  symbols = ['+', '-', '^'];
                } else if (mode === GameMode.YEAR8_FACTORISING || mode === GameMode.SEAL8_FACTORISE_DOTS || mode === GameMode.SEAL8_FACTORISE_MONIC) {
                  symbols = ['+', '-', '(', ')', '^'];
                } else if (mode === GameMode.TWO_STEP_EQUATIONS) {
                  symbols = ['/', '-'];
                } else if (mode === GameMode.YEAR8_MULT_DIV_ALGEBRA) {
                  symbols = ['/'];
                } else if (mode === GameMode.SEAL8_COMPLETING_SQUARE) {
                  symbols = ['/', '^', '(', ')'];
                }

                if (symbols.length === 0) return null;

                const handleSymbolClick = (sym: string) => {
                  if (input.includes('/') && mode !== GameMode.SEAL8_COMPLETING_SQUARE) {
                    const parts = input.split('/');
                    if (fracFocus === 'num') {
                      handleInputChange(`${parts[0] + sym}/${parts[1] || ''}`);
                      numRef.current?.focus();
                    } else {
                      handleInputChange(`${parts[0]}/${(parts[1] || '') + sym}`);
                      denRef.current?.focus();
                    }
                  } else {
                    handleInputChange(input + sym);
                    if (sym === '/' && mode !== GameMode.SEAL8_COMPLETING_SQUARE) {
                      setFracFocus('den');
                      setTimeout(() => denRef.current?.focus(), 10);
                    } else {
                      if (mode === GameMode.SEAL8_COMPLETING_SQUARE) {
                        numRef.current?.focus();
                      } else {
                        inputRef.current?.focus();
                      }
                    }
                  }
                };

                return (
                  <div className={`hidden md:flex flex-col items-center mt-8 space-y-3 ${showingAnswer ? "pointer-events-none opacity-50" : ""}`}>
                    <div className="flex gap-4">
                      {symbols.map(sym => (
                        <button 
                          key={sym}
                          onClick={() => handleSymbolClick(sym)} 
                          className="w-16 h-16 bg-indigo-100 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400 rounded-xl text-3xl font-bold hover:bg-indigo-200 dark:hover:bg-indigo-800/50 transition-colors active:scale-95 flex items-center justify-center shadow-sm"
                        >
                          {sym}
                        </button>
                      ))}
                    </div>
                    <p className="text-sm text-slate-500 dark:text-slate-400 font-medium tracking-wide">Note: You can also use your keyboard for these symbols.</p>
                  </div>
                );
              })()}

              <div className={showingAnswer ? "pointer-events-none opacity-50" : ""}>
                <Numpad 
                  onKeyPress={(key) => {
                    if (mode === GameMode.SIG_FIGS_SCI_NOTATION) {
                      handleSciInput(key);
                    } else {
                      if (input.includes('/') && mode !== GameMode.SEAL8_COMPLETING_SQUARE) {
                        const parts = input.split('/');
                        if (fracFocus === 'num') {
                          handleInputChange(`${parts[0] + key}/${parts[1] || ''}`);
                        } else {
                          handleInputChange(`${parts[0]}/${(parts[1] || '') + key}`);
                        }
                      } else {
                        handleInputChange(input + key);
                        if (key === '/' && mode !== GameMode.SEAL8_COMPLETING_SQUARE) {
                          setFracFocus('den');
                          setTimeout(() => denRef.current?.focus(), 10);
                        }
                        if (mode === GameMode.SEAL8_COMPLETING_SQUARE) {
                          numRef.current?.focus();
                        } else {
                          inputRef.current?.focus();
                        }
                      }
                    }
                  }} 
                  onClear={() => {
                    if (mode === GameMode.SIG_FIGS_SCI_NOTATION) {
                      handleSciInput('C');
                    } else {
                      if (mode === GameMode.SEAL8_COMPLETING_SQUARE) {
                        setInput('(');
                        setTimeout(() => numRef.current?.focus(), 10);
                      } else if (mode === GameMode.SEAL8_FACTORISE_DOTS || mode === GameMode.SEAL8_FACTORISE_MONIC) {
                        setInput('(');
                        setTimeout(() => inputRef.current?.focus(), 10);
                      } else {
                        setInput('');
                        setTimeout(() => inputRef.current?.focus(), 10);
                      }
                    }
                  }}
                  mode={mode}
                />
              </div>
            </>
          )}

          {mode !== GameMode.NONE && (
            <div className="mt-8 flex justify-center">
              {!showingAnswer ? (
                <button
                  onClick={onShowAnswerClick}
                  className="px-6 py-3 bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-bold rounded-xl hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors active:scale-95"
                >
                  Show Answer
                </button>
              ) : canGoNext ? (
                <button
                  onClick={handleSkip}
                  className="px-8 py-3 bg-indigo-500 text-white font-bold rounded-xl hover:bg-indigo-600 transition-colors active:scale-95 shadow-md"
                >
                  Next
                </button>
              ) : (
                <button
                  disabled
                  className="px-6 py-3 bg-slate-100 dark:bg-slate-800/50 text-slate-400 dark:text-slate-600 font-bold rounded-xl cursor-not-allowed"
                >
                  Show Answer
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Footer Info */}
      <div className="mt-8 text-center text-slate-400 text-[10px] font-black uppercase tracking-[0.3em] py-4">
        Accuracy: {accuracy}% • High Streak: {stats.highScore}
      </div>
    </div>
  );
};

export default ActiveGame;
