/**
 * The pre-registered method and acceptance conditions of the re-estimate of the
 * five drifting bank units (#51). Fixed before any new parameter value was
 * computed, and not changed afterwards. When this file was written, the only
 * numbers taken from the data were the response counts per target clone and
 * group (`EXPECTED_N`). The wording and reasons are in
 * docs/reference/research-notes.md, 「ずれの大きい 5 単位の再推定（#51）」の
 * 「方法」と「事前に決めた条件」.
 */

/** Version written to the override file's `method`. */
export const METHOD_VERSION = "reestimate-1";

/** The Family B units flagged 「ずれが大きい」 by the #49 rule, in Family B order. */
export const UNITS: readonly string[] = Object.freeze(["36-pd", "42-pd", "46-pd", "54-pd", "73-pd"]);

/** The clones of `UNITS` shown in ds-007 (`item_id`, ascending). Each is estimated on its own. */
export const TARGET_CLONES: readonly number[] = Object.freeze([154, 156, 178, 180, 197, 238, 341]);

/**
 * Respondent groups. Each has its own N(μ̂, σ̂²) prior; a clone pools the
 * groups that contain it.
 */
export const GROUPS = Object.freeze(["ds004", "longform", "shortform"] as const);
export type Group = (typeof GROUPS)[number];

/**
 * Analysed respondents shown each target clone, per group: ds-004 after
 * `screen()` (1,501 kept), ds-007 with `reject` = 0 (300 + 300). Counted before
 * any estimate; the estimator throws unless its counts equal these.
 */
export const EXPECTED_N: Readonly<Record<number, Readonly<Record<Group, number>>>> = Object.freeze({
  154: Object.freeze({ ds004: 52, longform: 147, shortform: 0 }),
  156: Object.freeze({ ds004: 61, longform: 153, shortform: 0 }),
  178: Object.freeze({ ds004: 69, longform: 147, shortform: 0 }),
  180: Object.freeze({ ds004: 71, longform: 153, shortform: 0 }),
  197: Object.freeze({ ds004: 58, longform: 147, shortform: 0 }),
  238: Object.freeze({ ds004: 65, longform: 153, shortform: 0 }),
  341: Object.freeze({ ds004: 56, longform: 153, shortform: 0 }),
});

/** Analysed persons per group that the screening must reproduce. */
export const EXPECTED_PERSONS: Readonly<Record<Group, number>> = Object.freeze({
  ds004: 1501,
  longform: 300,
  shortform: 300,
});

/** The model, the optimiser and the acceptance tolerances of the estimate (E1–E4). */
export const RULE = Object.freeze({
  /** Lower asymptote c, held fixed. */
  GUESSING: 0.25,
  /** SD of the N(ln α, s²) prior on λ = ln a, centred on the ds-001 α of the clone. */
  A_PRIOR_LOG_SD: 0.25,
  /** Search range of a (the outer search runs over ln a). */
  A_MIN: 0.2,
  A_MAX: 5,
  /** Search range of b, with a flat prior. */
  B_MIN: -6,
  B_MAX: 6,
  /** Golden-section tolerance of the outer search on λ. */
  LAMBDA_TOL: 1e-7,
  /** Golden-section tolerance of the inner search on b. */
  B_TOL: 1e-9,
  /** Step of the central-difference Hessian in (λ, b). */
  HESSIAN_STEP: 1e-3,
  /** E2: â and b̂ must be farther than this from every search bound. */
  BOUND_MARGIN: 1e-3,
  /** E4: points of the check grid on λ (ln A_MIN to ln A_MAX) and on b (B_MIN to B_MAX), ends included. */
  GLOBAL_GRID_LAMBDA: 41,
  GLOBAL_GRID_B: 241,
  /** E4: the mode may fall short of the grid maximum by at most this much. */
  GLOBAL_TOL: 1e-9,
  /** Fixed-a, ds-007-only b̂ against the #49 `bHat`. */
  CROSS_CHECK_TOL: 1e-5,
  /** Decimals of a and b in the override file. */
  OVERRIDE_DECIMALS: 4,
});

/** The fixed-form precision baseline recomputed on the new bank (B3b). */
export const BASELINE = Object.freeze({
  /** Master seed of `rngFor` for every stream of the baseline run. */
  SEED: 512026,
  /** Replications per version for the table at the true-θ nodes. */
  TABLE_REPLICATIONS: 40000,
  /** Draws of θ ~ N(0, 1) per version for reliability and RMSE. */
  MARGINAL_REPLICATIONS: 100000,
  /** Block size of `formOrder`, as in the #38 fixed form. */
  BLOCK_SIZE: 8,
  /** The short version is the first this many items of the fixed-form order. */
  SHORT_ITEMS: 24,
  /** Decimals of the committed reliability and RMSE, as in `PRECISION_BASELINE`. */
  DECIMALS: 3,
  /** Anchor: on the ds-001 clone-mean bank each value lies within this of `PRECISION_BASELINE`. */
  ANCHOR_TOL: 0.01,
});
