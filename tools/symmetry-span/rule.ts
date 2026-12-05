/**
 * The pre-registered method of the symmetry span task (#13). Fixed before any
 * parameter, frequency, mean, fit statistic, reliability, correlation or table
 * of scores was computed from the trial data, and not changed afterwards.
 * When this file was written, what had been read from the source was its
 * bytes (hashes), its structure (headers, event codes, trial counts per id,
 * the order of set sizes, whether a cell repeats, how a skipped position and
 * a late judgment are recorded), the deadline formula checked against the
 * practice latencies, the number of ids each selection rule removes, and the
 * column names and id links of the ds-002 summary file. The article's sample
 * description was known; it prints no score statistics. No constant here was
 * set from a score. The wording and reasons are in
 * docs/reference/research-notes.md, 「対称スパン課題のパラメータ推定（#13）」の
 * 「方法」と「事前に決めた条件」. `prereg.test.ts` pins the hash of this file.
 */

export {
  ACCEPTANCE,
  ACCEPTANCE_DECIMALS,
  conditionMet,
  MAX_FAILED_REFIT_SHARE,
} from "../../src/core/symmetry-span/acceptance.ts";

/** Version written to `parameterSource.method` of the item file. */
export const METHOD_VERSION = "symmetry-span-gpcm-1";

/**
 * The source archive (RODBUK, CC0 1.0) and the three members that are read.
 * The archive is kept locally only; `extract.ts` checks these pins before it
 * reads anything. `SHEET` is the only sheet of each member.
 */
export const SOURCE = Object.freeze({
  DOI: "10.57903/UJ/JXOPW3",
  VERSION: "1.1",
  ZIP: "Data_raw_Online-Lab.zip",
  ZIP_BYTES: 104064821,
  ZIP_MD5: "fdead33d945e4d6ea26946f411c42fbb",
  ZIP_SHA256: "9d1f5e80ad118c157b6eee506cafb9586f953d56ed71a0a0982bf2af1652d0fa",
  SHEET: "Inquisit Data",
  MEMBERS: Object.freeze({
    online: Object.freeze({
      NAME: "data in brief_raw data/ONLINE_SYMSPAN_raw.xlsx",
      BYTES: 20230309,
      SHA256: "37329a361dea257ffb7adee0292518165f58dc24e2c0959f333ef17de5263c04",
    }),
    L1: Object.freeze({
      NAME: "data in brief_raw data/L1_SYMSPAN_raw.xlsx",
      BYTES: 8970245,
      SHA256: "7eb591f18215c6af632de6480c39c41db084435bdd47d4c4da6963f17ec31082",
    }),
    L2: Object.freeze({
      NAME: "data in brief_raw data/L2_SYMSPAN_raw.xlsx",
      BYTES: 8924865,
      SHA256: "5b01dc99aec28f197a41e0c496e131217c12bca05237e042f2d70c784c4e91ca",
    }),
  }),
});

/**
 * The committed extract (ds-009) and the structure counts of the input check
 * H1, per session. `IDS` counts distinct `subjectid` values (the error value
 * `#N/A` of the source is one of them), `DESIGN_IDS` the ids with the scripted
 * design, `SELECTED_IDS` those that also pass the processing-accuracy rule.
 */
export const DATASET = Object.freeze({
  ID: "ds-009",
  FILE: "symspan-trials.csv",
  SHA256: "8d38e03a0b285214b412e26fd129c201c60f3006e902dd852d218c724760adcf",
  COLUMNS: Object.freeze([
    "session",
    "subjectid",
    "trial",
    "setSize",
    "scoreCumulative",
    "scoreEvents",
    "judgmentsCorrect",
    "judgmentsLate",
    "deadlineMs",
  ]),
  SESSIONS: Object.freeze(["online", "L1", "L2"] as const),
  ROWS: Object.freeze({ online: 6793, L1: 2496, L2: 2484 }),
  IDS: Object.freeze({ online: 565, L1: 208, L2: 207 }),
  DESIGN_IDS: Object.freeze({ online: 563, L1: 208, L2: 207 }),
  SELECTED_IDS: Object.freeze({ online: 534, L1: 199, L2: 190 }),
});

/** The scripted design: three trials of each set size, 12 trials and 42 judgments. */
export const DESIGN = Object.freeze({
  SET_SIZES: Object.freeze([2, 3, 4, 5]),
  TRIALS_PER_SET_SIZE: 3,
});

/**
 * Which ids are used. Design: exactly the scripted trials (3 of each set
 * size). Processing accuracy: at least `MIN_CORRECT` of the 42 judgments
 * correct, a late judgment counting as wrong. Calibration uses
 * `CALIBRATION_SESSION` only; the other sessions are for report-only checks,
 * under the same two rules per session.
 */
export const SELECTION = Object.freeze({
  CALIBRATION_SESSION: "online",
  RETEST_SESSIONS: Object.freeze(["L1", "L2"]),
  MIN_CORRECT: 36,
});

/** The trial score: squares recalled in the correct serial position, 0..k. */
export const SCORE = Object.freeze({
  PRIMARY: "scoreCumulative",
  CROSS_CHECK: "scoreEvents",
});

/** The model, the sparse-category rule and the estimator. */
export const MODEL = Object.freeze({
  /** Sparse-category rule: a category with fewer responses (three occurrences pooled) is merged. */
  MIN_CATEGORY_COUNT: 10,
  /** Quadrature grid of θ, ends included, equally spaced. */
  GRID_MIN: -6,
  GRID_MAX: 6,
  GRID_POINTS: 121,
  /** Priors of the marginal MAP: ln a ~ N(mean, sd²), b ~ N(mean, sd²). */
  LN_A_PRIOR_MEAN: 0,
  LN_A_PRIOR_SD: 1,
  B_PRIOR_MEAN: 0,
  B_PRIOR_SD: 3,
  /** Start: a, and the thresholds of a set size evenly spaced on [min, max] (`START_B_SINGLE` for one). */
  START_A: 1,
  START_B_MIN: -1,
  START_B_MAX: 1,
  START_B_SINGLE: 0,
  /** EM stops when the largest parameter change is below `EM_TOL`, within `EM_MAX_ITER` cycles. */
  EM_TOL: 1e-8,
  EM_MAX_ITER: 5000,
  /** H2: largest absolute gradient of the penalised marginal log-likelihood at the optimum. */
  GRADIENT_TOL: 1e-4,
  /** Step of the central-difference Hessian in (ln a, b). */
  HESSIAN_STEP: 1e-3,
  /** H5: random restarts, their start ranges, and the allowed excess over the reported maximum. */
  RESTARTS: 20,
  RESTART_LN_A_MIN: -0.5,
  RESTART_LN_A_MAX: 0.5,
  RESTART_B_MIN: -2,
  RESTART_B_MAX: 2,
  RESTART_TOL: 1e-6,
});

/** Every random number comes from `rngFor(SEED, salt)` (src/core/irt/rng.ts). */
export const SEEDS = Object.freeze({
  SEED: 132026,
  /** Salt prefixes: `prefix + i` (restarts, bootstraps, calibration), `POWER + design + ":" + r` (power). */
  RESTART: "restart:",
  GOF: "gof:",
  NORM: "norm:",
  RETEST: "retest:",
  ONLINE_LAB: "online-lab:",
  OSPAN: "ospan:",
  CALIBRATION: "cal:",
  POWER: "power:",
});

/** Bootstrap sizes of the fit conditions (A1, A2), the norm group and the report-only correlations. */
export const BOOTSTRAP = Object.freeze({
  GOF_REPLICATIONS: 1000,
  NORM_REPLICATIONS: 2000,
  RETEST_REPLICATIONS: 2000,
  ONLINE_LAB_REPLICATIONS: 2000,
  OSPAN_REPLICATIONS: 2000,
});

/** The check of the fit bootstrap itself (`sim:symmetry-span:calibration`). */
export const CALIBRATION = Object.freeze({
  /** Datasets simulated from the fitted model, each judged with `REFITS` bootstrap refits. */
  DATASETS: 200,
  REFITS: 99,
  /** The share of p < `ALPHA` may be at most ALPHA + SE_FACTOR·√(ALPHA(1 − ALPHA)/DATASETS), rounded to 3 decimals. */
  ALPHA: 0.05,
  SE_FACTOR: 3,
  MAX_REJECT_SHARE: 0.096,
  /** Power: datasets per misfit design; the matching condition must give p < ALPHA in at least this share. */
  POWER_DATASETS: 100,
  POWER_MIN_SHARE: 0.5,
  /** Misfit design ids, used in the power salt. */
  POWER_DESIGNS: Object.freeze(["A1", "A2"]),
  /** Design A2: the thresholds of this occurrence are shifted by `A2_THRESHOLD_SHIFT`. */
  A2_SHIFTED_OCCURRENCE: 3,
  A2_THRESHOLD_SHIFT: 1,
  /** Design A1: these two groups of set sizes load on two abilities with this correlation. */
  A1_FIRST_SET_SIZES: Object.freeze([2, 3]),
  A1_SECOND_SET_SIZES: Object.freeze([4, 5]),
  A1_FACTOR_CORRELATION: 0.3,
});

/** The exact correction table, A3/A4 and the hard stop H7. */
export const TABLE = Object.freeze({
  /** True-θ nodes, ends included. */
  THETA_MIN: -4,
  THETA_MAX: 4,
  THETA_STEP: 0.1,
  /** Lower and upper tail of the interval. */
  TAIL: 0.025,
  /** H7: exact coverage of the interval at every node and midpoint. */
  MIN_COVERAGE: 0.95,
  /** A4: θ values of the bias condition. */
  BIAS_THETA: Object.freeze([-1, 0, 1]),
  /** Decimals of the table: mean rounded, lower down, upper up. */
  DECIMALS: 4,
});

/** Decimals of parameters, SEs, norm-group values, p-values, reliability, bias and the report-only correlations. */
export const OUTPUT = Object.freeze({
  DECIMALS: 4,
});

/** `--check` tolerances; everything else must match exactly. */
export const CHECK = Object.freeze({
  PARAMETER_TOL: 1e-6,
  SE_TOL: 1e-4,
  NORM_TOL: 1e-4,
  CORRELATION_TOL: 1e-4,
  P_TOL: 0.002,
  TABLE_TOL: 1e-4,
});

/**
 * The scale of the shown value and its reference group: the selected online
 * ids. `AGE_MIN`/`AGE_MAX` are the range the article states for the sample.
 */
export const SCALE = Object.freeze({
  MEAN: 100,
  SD: 15,
  ALLOWANCE: 0,
  REFERENCE_ID: "pl-young-adults",
  AGE_MIN: 18,
  AGE_MAX: 40,
});

/** Report only: parameters outside these ranges are listed, nothing else follows. */
export const REPORT = Object.freeze({
  A_MIN: 0.2,
  A_MAX: 5,
  B_MIN: -6,
  B_MAX: 6,
});

/**
 * Report only: Pearson correlations of the uncorrected EAP θ (item parameters
 * and `categoryOf` fixed at the online estimates) between L1 and L2, between
 * online and L1, and with the online OSPAN partial score of ds-002, each with
 * a percentile interval of this level from person resamples. They never change
 * a condition or a data file.
 */
export const CORRELATION = Object.freeze({
  ESTIMATE: "eap",
  INTERVAL_LEVEL: 0.95,
  EXPECTED_SIGN: "positive",
});

/**
 * The ds-002 summary file, read only for the report-only checks. Its one id
 * column holds the same ids as `subjectid` of the online file and `subject` of
 * the lab files.
 */
export const LINK = Object.freeze({
  DATASET: "ds-002",
  FILE: "Data_Base_WMC_Lab-Online.xlsx",
  SHEET: "Batch#2_ONLINE_BASE_V1_Bez_",
  ID_HEADER: "ID LAB",
  OSPAN_PARTIAL_HEADER: "ONLINE_OSPAN_totalcorrectletters",
  SYMSPAN_PARTIAL_HEADER: "ONLINE_SYMSPAN_totalcorrectsquares",
});

/**
 * The administered procedure, settled from the source file's structure
 * (`TRIAL_ORDER`, `FIXED_ORDER`, `SQUARES_DISTINCT`, `ALLOW_BLANK`,
 * `RECALL_REPEATS`, the SD of `PROCESSING_LIMIT`) or documented by the
 * article (the per-person deadline and its multiplier). `ROUNDING` and the
 * clamp [`MIN_MS`, `MAX_MS`] are NORYTHIA's choices. `PROCESSING_MIN_ACCURACY`
 * is the same figure as `SELECTION.MIN_CORRECT` / 42 rounded up.
 */
export const PROCEDURE = Object.freeze({
  TRIAL_ORDER: "fixed",
  FIXED_ORDER: Object.freeze([2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5]),
  SQUARES_DISTINCT: true,
  ALLOW_BLANK: true,
  RECALL_REPEATS: true,
  PROCESSING_LIMIT: Object.freeze({
    SD_MULTIPLIER: 2.5,
    SD: "sample",
    ROUNDING: "ms",
    MIN_MS: 1000,
    MAX_MS: 10000,
  }),
  PROCESSING_MIN_ACCURACY: 0.85,
});

/**
 * Stimuli. `SQUARE_MS` is the source's square display time (every
 * `show_square` event of the test block lasts 650 ms); the 4 × 4 grid and the
 * 8 × 8 patterns are documented by the article. The pattern generator and
 * `GAP_MS` are NORYTHIA's.
 */
export const STIMULUS = Object.freeze({
  GRID_ROWS: 4,
  GRID_COLS: 4,
  PATTERN_SIZE: 8,
  BLACK_PROBABILITY: 0.5,
  MIN_BLACK_HALF: 10,
  MAX_BLACK_HALF: 22,
  ASYM_PAIRS: Object.freeze([3, 4]),
  SYMMETRIC_SHARE: 0.5,
  SQUARE_MS: 650,
  GAP_MS: 250,
});

/**
 * Unscored practice, in this order: squares only, judgments only, both
 * together. The parts and their sizes are the source's; feedback in practice
 * only is NORYTHIA's choice.
 */
export const PRACTICE = Object.freeze({
  SQUARE_SET_SIZES: Object.freeze([2, 2, 3, 3]),
  JUDGMENTS: 15,
  COMBINED_TRIALS: 3,
  COMBINED_SET_SIZE: 2,
  FEEDBACK: "practice",
});
