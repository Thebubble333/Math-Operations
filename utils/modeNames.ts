import { GameMode } from '../types';

/** Full names of the single-answer drills, as shown on the summary screen and sent to the teacher. */
export const getModeName = (m: GameMode): string => {
  switch (m) {
    case GameMode.ADDITION: return 'Addition';
    case GameMode.SUBTRACTION: return 'Subtraction';
    case GameMode.MULTIPLICATION: return 'Multiplication';
    case GameMode.DIVISION: return 'Division';
    case GameMode.MIXED: return 'Mixed Operations';
    case GameMode.ADD_SUB_NEGATIVES: return '+/- Negatives';
    case GameMode.MULT_DIV_NEGATIVES: return '×/÷ Negatives';
    case GameMode.METHODS_GRAPHS: return 'Methods Graphs';
    case GameMode.TRIG_EXACT_VALUES: return 'Trig Exact Values';
    case GameMode.INDEX_LAWS: return 'Index Laws';
    case GameMode.SIMPLIFY_SURDS: return 'Simplify Surds';
    case GameMode.SIG_FIGS_SCI_NOTATION: return 'Sig Figs & Sci Notation';
    case GameMode.INVERSE_TRIG_EXACT_VALUES: return 'Inverse Trig Exact Values';
    case GameMode.EXPANDING_NEGATIVES: return 'Expanding Negatives';
    case GameMode.TWO_STEP_EQUATIONS: return 'Two-Step Equations';
    case GameMode.YEAR8_ADD_SUB_ALGEBRA: return 'Add/Sub Algebra';
    case GameMode.YEAR8_MULT_DIV_ALGEBRA: return 'Mult/Div Algebra';
    case GameMode.YEAR8_EXPANDING: return 'Expanding';
    case GameMode.YEAR8_FACTORISING: return 'Factorising';
    case GameMode.SEAL8_FACTORISE_DOTS: return 'Difference of Squares';
    case GameMode.SEAL8_FACTORISE_MONIC: return 'Monic Quadratics';
    case GameMode.SEAL8_COMPLETING_SQUARE: return 'Completing the Square';
    case GameMode.METHODS_DERIVATIVES: return 'Derivatives';
    case GameMode.METHODS_ANTIDERIVATIVES: return 'Antidiff';
    case GameMode.METHODS_MIXED_CALCULUS: return 'Mixed Calculus';
    case GameMode.YEAR12_MAXIMAL_DOMAIN: return 'Maximal Domain';
    case GameMode.YEAR12_RANGE: return 'Function Range';
    case GameMode.METHODS_SAMPLE_PROPORTIONS: return 'Sample Proportions';
    case GameMode.METHODS_MARGIN_STEPS: return 'Simplify Margin';
    case GameMode.METHODS_NORMAL_SYMMETRY: return 'Normal Symmetry';
    case GameMode.METHODS_TRIG_EQUATIONS: return 'Trig Equations';
    case GameMode.METHODS_PROBABILITY: return 'Binomial Probability';
    case GameMode.CUSTOM: return 'Custom Game';
    default: return 'Unknown Mode';
  }
};
