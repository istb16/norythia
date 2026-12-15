/**
 * The pre-registered method of the English vocabulary task (#13), built on the
 * WORDS test (Chen, Hulme, Blott & Rodd 2024). Fixed before any item
 * parameter, reliability, fit statistic or table was computed by NORYTHIA, and
 * not changed afterwards. What had been seen from the data when this file was
 * written is listed in docs/reference/research-notes.md,
 * 「語彙の課題のパラメータ推定（#13）」の「値を求める前に見えていたこと」. The
 * wording and reasons are in the same section, 「方法」と「事前に決めた条件」.
 * `prereg.test.ts` pins the hash of this file.
 */

export {
  ACCEPTANCE,
  ACCEPTANCE_DECIMALS,
  conditionMet,
  MAX_FAILED_REFIT_SHARE,
} from "../../src/core/vocabulary/acceptance.ts";

/** Version written to `parameterSource.method` of the item file. */
export const METHOD_VERSION = "vocabulary-3pl-fixed-c-1";

/**
 * The source: the OSF project of the article (CC BY 4.0) and the two trial
 * files it holds. The files are kept locally only; `extract.ts` checks these
 * pins before it reads anything.
 */
export const SOURCE = Object.freeze({
  ARTICLE_DOI: "10.5334/joc.391",
  PROJECT: "https://osf.io/mgsdq/",
  LICENSE: "CC BY 4.0",
  RETRIEVED: "2026-12-15",
  FILES: Object.freeze({
    exp1: Object.freeze({
      NAME: "Exp1_Data_IncludedParticipants.csv",
      OSF_FILE: "f2rs9",
      BYTES: 3826449,
      SHA256: "3800c538d5de3d2bf790f7b877bbce309a37d683ffe3f07adcb4440ead41449f",
    }),
    exp2: Object.freeze({
      NAME: "Exp2_Data_IncludedParticipants.csv",
      OSF_FILE: "wfvrz",
      BYTES: 1471461,
      SHA256: "57812ff1ff17bc736723db1185765bf5a2dc82382297c79004de944f8e0aed5d",
    }),
  }),
});

/**
 * The committed files (ds-012) and the counts of the input check H1. Sample 1
 * is experiment 1 (the item-selection sample), sample 2 experiment 2.
 */
export const DATASET = Object.freeze({
  ID: "ds-012",
  RESPONSES: "words-responses.csv",
  ITEMS: "words-items.csv",
  SAMPLE_TOTALS: "sample-totals.json",
  GATE_RECORD: "gate-record.json",
  PERSONS: Object.freeze({ "1": 109, "2": 121 }),
});

/**
 * The 30 scored items in the fixed order of experiment 2, and the five
 * attention-check items of experiment 2 (not scored). `EXP1_MISSING` are the
 * items whose answer options differ between the experiments; their
 * experiment 1 responses are written as missing.
 */
export const ITEMS = Object.freeze({
  TARGETS: Object.freeze([
    "Cognizant", "Pressurise", "Endeavour", "Superfluous", "Hubris", "Promulgate",
    "Collect", "Nebulous", "Proscribe", "Paucity", "Ubiquitous", "Obdurate",
    "Despondent", "Undulate", "Tangential", "Rescind", "Abate", "Tippet",
    "Repudiate", "Sinter", "Proclivity", "Vilify", "Munificent", "Interdiction",
    "Zealot", "Modicum", "Mercurial", "Penurious", "Sanguine", "Abnegation",
  ]),
  ATTENTION: Object.freeze(["Big", "Small", "Sad", "Woman", "Begin"]),
  EXP1_MISSING: Object.freeze(["Interdiction"]),
  OPTIONS: 4,
});

/**
 * The trial score: 1 for the correct option, 0 for another option or a
 * timeout (the article's scoring). Trials faster than the article's 500 ms cut
 * are scored as recorded (the article dropped 3 of 3630 such observations
 * from its experiment 2 accuracy analysis only).
 */
export const SCORE = Object.freeze({
  CORRECT: 1,
  WRONG: 0,
  TIMEOUT: 0,
  FAST_TRIALS: "scored",
});

/**
 * The merge gates of the extract that compare with the article (G2, G4):
 * trials and timeouts of each experiment's unambiguous trials, and the
 * experiment 2 KR-20 of the 30 items rounded to `KR20_DECIMALS`.
 */
export const GATES = Object.freeze({
  EXP1_TRIALS: 5559,
  EXP1_TIMEOUTS: 53,
  EXP2_TRIALS: 4235,
  EXP2_TIMEOUTS: 36,
  EXP2_KR20: 0.82,
  KR20_DECIMALS: 2,
});

/**
 * The model: 3PL with c fixed at `GUESSING` (a 2PL above the guessing floor,
 * as in the article), θ ~ N(0, 1) in sample 2 and N(μ₁, σ₁²) in sample 1 with
 * μ₁ and σ₁ estimated. Marginal MAP by Bock–Aitkin EM over (ln a, b).
 */
export const MODEL = Object.freeze({
  GUESSING: 0.25,
  REFERENCE_SAMPLE: "2",
  FREE_SAMPLE: "1",
  GRID_MIN: -6,
  GRID_MAX: 6,
  GRID_POINTS: 121,
  LN_A_PRIOR_MEAN: 0,
  LN_A_PRIOR_SD: 1,
  B_PRIOR_MEAN: 0,
  B_PRIOR_SD: 3,
  START_A: 1,
  START_B: 0,
  START_MEAN: 0,
  START_SD: 1,
  EM_TOL: 1e-8,
  EM_MAX_ITER: 5000,
  GRADIENT_TOL: 1e-4,
  HESSIAN_STEP: 1e-3,
  RESTARTS: 20,
  RESTART_LN_A_MIN: -0.5,
  RESTART_LN_A_MAX: 0.5,
  RESTART_B_MIN: -2,
  RESTART_B_MAX: 2,
  RESTART_TOL: 1e-6,
});

/** Every random number comes from `rngFor(SEEDS.SEED, salt)` (src/core/irt/rng.ts), with this task's own salts. */
export const SEEDS = Object.freeze({
  SEED: 151215,
  RESTART: "vocab:restart:",
  GOF: "vocab:gof:",
  NORM: "vocab:norm:",
  CALIBRATION: "vocab:cal:",
  POWER: "vocab:power:",
});

/** Bootstrap sizes of the fit conditions (A1, A2) and the norm group. */
export const BOOTSTRAP = Object.freeze({
  GOF_REPLICATIONS: 1000,
  NORM_REPLICATIONS: 2000,
});

/** The check of the fit bootstrap itself, by hand in the computation step. */
export const CALIBRATION = Object.freeze({
  DATASETS: 200,
  REFITS: 99,
  ALPHA: 0.05,
  SE_FACTOR: 3,
  MAX_REJECT_SHARE: 0.096,
  POWER_DATASETS: 100,
  POWER_MIN_SHARE: 0.5,
  POWER_DESIGNS: Object.freeze(["A1", "A2"]),
  /** Design A1: the items in odd and in even positions of `ITEMS.TARGETS` load on two abilities with this correlation. */
  A1_FACTOR_CORRELATION: 0.3,
  /** Design A2: θ = (DF − χ²_DF) / √(2·DF). */
  A2_CHI_SQUARE_DF: 4,
});

/** The exact correction table of the summed-score EAP, A3/A4 and the hard stop H7. */
export const TABLE = Object.freeze({
  SCORING: "summed-score-eap",
  THETA_MIN: -4,
  THETA_MAX: 4,
  THETA_STEP: 0.1,
  TAIL: 0.025,
  MIN_COVERAGE: 0.95,
  BIAS_THETA: Object.freeze([-1, 0, 1]),
  DECIMALS: 4,
});

/** Decimals of parameters, SEs, norm-group values, p-values, reliability and bias. */
export const OUTPUT = Object.freeze({
  DECIMALS: 4,
});

/** `--check` tolerances; everything else must match exactly. */
export const CHECK = Object.freeze({
  PARAMETER_TOL: 1e-6,
  SE_TOL: 1e-4,
  NORM_TOL: 1e-4,
  P_TOL: 0.002,
  TABLE_TOL: 1e-4,
});

/** The scale of the shown value and its reference group: both samples pooled, one group (Q2). */
export const SCALE = Object.freeze({
  MEAN: 100,
  SD: 15,
  ALLOWANCE: 0,
  REFERENCE_ID: "uk-online-sample",
  NORM_SAMPLES: Object.freeze(["1", "2"]),
});

/** Report only: parameters outside these ranges are listed, nothing else follows. */
export const REPORT = Object.freeze({
  A_MIN: 0.2,
  A_MAX: 5,
  B_MIN: -6,
  B_MAX: 6,
});

/**
 * An item without variance among the observed responses: in the real data the
 * estimate stops (H8); a bootstrap or calibration dataset is not refitted and
 * counts as a failed refit; a power dataset counts as not rejected.
 */
export const ZERO_VARIANCE = Object.freeze({
  REAL: "stop",
  BOOTSTRAP: "failed-refit",
  POWER: "not-rejected",
});

/**
 * The administered procedure of experiment 2, from the article or the file
 * (docs/reference/research-notes.md, ファイルの形から決めたこと): the fixed
 * item order of `ITEMS.TARGETS`, the fixed option order of `words-items.csv`,
 * a fixation of `FIXATION_MS`, a deadline of `DEADLINE_MS` with the countdown
 * shown in the last `COUNTDOWN_SHOWN_MS`, the options side by side. The two
 * flags are the article's experiment 1 exclusions that one sitting can judge.
 */
export const PROCEDURE = Object.freeze({
  ITEM_ORDER: "fixed",
  OPTION_ORDER: "fixed",
  FIXATION_MS: 2000,
  DEADLINE_MS: 10000,
  COUNTDOWN_SHOWN_MS: 4000,
  LAYOUT: "horizontal",
  FLAG_MAX_TIMEOUT_SHARE: 0.25,
  FLAG_MIN_MEAN_RT_MS: 500,
});

/** Unscored practice with two of the attention-check items, with feedback, untimed in NORYTHIA. */
export const PRACTICE = Object.freeze({
  TARGETS: Object.freeze(["Big", "Woman"]),
  FEEDBACK: "correct-option",
  TIMED: false,
});
