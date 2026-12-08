/**
 * The pre-registered method of the mental rotation task (#13). Fixed before
 * any parameter, reliability, fit statistic or table was computed from the
 * data, and not changed afterwards. When this file was written, what had been
 * read from the source was its bytes (hashes), its structure (headers, row
 * kinds, record boundaries, block names, trial counts, selection counts,
 * angles, figure use), the link between the raw and the processed files, the
 * counts of the selection rule, the sample totals the article prints, the
 * pooled all-or-nothing counts and hit quantiles of the plan, and the
 * per-block floor and ceiling shares the extract tool writes. No constant here
 * was set from a score. The wording and reasons are in
 * docs/reference/research-notes.md, 「心的回転課題のパラメータ推定（#13）」の
 * 「方法」と「事前に決めた条件」. `prereg.test.ts` pins the hash of this file.
 */

export {
  ACCEPTANCE,
  ACCEPTANCE_DECIMALS,
  conditionMet,
  MAX_FAILED_REFIT_SHARE,
} from "../../src/core/mental-rotation/acceptance.ts";

/** Version written to `parameterSource.method` of the item file. */
export const METHOD_VERSION = "mental-rotation-gpcm-1";

/**
 * The source record (PsychArchives, CC BY 4.0) and its four files. The raw
 * and processed files are kept locally only; `extract.ts` checks these pins
 * before it reads anything. `Codebook.txt` is committed unchanged.
 */
export const SOURCE = Object.freeze({
  DOI: "10.23668/psycharchives.8110",
  RECORD: "https://psycharchives.org/en/item/633514a3-4cb9-4de4-9fdd-f6aa273ccf52",
  RETRIEVED: "2026-12-07",
  FILES: Object.freeze({
    codebook: Object.freeze({
      NAME: "Codebook.txt",
      BITSTREAM: "6e6df768-d4b8-487f-bc16-deeeffb54a42",
      BYTES: 2901,
      MD5: "a8f8c875acbdfa74f6ffe8d576681b1d",
      SHA256: "c38e93791829aa40c47f3cedb25f2d51466a54e5f6c4d9c96b583e3181752653",
    }),
    processed: Object.freeze({
      NAME: "datasetFull.csv",
      BITSTREAM: "3356f907-813c-44cd-8bfc-bbeb50544c98",
      BYTES: 14943234,
      MD5: "7b8adeabe5055eb5823d83a77ae266bf",
      SHA256: "475be51843f63de4260602ac0d32a73170ba1fb9a185b0b77cb917efe5a97ab3",
    }),
    men: Object.freeze({
      NAME: "men-anonymized.csv",
      BITSTREAM: "db06ae4f-698c-4d9d-88af-488dd911b1b3",
      BYTES: 3487095,
      MD5: "0994a28083431a977621082ee824efa9",
      SHA256: "79d435a13ee096c66174730d998be8803dce310dea7ed644ee521065d1229061",
    }),
    women: Object.freeze({
      NAME: "women-anonymized.csv",
      BITSTREAM: "ed13a181-413e-4596-b3d7-1dc2a0c9ed47",
      BYTES: 3231376,
      MD5: "d6f74e6bd1e83fabe76e40ef05f01454",
      SHA256: "3d317aa1c19b7452793b6578155977118f11b52b4ee8737a3818b57756c1fc81",
    }),
  }),
});

/**
 * The committed files (ds-010) and the counts of the input check H1: ids of
 * the processed file, those with `outlier` FALSE (the rows of `mr-scores.csv`),
 * and the selected persons.
 */
export const DATASET = Object.freeze({
  ID: "ds-010",
  SCORES: "mr-scores.csv",
  FIGURE_CELLS: "figure-cells.json",
  DESIGN_SUMMARY: "design-summary.json",
  SAMPLE_TOTALS: "sample-totals.json",
  GATE_RECORD: "gate-record.json",
  LINKAGE_GATE: "linkage-gate.json",
  CODEBOOK: "Codebook.txt",
  COLUMNS: Object.freeze(["score2Mixed", "score2Paired", "score8Mixed", "score8Paired", "selected"]),
  IDS: 1250,
  NON_OUTLIERS: 861,
  SELECTED: 838,
});

/**
 * The administered form: four blocks of `BLOCK_SECONDS`, one per condition
 * (alternatives × type), 24 trials of 2 alternatives or 6 trials of 8, the
 * 12 cube models and the 8 angles of the source.
 */
export const DESIGN = Object.freeze({
  CONDITIONS: Object.freeze(["2-mixed", "2-paired", "8-mixed", "8-paired"] as const),
  BLOCKS: Object.freeze(["main1", "main2", "main3", "main4"] as const),
  BLOCK_SECONDS: 180,
  ALTERNATIVES: Object.freeze([2, 8]),
  TYPES: Object.freeze(["mixed", "paired"]),
  TRIALS: Object.freeze({ "2": 24, "8": 6 }),
  CORRECT: Object.freeze({ "2": 1, "8": 4 }),
  BLOCK_MAX: 24,
  FIGURES: Object.freeze([2, 3, 4, 5, 6, 7, 8, 12, 13, 14, 15, 16]),
  ANGLES: Object.freeze([0, 45, 90, 135, 180, 225, 270, 315]),
});

/**
 * The norm group: `outlier` FALSE, and neither experience flag "yes" (a value
 * "no" or NA keeps the person). The authors' flags only.
 */
export const SELECTION = Object.freeze({
  NON_OUTLIER: "FALSE",
  EXCLUDED_EXPERIENCE: "yes",
});

/**
 * The link of a raw record (demographic row to the next experience row) to a
 * processed id: per block, equal sets of (model, reaction time) over the raw
 * trials and over the id's rows with a finite reaction time (`miss` rows
 * included), and equal values of `AGREE`. Complete raw records without an id
 * may number at most `MAX_UNMATCHED_RECORDS` (G1).
 */
export const LINK = Object.freeze({
  KEY: "model-reaction-time-sets",
  AGREE: Object.freeze(["sex", "education", "experience"] as const),
  MAX_UNMATCHED_RECORDS: 1,
});

/**
 * The trial and block score (Q7). A trial scores the number of selected
 * alternatives that are correct; more selections than correct alternatives
 * score `OVER_SELECTED`; an unreached trial scores `UNREACHED`. A selection
 * counts only if strictly before the block's deadline; a trial open at the
 * deadline is scored on its recorded selections. A block scores the sum.
 */
export const SCORE = Object.freeze({
  TRIAL: "correct-selections",
  OVER_SELECTED: 0,
  UNREACHED: 0,
  DEADLINE: "strictly-before",
  OPEN_AT_DEADLINE: "recorded-selections",
  BLOCK: "sum",
});

/**
 * A recorded trial is completed when its number of selections equals its
 * number of correct alternatives. A completed trial adds `DESIGN.CORRECT`
 * units to its figure cell, and its correct selections as successes.
 */
export const COMPLETED = Object.freeze({
  RULE: "selections-equal-correct",
});

/** Aggregate cells with fewer persons than this are pooled (G7). */
export const MIN_CELL = 10;

/**
 * The owner's cap on the uniquely matchable share of `mr-scores.csv` (Q8,
 * decided 2026-12-07). A row is uniquely matchable when exactly one person
 * among all ids of the processed file (outliers included; selected = 0 for
 * them) has the same four block scores and the same `selected` value (G6).
 */
export const MAX_MATCHABLE_SHARE = 1;

/** The merge gates of the extract that are not counts (G3, G5, G8). */
export const GATES = Object.freeze({
  /** G3: the article's selected sample; the age SD uses n − 1; compared at `SAMPLE_DECIMALS`. */
  WOMEN: 421,
  MEN: 417,
  AGE_MEAN: 42.58,
  AGE_SD: 12.54,
  SAMPLE_DECIMALS: 2,
  /** G5: the youngest selected person is at least this old. */
  AGE_MIN: 18,
  /** G8: a block fails when more than this share of selected persons is at its minimum or at its maximum. */
  MAX_BOUND_SHARE: 0.5,
});

/** The model, the sparse-category rule and the estimator (the symmetry span's values, held as this task's own). */
export const MODEL = Object.freeze({
  MIN_CATEGORY_COUNT: 10,
  GRID_MIN: -6,
  GRID_MAX: 6,
  GRID_POINTS: 121,
  LN_A_PRIOR_MEAN: 0,
  LN_A_PRIOR_SD: 1,
  B_PRIOR_MEAN: 0,
  B_PRIOR_SD: 3,
  START_A: 1,
  START_B_MIN: -1,
  START_B_MAX: 1,
  START_B_SINGLE: 0,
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
  SEED: 132027,
  RESTART: "mrot:restart:",
  GOF: "mrot:gof:",
  NORM: "mrot:norm:",
  CALIBRATION: "mrot:cal:",
  POWER: "mrot:power:",
  FIGURES: "figures",
});

/** Bootstrap sizes of the fit conditions (A1, A2) and the norm group. */
export const BOOTSTRAP = Object.freeze({
  GOF_REPLICATIONS: 1000,
  NORM_REPLICATIONS: 2000,
});

/** The check of the fit bootstrap itself, by hand in the computation step; the small power check runs in `test:slow`. */
export const CALIBRATION = Object.freeze({
  DATASETS: 200,
  REFITS: 99,
  ALPHA: 0.05,
  SE_FACTOR: 3,
  MAX_REJECT_SHARE: 0.096,
  POWER_DATASETS: 100,
  POWER_MIN_SHARE: 0.5,
  POWER_DESIGNS: Object.freeze(["A1", "A2"]),
  /** Design A1: the 2- and the 8-alternative blocks load on two abilities with this correlation. */
  A1_FIRST_BLOCKS: Object.freeze(["2-mixed", "2-paired"]),
  A1_SECOND_BLOCKS: Object.freeze(["8-mixed", "8-paired"]),
  A1_FACTOR_CORRELATION: 0.3,
  /** Design A2: θ = (DF − χ²_DF) / √(2·DF). */
  A2_CHI_SQUARE_DF: 4,
  /** The small power check of `test:slow`. */
  SMALL_POWER_DATASETS: 20,
  SMALL_POWER_REFITS: 39,
});

/** The exact correction table, A3/A4 and the hard stop H7. */
export const TABLE = Object.freeze({
  THETA_MIN: -4,
  THETA_MAX: 4,
  THETA_STEP: 0.1,
  TAIL: 0.025,
  MIN_COVERAGE: 0.95,
  BIAS_THETA: Object.freeze([-1, 0, 1]),
  DECIMALS: 4,
});

/**
 * The figure margin (Q5): τ̂² = max(0, (Σû² − tr Cov(û)) / (SOURCE_FIGURES − 1)),
 * d = √(τ̂²(1/SOURCE_FIGURES + 1/OWN_FIGURES)), σ_Δ = ΔE / D, and the interval
 * mixed over Δ ~ N(0, σ_Δ²) on `POINTS` equally spaced points across ±`SPAN_SD`·σ_Δ.
 */
export const MARGIN = Object.freeze({
  SOURCE_FIGURES: 12,
  OWN_FIGURES: 12,
  POINTS: 41,
  SPAN_SD: 4,
});

/** Decimals of parameters, SEs, norm-group values, p-values, reliability, bias and the margin. */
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

/** The scale of the shown value and its reference group: the selected persons, one pooled group (Q1, Q2). */
export const SCALE = Object.freeze({
  MEAN: 100,
  SD: 15,
  ALLOWANCE: 0,
  REFERENCE_ID: "de-online-sample",
});

/** Report only: parameters outside these ranges are listed, nothing else follows. */
export const REPORT = Object.freeze({
  A_MIN: 0.2,
  A_MAX: 5,
  B_MIN: -6,
  B_MAX: 6,
});

/**
 * A block whose model category has zero variance: in the real data the
 * estimate stops (H9); a bootstrap or calibration dataset is not refitted and
 * counts as a failed refit; a power dataset counts as not rejected.
 */
export const ZERO_VARIANCE = Object.freeze({
  REAL: "stop",
  BOOTSTRAP: "failed-refit",
  POWER: "not-rejected",
});

/**
 * The administered procedure, settled from the article or the file structure
 * (`docs/reference/research-notes.md`, ファイルの形から決めたこと). The
 * order and angle schemes draw from the frequencies in `design-summary.json`.
 * `FLAG_MIN_ATTEMPTED_ACCURACY` is outlier procedure (1) of the article: the
 * correct share of the selections made, below which a sitting is flagged.
 */
export const PROCEDURE = Object.freeze({
  ORDER_SCHEME: "observed-frequencies",
  ANGLE_SCHEME: "observed-frequencies",
  FIGURE_SCHEME: Object.freeze({ "2": "each-twice", "8": "distinct" }),
  SELECT_RULE: "confirm",
  ROTATION_AXIS: "vertical",
  LAYOUT: Object.freeze({
    TARGET: "left",
    ROWS_2: 1,
    ROWS_8: 2,
    PAIRS: "adjacent",
  }),
  FLAG_MIN_ATTEMPTED_ACCURACY: 0.5,
});

/** Unscored practice: one trial per condition, in random order, with feedback; untimed in NORYTHIA. */
export const PRACTICE = Object.freeze({
  TRIALS: 4,
  FEEDBACK: "selected-correct",
  TIMED: false,
});

/**
 * NORYTHIA's figure generator (Q4): 10 unit cubes in `ARMS` straight arms
 * joined by right-angle bends, arm lengths `ARM_MIN`..`ARM_MAX` with shared
 * corners summing to `ARM_SUM`; planar, self-touching and achiral figures and
 * figures with a hidden cube at any of the 8 angles dropped; `COUNT` drawn
 * from the sorted canonical forms with `rngFor(SEEDS.SEED, SEEDS.FIGURES)`.
 */
export const GENERATOR = Object.freeze({
  CUBES: 10,
  ARMS: 4,
  ARM_MIN: 2,
  ARM_MAX: 5,
  ARM_SUM: 13,
  COUNT: 12,
});
