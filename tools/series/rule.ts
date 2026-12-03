/**
 * The pre-registered measurement method and acceptance conditions of the
 * number-series task `series` (#13). Fixed before any simulated value,
 * variance component, table, norm constant or generated item was computed,
 * and not changed afterwards. When this file was written, the only numbers
 * seen were the printed values of Loe et al. (2018) Tables 2–4, 6 and 8
 * (ds-008). The wording and reasons are in docs/reference/research-notes.md,
 * 「数列の課題（#13）」の「方法」と「事前に決めた条件」. This file is one of the
 * frozen files of `prereg.ts`.
 */

/** Version of the method, written to every later record. */
export const METHOD_VERSION = "series-1";

/** Item models with calibrated items (Table 8); the only scored models. */
export const SCORED_MODELS: readonly number[] = Object.freeze([3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);

/** Item models used only for the unscored practice items. */
export const PRACTICE_MODELS: readonly number[] = Object.freeze([1, 2]);

/**
 * Source model: the LLTM + ε column of Table 6 (`model` = `lltm_e` in
 * `lltm-weights.csv`). Easiness weights; the logit difficulty of item model m
 * is b_m = −(CONSTANT + Σ q_mk·w_k) with the Q row of Table 4.
 */
export const SOURCE = Object.freeze({
  MODEL: "lltm_e",
  CONSTANT: 5.32,
  AOS: 0.37,
  PS: -1.83,
  CF: -2.25,
  NPCP: -3.09,
  PCP: -4.28,
  PERSON_VARIANCE: 1.67,
});

/**
 * Scale: θ standardised to the study sample. a = σ_p = √PERSON_VARIANCE for
 * every item, b = b_m / σ_p rounded to B_DECIMALS, c = GUESSING. The grid and
 * the N(PRIOR_MEAN, PRIOR_SD²) prior are those of `src/core/irt/` and
 * `public/data/model.v1.json`, used as they are.
 */
export const SCALE = Object.freeze({
  B_DECIMALS: 4,
  GUESSING: 0.25,
  GRID_MIN: -4,
  GRID_MAX: 4,
  GRID_POINTS: 81,
  PRIOR_MEAN: 0,
  PRIOR_SD: 1,
});

/**
 * REML fit of Rasch_i = X_i·β + u_model(i) + e_i on the 49 Table 8 items
 * (X = constant and the five Q columns; u ~ N(0, τ²) over the 11 scored
 * models; e ~ N(0, σ_w²)). Nested golden-section search, outer on τ, inner on
 * σ_w; condition D3 uses the check grid and the bound margin.
 */
export const REML = Object.freeze({
  TAU_MIN: 0,
  TAU_MAX: 3,
  SIGMA_W_MIN: 0.05,
  SIGMA_W_MAX: 3,
  TAU_TOL: 1e-7,
  SIGMA_W_TOL: 1e-9,
  GRID_TAU: 61,
  GRID_SIGMA_W: 60,
  GRID_TOL: 1e-9,
  BOUND_MARGIN: 1e-3,
  DECIMALS: 4,
});

/**
 * Item-prediction error. Each replication draws v_r ~ N(0, SE_r²) once per
 * distinct Q row r (SE_r = the Table 8 `lltm_e_bootstrap_se` of that row;
 * models sharing a row share the draw; rows are independent), u_m ~ N(0, τ²)
 * once per model, and e ~ N(0, σ_w²) for every presented item. Scoring
 * always uses b_m. Report only: a fully correlated variant (one standard
 * normal draw z, v_r = z·SE_r for every row), no item error, and an
 * independent item error of SD ALT_ITEM_SD (Table 6) in place of u and e
 * (v as above).
 */
export const PREDICTION = Object.freeze({
  ALT_ITEM_SD: 1.01,
});

/**
 * Form: k items per scored model, n = 11·k, in k cycles through the models by
 * ascending b_m (ties by model number), drawn per session by seed from
 * BANK_PER_MODEL items per model without replacement. The ladder is tried in
 * order and the smallest passing k is shipped; no other length is tried.
 */
export const FORM = Object.freeze({
  LADDER: Object.freeze([2, 3, 4, 5, 6]),
  BANK_PER_MODEL: 12,
  CAP_MINUTES: 90,
});

/** Report-only cap scenario: the last share of items (rounded up) unanswered and scored wrong. */
export const CAP_SCENARIO = Object.freeze({
  UNANSWERED_SHARES: Object.freeze([0.1, 0.25]),
  THETA: Object.freeze([-2, -1, 0, 1, 2]),
  REPLICATIONS: 20000,
});

/** Correction table by the #38 method, with all three error draws inside each replication. */
export const CORRECTION = Object.freeze({
  NODE_MIN: -4,
  NODE_MAX: 4,
  NODE_STEP: 0.1,
  REPLICATIONS: 40000,
  TAIL: 0.025,
  MONOTONE_SE_LIMIT: 3,
});

/** Validation: the 23 fixed θ of #38 (`VALIDATION_THETA`) and θ ~ N(0, 1) in batches. */
export const VALIDATION = Object.freeze({
  FIXED_THETA: Object.freeze([
    -4, -3.95, -3.5, -3.33, -3, -2.5, -2, -1.15, -1, -0.5, 0, 0.05, 0.5, 1, 1.5, 2, 2.25, 2.5, 2.75, 3, 3.5, 3.95, 4,
  ]),
  FIXED_REPLICATIONS: 20000,
  MARGINAL_REPLICATIONS: 100000,
  BATCHES: 20,
});

/**
 * Master seeds of `rngFor`. Salts: table `"table:" + k + ":" + r`; validation
 * `"check:" + scene + ":" + k + ":" + θ + ":" + r`. Normal draws use Box–Muller.
 */
export const SEEDS = Object.freeze({
  TABLE: 1320181,
  VALIDATION: 1320182,
  BANK: 1320183,
});

/**
 * Norm (Q4-B): the study sample is N(0, 1) on this scale by construction.
 * meanSe = √(1/SAMPLE_N + (S/σ_p)²), S = root mean square of the
 * `lltm_e_bootstrap_se` over the 11 scored models (equal weight);
 * sdRelSe = 1/√(2·SAMPLE_N); corr = CORR. No deviation value, no judgment
 * allowance.
 */
export const NORM = Object.freeze({
  SAMPLE_N: 570,
  MEAN: 0,
  SD: 1,
  SCALE_MEAN: 100,
  SCALE_SD: 15,
  DISPLAY_Z: 3,
  CORR: 0,
  ALLOWANCE: 0,
});

/** D1: the published shape of ds-008. */
export const D1 = Object.freeze({
  ITEM_ROWS: 49,
  /** Table 8 items per model, models 3–13 in order. */
  ITEMS_PER_MODEL: Object.freeze([5, 3, 5, 4, 5, 4, 5, 5, 5, 3, 5]),
  Q_ROWS: 13,
  DISTINCT_SCORED_Q_ROWS: 8,
});

/** D2: |prediction from Tables 4 and 6 − printed Table 8 value| on every row, both LLTM columns. */
export const D2_TOLERANCE = 0.02;

/**
 * P1–P5. A ladder step passes only if all hold. P2's floor is the #38 formula
 * 0.95 − 3·√(0.95·0.05/20000 + 2·0.025·0.975/40000), to 4 decimals. P3's
 * EDGE clause: |mean bias of θ*| < |EAP bias| of the same run. P4: |table −
 * validation mean| ≤ P4_SD_FACTOR·sd/√N at nodes. A pass with estimate −
 * NARROW_SE_FACTOR·SE below P1_RELIABILITY sets `narrowPass` (not a failure).
 */
export const CRITERIA = Object.freeze({
  P1_RELIABILITY: 0.809,
  P2_COVERAGE: 0.9443,
  P3_CENTRAL_THETA: Object.freeze([-1, 0, 1]),
  P3_MEAN_BIAS: 0.1,
  P3_MEDIAN_BIAS: 0.05,
  P3_EDGE_THETA: Object.freeze([-2, 2]),
  P4_SD_FACTOR: 4,
  P5_OPEN_SHARE: 0.96,
  P5_BOUND_SHARE_MIN: 0.015,
  P5_BOUND_SHARE_MAX: 0.985,
  NARROW_SE_FACTOR: 3,
});
