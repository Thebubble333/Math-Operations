import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { SEAL9_ALTS, MenuButton } from './seal9Alts';
import { seal9IconSvg } from './seal9Icons';

/* 9 SEAL section menu, grouped by ALT. The ALTs and their skills live in seal9Alts.ts. */
const Seal9Menu: React.FC = () => {
  const navigate = useNavigate();
  const newest = SEAL9_ALTS[SEAL9_ALTS.length - 1].id;
  const [open, setOpen] = useState<Record<string, boolean>>({ [newest]: true });
  const many = SEAL9_ALTS.length > 1;

  // One colour per section, so the sections stay clear when the tiles share one grid on wide screens.
  const SECTION_STYLES = [
    { bar: 'border-amber-400 dark:border-amber-500', text: 'text-amber-600 dark:text-amber-400', dot: 'bg-amber-400' },
    { bar: 'border-sky-400 dark:border-sky-500', text: 'text-sky-600 dark:text-sky-400', dot: 'bg-sky-400' },
    { bar: 'border-violet-400 dark:border-violet-500', text: 'text-violet-600 dark:text-violet-400', dot: 'bg-violet-400' },
    { bar: 'border-rose-400 dark:border-rose-500', text: 'text-rose-600 dark:text-rose-400', dot: 'bg-rose-400' },
    { bar: 'border-emerald-400 dark:border-emerald-500', text: 'text-emerald-600 dark:text-emerald-400', dot: 'bg-emerald-400' },
    { bar: 'border-cyan-400 dark:border-cyan-500', text: 'text-cyan-600 dark:text-cyan-400', dot: 'bg-cyan-400' },
  ];
  const style = (i: number) => SECTION_STYLES[i % SECTION_STYLES.length];

  const tile = (btn: MenuButton, secTitle: string | null, st: typeof SECTION_STYLES[number] | null) => (
    <button
      key={btn.label}
      onClick={() => navigate(btn.route)}
      className={`group relative min-h-40 py-5 px-2 flex flex-col items-center justify-center bg-white dark:bg-slate-800 border-b-4 ${st ? st.bar : 'border-slate-200 dark:border-slate-700 hover:border-violet-300 dark:hover:border-violet-800'} hover:bg-violet-50 dark:hover:bg-violet-950/30 rounded-3xl shadow-lg transition-all duration-150 hover:translate-y-1 hover:border-b-0 active:scale-95 z-0 hover:z-10`}
    >
      {btn.art && seal9IconSvg(btn.art) ? (
        <div
          className="w-[88px] h-[88px] mb-3 transform group-hover:scale-90 transition-all duration-200 [--mi-tile:#f3f4f6] dark:[--mi-tile:#0f172a] dark:[--mi-shape:#60a5fa] dark:[--mi-accent:#a78bfa]"
          dangerouslySetInnerHTML={{ __html: seal9IconSvg(btn.art) }}
        />
      ) : (
        <div className={`w-auto min-w-[3rem] px-3 h-12 rounded-2xl ${btn.color} text-white flex items-center justify-center mb-3 shadow-md transform group-hover:scale-90 transition-all duration-200`}>
          <span className="text-xl font-bold font-serif italic">{btn.icon}</span>
        </div>
      )}
      {secTitle && st && <span className={`text-[11px] font-black uppercase tracking-widest mb-0.5 ${st.text}`}>{secTitle}</span>}
      <span className="text-sm font-black text-slate-700 dark:text-slate-200 uppercase tracking-tight text-center px-1">{btn.label}</span>
    </button>
  );

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 lg:py-8 bg-slate-50 dark:bg-slate-900 transition-colors">
      <div className="mb-12 lg:mb-8 text-center">
        <h1 className="text-6xl font-black tracking-tighter mb-2 text-violet-600 dark:text-violet-400 italic">
          9 SEAL
        </h1>
        <p className="text-slate-500 dark:text-slate-400 font-medium tracking-wide">Advanced Year 9 Mathematics</p>
      </div>

      <div className="w-full max-w-4xl lg:max-w-6xl space-y-12">
        {[...SEAL9_ALTS].reverse().map(alt => {
          const shown = !many || open[alt.id];
          return (
            <section key={alt.id}>
              <button
                onClick={() => many && setOpen(o => ({ ...o, [alt.id]: !o[alt.id] }))}
                aria-expanded={shown}
                className={`w-full flex items-baseline gap-3 px-2 pb-3 mb-6 border-b-2 border-violet-200 dark:border-violet-900 text-left ${many ? 'cursor-pointer' : 'cursor-default'}`}>
                <span className="text-3xl font-black italic tracking-tight text-violet-600 dark:text-violet-400">{alt.title}</span>
                <span className="text-lg font-bold text-slate-500 dark:text-slate-400">{alt.subtitle}</span>
                {many && <span className="ml-auto text-violet-400 text-xl">{shown ? '▾' : '▸'}</span>}
              </button>

              {shown && (
                <>
                  {/* Phones and tablets: one block per section, with its heading. */}
                  <div className="space-y-8 lg:hidden">
                    {alt.sections.map(sec => (
                      <div key={sec.title}>
                        <h2 className="text-xl font-black text-violet-600 dark:text-violet-400 uppercase tracking-widest mb-4 px-2">{sec.title}</h2>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                          {sec.buttons.map(btn => tile(btn, null, null))}
                        </div>
                      </div>
                    ))}
                  </div>
                  {/* Wide screens: every skill in one grid, four across; the section shows as a colour and a small label. */}
                  <div className="hidden lg:grid grid-cols-4 gap-4">
                    {alt.sections.flatMap((sec, i) => sec.buttons.map(btn => tile(btn, sec.title, style(i))))}
                  </div>
                </>
              )}
            </section>
          );
        })}
      </div>

      <div className="mt-16 lg:mt-8 text-center text-slate-400 dark:text-slate-600 w-full max-w-lg">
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

export default Seal9Menu;
