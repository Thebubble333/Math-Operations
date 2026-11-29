import React from 'react';
import { useNavigate } from 'react-router-dom';
import { GameMode } from '../types';
import { methods12IconSvg } from './methods12Icons';

interface Methods12MenuProps {
  startNewGame: (mode: GameMode) => void;
}

const Methods12Menu: React.FC<Methods12MenuProps> = ({ startNewGame }) => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-slate-50 dark:bg-slate-900 transition-colors">
      <div className="mb-12 text-center">
        <h1 className="text-6xl font-black tracking-tighter mb-2 text-indigo-600 dark:text-indigo-400 italic">
          12 METHODS
        </h1>
        <p className="text-slate-500 dark:text-slate-400 font-medium tracking-wide">Year 12 Mathematical Methods</p>
      </div>

      <div className="w-full max-w-4xl space-y-8">
        <div>
          <h2 className="text-xl font-bold whitespace-nowrap text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-4 px-2">Core Topics</h2>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            {[
              { id: GameMode.METHODS_GRAPHS, art: 'graphs', label: 'Graphs', icon: '📈', color: 'bg-pink-500' },
              { id: GameMode.TRIG_EXACT_VALUES, art: 'trigExact', label: 'Trig Exact', icon: '📐', color: 'bg-purple-500' },
              { id: GameMode.METHODS_TRIG_EQUATIONS, art: 'trigEqns', label: 'Trig Eqns', icon: 'sin=k', color: 'bg-indigo-500' },
              { id: GameMode.YEAR12_MAXIMAL_DOMAIN, art: 'domain', label: 'Domain', icon: 'D', color: 'bg-amber-500' },
              { id: GameMode.YEAR12_RANGE, art: 'range', label: 'Range', icon: 'R', color: 'bg-orange-500' },
            ].map(btn => (
              <button
                key={btn.id}
                onClick={() => startNewGame(btn.id)}
                className="group relative min-h-40 py-5 px-2 flex flex-col items-center justify-center bg-white dark:bg-slate-800 border-b-4 border-slate-200 dark:border-slate-700 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 hover:border-indigo-300 dark:hover:border-indigo-800 rounded-3xl shadow-lg transition-all duration-150 hover:translate-y-1 hover:border-b-0 active:scale-95 z-0 hover:z-10"
              >
                <div
                  className="w-[88px] h-[88px] mb-3 transform group-hover:scale-90 transition-all duration-200 [--mi-tile:#f3f4f6] dark:[--mi-tile:#0f172a] dark:[--mi-shape:#60a5fa] dark:[--mi-accent:#a78bfa]"
                  dangerouslySetInnerHTML={{ __html: methods12IconSvg(btn.art) }}
                />
                <span className="text-sm font-black text-slate-700 dark:text-slate-200 uppercase tracking-tight text-center">{btn.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <h2 className="text-xl font-bold whitespace-nowrap text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-4 px-2">Calculus</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {[
              { id: GameMode.METHODS_DERIVATIVES, art: 'derivatives', label: 'Derivatives', icon: '𝑑/𝑑𝑥', color: 'bg-emerald-500' },
              { id: GameMode.METHODS_ANTIDERIVATIVES, art: 'antidiff', label: 'Antidiff', icon: '∫', color: 'bg-teal-500' },
              { id: GameMode.METHODS_MIXED_CALCULUS, art: 'mixedCalc', label: 'Mixed', icon: 'Δ', color: 'bg-cyan-600' },
            ].map(btn => (
              <button
                key={btn.id}
                onClick={() => startNewGame(btn.id)}
                className="group relative min-h-40 py-5 px-2 flex flex-col items-center justify-center bg-white dark:bg-slate-800 border-b-4 border-slate-200 dark:border-slate-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 hover:border-emerald-300 dark:hover:border-emerald-800 rounded-3xl shadow-lg transition-all duration-150 hover:translate-y-1 hover:border-b-0 active:scale-95 z-0 hover:z-10"
              >
                <div
                  className="w-[88px] h-[88px] mb-3 transform group-hover:scale-90 transition-all duration-200 [--mi-tile:#f3f4f6] dark:[--mi-tile:#0f172a] dark:[--mi-shape:#60a5fa] dark:[--mi-accent:#a78bfa]"
                  dangerouslySetInnerHTML={{ __html: methods12IconSvg(btn.art) }}
                />
                <span className="text-sm font-black text-slate-700 dark:text-slate-200 uppercase tracking-tight text-center">{btn.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <h2 className="text-xl font-bold whitespace-nowrap text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-4 px-2">Probability & Statistics</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { id: GameMode.METHODS_NORMAL_SYMMETRY, art: 'normal', label: 'Normal Sym', icon: 'N(μ,σ²)', color: 'bg-sky-600' },
              { id: GameMode.METHODS_PROBABILITY, art: 'binomial', label: 'Binomial Prob', icon: 'Bi(n,p)', color: 'bg-rose-500' },
              { id: GameMode.METHODS_SAMPLE_PROPORTIONS, art: 'sampleProp', label: 'Sample Prop', icon: 'p̂', color: 'bg-violet-600' },
              { id: GameMode.METHODS_MARGIN_STEPS, art: 'margin', label: 'Simplify Margin', icon: '𝑧√', color: 'bg-fuchsia-600' },
            ].map(btn => (
              <button
                key={btn.id}
                onClick={() => startNewGame(btn.id)}
                className="group relative min-h-40 py-5 px-2 flex flex-col items-center justify-center bg-white dark:bg-slate-800 border-b-4 border-slate-200 dark:border-slate-700 hover:bg-violet-50 dark:hover:bg-violet-950/30 hover:border-violet-300 dark:hover:border-violet-800 rounded-3xl shadow-lg transition-all duration-150 hover:translate-y-1 hover:border-b-0 active:scale-95 z-0 hover:z-10"
              >
                <div
                  className="w-[88px] h-[88px] mb-3 transform group-hover:scale-90 transition-all duration-200 [--mi-tile:#f3f4f6] dark:[--mi-tile:#0f172a] dark:[--mi-shape:#60a5fa] dark:[--mi-accent:#a78bfa]"
                  dangerouslySetInnerHTML={{ __html: methods12IconSvg(btn.art) }}
                />
                <span className="text-sm font-black text-slate-700 dark:text-slate-200 uppercase tracking-tight text-center">{btn.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-16 text-center text-slate-400 dark:text-slate-600 w-full max-w-lg">
        <button 
          onClick={() => navigate('/')}
          className="p-4 bg-white dark:bg-slate-800 rounded-2xl shadow-md hover:shadow-lg transition-all active:scale-90 font-bold uppercase tracking-widest"
        >
          Back to Main Menu
        </button>
      </div>
    </div>
  );
};

export default Methods12Menu;
