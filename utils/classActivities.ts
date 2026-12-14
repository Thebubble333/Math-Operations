/**
 * Activities a teacher can lock a class code to. Each one is a page that sends
 * its finished rounds to the teacher (see components/ClassLink.tsx ClassReport).
 *
 * The id is the same "page" text the round is recorded under, so the Google
 * script can refuse rounds from any other page. The list is published with the
 * site as class-activities.json (scripts/build-activities.ts), where the Sheet's
 * "Start a class code…" dialog and teacher/Start-ClassCode.ps1 read it.
 *
 * Pages that do not send rounds yet are left out on purpose.
 */
import { GameMode } from '../types';
import { GAME_MODES, GameCategory } from '../config/gameModes';
import { getModeName } from './modeNames';
import { SEAL9_TOPICS } from '../components/seal9Topics';
import { CONGRUENCE_MODES } from '../components/congruenceLevels';

export interface ClassActivity {
  id: string;       // e.g. "mode/multiplication", "9seal/skill/polygons"
  title: string;
  group: string;    // the menu it sits in
  levels: number;   // 0 = no levels
}

/** The activity a class code is locked to, as the Google script sends it back. */
export interface AssignedActivity {
  page: string;
  title: string;
  level?: number;
  roundType: 'FIXED_PROBLEMS' | 'TIME_ATTACK';
}

const drills = (group: string, modes: GameMode[]): ClassActivity[] =>
  modes.map(m => ({ id: `mode/${m}`, title: getModeName(m), group, levels: 0 }));

export const CLASS_ACTIVITIES: ClassActivity[] = [
  ...drills('Essential Skills', GAME_MODES.filter(g => g.category === GameCategory.ESSENTIAL).map(g => g.id)),
  ...drills('Year 8', [GameMode.YEAR8_ADD_SUB_ALGEBRA, GameMode.YEAR8_MULT_DIV_ALGEBRA, GameMode.YEAR8_EXPANDING, GameMode.YEAR8_FACTORISING]),
  ...drills('8 SEAL', [
    GameMode.INDEX_LAWS, GameMode.SIMPLIFY_SURDS, GameMode.SEAL8_FACTORISE_DOTS, GameMode.SEAL8_FACTORISE_MONIC,
    GameMode.SEAL8_COMPLETING_SQUARE, GameMode.EXPANDING_NEGATIVES, GameMode.TWO_STEP_EQUATIONS, GameMode.SIG_FIGS_SCI_NOTATION,
  ]),
  { id: '8seal/alt5-practice', title: 'ALT 5 Practice', group: '8 SEAL', levels: 0 },
  { id: 'pronumerals-both-sides', title: 'Pronumerals on Both Sides', group: 'Year 9', levels: 0 },
  ...Object.entries(SEAL9_TOPICS).map(([k, t]) => ({ id: `9seal/skill/${k}`, title: t.title, group: '9 SEAL', levels: 3 })),
  ...Object.entries(CONGRUENCE_MODES).map(([k, m]) => ({ id: `9seal/congruence/${k}`, title: m.title, group: '9 SEAL', levels: 3 })),
  ...drills('11 Specialist', [GameMode.INVERSE_TRIG_EXACT_VALUES]),
  { id: '11spec/partial-fractions', title: 'Partial Fractions', group: '11 Specialist', levels: 0 },
  ...drills('12 Methods', [
    GameMode.METHODS_GRAPHS, GameMode.TRIG_EXACT_VALUES, GameMode.METHODS_TRIG_EQUATIONS, GameMode.YEAR12_MAXIMAL_DOMAIN,
    GameMode.YEAR12_RANGE, GameMode.METHODS_DERIVATIVES, GameMode.METHODS_ANTIDERIVATIVES, GameMode.METHODS_MIXED_CALCULUS,
    GameMode.METHODS_NORMAL_SYMMETRY, GameMode.METHODS_PROBABILITY, GameMode.METHODS_SAMPLE_PROPORTIONS, GameMode.METHODS_MARGIN_STEPS,
  ]),
];

/** The drill a "mode/..." activity starts, or null for a page with its own address. */
export const activityMode = (page: string): GameMode | null => {
  if (!page.startsWith('mode/')) return null;
  const m = page.slice(5) as GameMode;
  return (Object.values(GameMode) as string[]).includes(m) ? m : null;
};

/** Where the page keeps the level a student is up to (the 9 SEAL pages), so a class can start at a set level. */
export const activityLevelKey = (page: string): string | null => {
  const s = page.match(/^9seal\/skill\/([\w-]+)$/);
  if (s) return `tp-level-${s[1]}`;
  const c = page.match(/^9seal\/congruence\/([\w-]+)$/);
  if (c) return `cb-level-${c[1]}`;
  return null;
};

/** True when this address belongs to the activity (its page, any of its levels, or its levels guide). */
export const pathInActivity = (page: string, path: string): boolean => {
  if (activityMode(page)) return false; // drills have no address of their own
  const p = path.replace(/\/+$/, '');
  return p === `/${page}` || p.startsWith(`/${page}/`);
};
