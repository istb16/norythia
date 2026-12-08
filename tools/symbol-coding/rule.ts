/**
 * The pre-registered method of the symbol coding task (#13). Fixed before
 * any norm table, robust SD, reliability or acceptance value was computed
 * from the data, and not changed afterwards. When this file was written, what
 * had been read from the source was its bytes (hashes), its structure
 * (headers, column values, row counts), the published norms files, the
 * descriptive counts of the plan, and the values the extract tool prints in
 * its measuring run (counts, the coded ends of each group, the gates, the
 * matchable share and the derived counts). No constant here was set from a
 * norm table or a reliability. The wording and reasons go into
 * docs/reference/research-notes.md, 「符号置換課題の基準の推定（#13）」.
 */

import type { Exclusion } from "../../src/core/symbol-coding/glyphs.ts";

export {
  ACCEPTANCE,
  ACCEPTANCE_DECIMALS,
  CONSTANT_BOUNDS,
  conditionMet,
  withinBound,
} from "../../src/core/symbol-coding/acceptance.ts";

/** Version written to the method field of the scale file. */
export const METHOD_VERSION = "symbol-coding-rank-1";

/**
 * The source record (Zenodo, CC BY 4.0) and the four files read from it. The
 * two `*_df.csv` files are kept locally only; `extract.ts` checks these pins
 * before it reads anything. The two norms files are committed unchanged.
 */
export const SOURCE = Object.freeze({
  CONCEPT_DOI: "10.5281/zenodo.6540312",
  DOI: "10.5281/zenodo.7249732",
  VERSION: "1.1.0",
  RECORD: "https://zenodo.org/records/7249732",
  LICENSE: "cc-by-4.0",
  RETRIEVED: "2026-12-08",
  ARTICLE_DOI: "10.1038/s41597-022-01872-8",
  FILES: Object.freeze({
    df50: Object.freeze({
      NAME: "battery50_df.csv",
      BYTES: 139250061,
      MD5: "a151851a3268881932b04951d4cb9b12",
      SHA256: "d04cd60f99e31da910b26f0fc8bfa0394a00b775b2f07d314d6049da2c01ea52",
    }),
    df39: Object.freeze({
      NAME: "battery39_df.csv",
      BYTES: 104965922,
      MD5: "e997292509f86c856cdfb71d6618091e",
      SHA256: "0023c337bf131e6676a60c1c210cdb68dae5e52bdf7f8e13cddbf1e41ce50e9f",
    }),
    norms50: Object.freeze({
      NAME: "battery50_norms.csv",
      BYTES: 29310,
      MD5: "6f45a2890f3025d1e63061bcdcdace3d",
      SHA256: "95b81996f054cb064b9b333ee6dc5fd3670ff77044fdd74e774bc5e270535b8e",
    }),
    norms39: Object.freeze({
      NAME: "battery39_norms.csv",
      BYTES: 29137,
      MD5: "3447f4fcfb8286896bf8f2d73615c28d",
      SHA256: "c9feac52598cdaead2ea7148f16490eced7d5979794e5ec0ea57e5e55a554821",
    }),
  }),
});

/**
 * The two versions of the source's digit symbol coding subtest. v2 (battery
 * 50, subtest 45) is the norm group; v1 (battery 39, subtest 38) serves A2 and
 * SD_ref only, because its scores stop at 69. `SUBTESTS` are the
 * battery's subtest ids (`ncpt_config.yaml` of lumos-ncpt-tools v1.1.0) and
 * the only values the column may hold. `ROWS` is the row count of G2, which
 * must also be the number of distinct users.
 */
export const VERSIONS = Object.freeze({
  v2: Object.freeze({ FILE: "df50", NORMS: "norms50", BATTERY: 50, SUBTEST: 45, ROWS: 311175, SUBTESTS: Object.freeze([29, 45, 43, 44, 39, 40, 30, 31]) }),
  v1: Object.freeze({ FILE: "df39", NORMS: "norms39", BATTERY: 39, SUBTEST: 38, ROWS: 228022, SUBTESTS: Object.freeze([29, 38, 28, 33, 39, 40, 30, 31]) }),
} as const);

/** The committed files of ds-011. `sc-scores.csv` holds `COLUMNS`, one row per person of v2. */
export const DATASET = Object.freeze({
  ID: "ds-011",
  SCORES: "sc-scores.csv",
  SCORE_COUNTS: "score-counts.json",
  SAMPLE_TOTALS: "sample-totals.json",
  GATE_RECORD: "gate-record.json",
  LINKAGE_GATE: "linkage-gate.json",
  NORMS: Object.freeze(["battery50_norms.csv", "battery39_norms.csv"]),
  COLUMNS: Object.freeze(["score", "ageBand"]),
  COUNTRIES: Object.freeze(["US", "CA", "AU", "NZ"]),
});

/**
 * The six age bands (Q2), each its own norm group with no further
 * adjustment. `NORMS_LABEL` is the label of the authors' norms files, whose
 * last band reads 70-99 although the data stop at 90 (ages over 89 are coded
 * as 90 in the source).
 */
export const AGE_BANDS = Object.freeze([
  Object.freeze({ ID: 1, MIN: 18, MAX: 29, NORMS_LABEL: "18-29" }),
  Object.freeze({ ID: 2, MIN: 30, MAX: 39, NORMS_LABEL: "30-39" }),
  Object.freeze({ ID: 3, MIN: 40, MAX: 49, NORMS_LABEL: "40-49" }),
  Object.freeze({ ID: 4, MIN: 50, MAX: 59, NORMS_LABEL: "50-59" }),
  Object.freeze({ ID: 5, MIN: 60, MAX: 69, NORMS_LABEL: "60-69" }),
  Object.freeze({ ID: 6, MIN: 70, MAX: 90, NORMS_LABEL: "70-99" }),
]);

/** G3: every score of both versions is a whole number of at least `SCORE_MIN`; every age a whole number in `AGE_MIN`..`AGE_MAX`. */
export const RANGES = Object.freeze({
  SCORE_MIN: 1,
  AGE_MIN: 18,
  AGE_MAX: 90,
});

/**
 * G4: the authors' norms files bin the digit symbol rows by age band (above),
 * education group and gender. The code-to-group table is the article's three
 * categories ([some high school, high school diploma/GED], [some college,
 * college degree, associate's degree], [professional degree, master's degree,
 * Ph.D.]) under the source's codes; code 99 (Other) and a missing education,
 * and a missing gender, belong to no bin. The mean and the SD (denominator
 * N) are rounded to `DECIMALS` half away from zero and compared with the
 * authors' values rounded the same way; N must be equal. Percentiles are
 * report only.
 */
export const G4 = Object.freeze({
  EDUCATION_GROUPS: Object.freeze({
    "HS/Some HS": Object.freeze([1, 2]),
    "College/Some college/Associate's": Object.freeze([3, 4, 8]),
    "Professional deg./Ph.D./Master's": Object.freeze([5, 6, 7]),
  }),
  GENDERS: Object.freeze({ m: "Male", f: "Female" }),
  SUBTEST_NAME: "Digit symbol coding",
  SD_DENOMINATOR: "N",
  DECIMALS: 2,
  BINS: 36,
});

/** Cells with fewer persons than this are not placed (G5): end coding widens, v1 tails are pooled. */
export const MIN_CELL = 10;

/**
 * The end coding, applied to each band's rows and to the pooled v2 counts.
 * Scores are integers between the group's lowest and highest observed score.
 * 1. The floor is the largest score whose mid-rank share
 *    (count below + half the count at) / N is at or below Φ(−`Z`); the
 *    ceiling is the smallest score whose mid-rank share is at or above Φ(`Z`).
 *    A group without such a score has no floor (or no ceiling) and fails G8.
 * 2. The floor is raised to the largest score below the group's median whose
 *    own cell holds 1 to `MIN_CELL` − 1 people, if that is higher, then one
 *    point at a time until the cell at or below the floor holds at least
 *    `MIN_CELL` people. The ceiling is lowered by the mirror rule. The median
 *    is the smallest score whose cumulative count reaches N / 2.
 * 3. A score at or below the floor is written as the floor, one at or above
 *    the ceiling as the ceiling.
 * The v1 tails use step 2 alone, starting from no end: a tail exists only if
 * a cell of 1 to `MIN_CELL` − 1 people lies on that side of the median.
 * The v1 age bands place no score counts: only each band's size and the two
 * cells of its `ROBUST_SD` quantiles (score, count below, count at), which is
 * all SD_ref reads. Full band counts with pooled tails would single out more
 * people by subtraction from the pooled v1 counts.
 */
export const ENDS = Object.freeze({
  Z: 3,
  /** G8: each end bound must be at least this far from 0. */
  MIN_END_BOUND: 2.5,
  /** z_low is rounded up and z_high down to this many decimals. */
  DECIMALS: 4,
});

/**
 * The quantile of the robust SD, S = (Q(`HIGH`) − Q(`LOW`)) / 2: each integer
 * score x is spread evenly over [x − 0.5, x + 0.5], so
 * Q(p) = x − 0.5 + (p·N − count below x) / (count at x), where x is the
 * smallest score whose cumulative count reaches p·N. G8 requires the cell x of
 * both quantiles to lie strictly between the group's floor and ceiling.
 */
export const ROBUST_SD = Object.freeze({
  LOW: 0.1587,
  HIGH: 0.8413,
});

/**
 * The owner's limits of the linkage gate (Q7), set by the owner on
 * 2026-12-08 after seeing the numbers of `extract.ts --measure`: the
 * matchable share was 0 (structural: every placed pair holds at least
 * `MIN_CELL` people), and the derived counts single out 2 people (v2 scores
 * 79 and 81). A match reveals only the person's age band, which the public
 * CC BY 4.0 source already holds. The decision is also in NOTICE.md.
 *
 * - `MAX_MATCHABLE_SHARE` (G7): the share of committed rows whose
 *   (coded score, age band) pair is held by exactly one person of the
 *   population, at or below which G7 passes.
 * - `MAX_RESIDUAL_SINGLES` (G9): the number of derived counts equal to 1, v2
 *   (scores between the pooled ends) and v1 (the remainders at the placed
 *   band quantile cells) together, at or below which G9 passes.
 */
export const MAX_MATCHABLE_SHARE: number | null = 0;
export const MAX_RESIDUAL_SINGLES: number | null = 2;

/**
 * The score model (fixed before any table was computed). The count of a
 * sitting is x = round(T + E), not below 0, with E normal, mean 0 and SD
 * SEM_raw = SD_ref × √(1 − `PUBLISHED`), the same at every score and age.
 *
 * SD_ref (`SD_REF`, the owner's decision of 2026-12-08, made after reading
 * Morrison et al. (2015) and before any frozen value was computed): the
 * article reports `PUBLISHED` as the retest correlation of age-scaled scores
 * (ranked within age bins) and gives no SD of the retest sample, so SD_ref is
 * the within-age-band spread of v1, √(Σ_b n_b·S_b,v1² / Σ_b n_b), with S_b,v1
 * the robust SD of v1 in age band b (`AGE_BANDS`, the `ROBUST_SD` quantile)
 * and n_b the band's size. It reads the band quantile cells of
 * `score-counts.json` (`v1.bands`).
 *
 * The interval is lo = ⌊x − h⌋ (not below 0), hi = ⌈x + h⌉ with
 * h = `Z_CRIT` × SEM_raw + `ROUNDING`, passed through the group's own table.
 */
export const MODEL = Object.freeze({
  PUBLISHED: 0.738,
  PUBLISHED_N: 35779,
  PUBLISHED_DOI: "10.3389/fpsyg.2015.01652",
  PUBLISHED_SCORE: "age-scaled",
  SD_REF: "v1-within-band-robust-sd",
  Z_CRIT: 1.96,
  ROUNDING: 0.5,
  TABLE_DECIMALS: 4,
});

/** The shown scale and the reference group: pooled v2 by default (Q1), any of the six bands on request (Q2). */
export const SCALE = Object.freeze({
  MEAN: 100,
  SD: 15,
  Z_MIN: -3,
  Z_MAX: 3,
  ALLOWANCE: 0,
  REFERENCE_ID: "en-online-sample",
});

/** A2: scores with |z_v2(x)| ≤ `Z_LIMIT` and x < `V1_CAP`, strictly between the v2 pooled ends and outside both pooled v1 tails. */
export const A2 = Object.freeze({
  Z_LIMIT: 2,
  V1_CAP: 69,
});

/** H4: the coverage of [lo, hi] is at least `MIN_COVERAGE` at every true count on the grid 0, `STEP`, …, `MAX`. */
export const H4 = Object.freeze({
  MAX: 150,
  STEP: 0.25,
  MIN_COVERAGE: 0.95,
});

/** The administered procedure (ours unless the article states otherwise). */
export const PROCEDURE = Object.freeze({
  BLOCK_SECONDS: 90,
  DIGITS: 9,
  LEGEND: "digits-over-glyphs-one-row",
  TRIAL: "one-glyph-one-digit",
  ERROR_RULE: "every-response-advances",
  SEQUENCE: "uniform-no-immediate-repeat",
  MAPPING: "seeded-permutation-per-session",
  PRACTICE_TRIALS: 9,
  PRACTICE_MAPPING: "same-as-test",
  MAX_RESPONSES: 900,
  DEADLINE: "strictly-before",
});

/** Every random number comes from `rngFor(SEEDS.SEED, salt)` (src/core/irt/rng.ts), with this task's own salts. */
export const SEEDS = Object.freeze({
  SEED: 132028,
  /** The first glyph draw; the next ones are `${GLYPHS}:1`, `${GLYPHS}:2`, … with no fixed last salt. */
  GLYPHS: "glyphs",
  /** After this many rejected draws the work stops and the question returns to the owner. */
  MAX_REJECTED_DRAWS: 10,
});

/**
 * NORYTHIA's glyph generator: the family of src/core/symbol-coding/glyphs.ts
 * (four connected segments of the 3×3 lattice spanning the box, up to the
 * eight symmetries). Remove the excluded forms, sort the rest, shuffle with
 * `rngFor(SEEDS.SEED, salt)`, and take forms in that order, skipping any that
 * is less than `MIN_DIFFERENCE` segments from one already taken under some
 * symmetry, until `COUNT` are taken. Fewer than `COUNT` is a hard stop.
 */
export const GENERATOR = Object.freeze({
  COUNT: 9,
  MIN_DIFFERENCE: 4,
});

/**
 * The forms that read as a letter, a digit or a common sign in at least one
 * of their eight orientations, each in its canonical form with the characters
 * it resembles. The owner reviewed the full sheet of the 99 canonical forms
 * and accepted these 19 on 2026-12-08; frozen with this file.
 */
export const GLYPH_EXCLUSIONS: readonly Exclusion[] = Object.freeze([
  { segments: [[0, 0, 0, 1], [0, 0, 1, 0], [0, 1, 0, 2], [1, 0, 2, 0]], resembles: "L Γ J ∟ 「 」" },
  { segments: [[0, 0, 1, 0], [1, 0, 1, 1], [1, 0, 2, 0], [1, 1, 1, 2]], resembles: "T ⊥ ⊢ ⊣ 丁 ト" },
  { segments: [[0, 0, 0, 1], [0, 1, 0, 2], [0, 2, 1, 1], [1, 1, 2, 0]], resembles: "7 フ レ ∠ √" },
  { segments: [[0, 1, 1, 1], [1, 0, 1, 1], [1, 1, 1, 2], [1, 1, 2, 1]], resembles: "+ 十 t" },
  { segments: [[0, 0, 1, 1], [0, 2, 1, 1], [1, 1, 2, 0], [1, 1, 2, 2]], resembles: "X × メ" },
  { segments: [[0, 1, 1, 0], [1, 0, 1, 1], [1, 0, 2, 1], [1, 1, 1, 2]], resembles: "↑ ↓ ← →" },
  { segments: [[0, 1, 0, 2], [0, 2, 1, 1], [0, 2, 1, 2], [1, 1, 2, 0]], resembles: "↗ ↘ ↙ ↖" },
  { segments: [[0, 0, 1, 0], [0, 2, 1, 2], [1, 0, 2, 1], [1, 2, 2, 1]], resembles: "U V < > コ" },
  { segments: [[0, 1, 1, 2], [1, 0, 1, 1], [1, 0, 2, 0], [1, 1, 1, 2]], resembles: "√ 1" },
  { segments: [[0, 0, 1, 0], [0, 0, 1, 1], [0, 2, 1, 1], [1, 0, 2, 0]], resembles: "Σ M W" },
  { segments: [[0, 1, 0, 2], [0, 1, 1, 0], [0, 2, 1, 2], [1, 0, 2, 0]], resembles: "C コ [" },
  { segments: [[0, 0, 0, 1], [0, 1, 1, 0], [0, 1, 1, 2], [1, 0, 2, 1]], resembles: "K" },
  { segments: [[0, 2, 1, 1], [1, 0, 1, 1], [1, 0, 2, 1], [1, 1, 1, 2]], resembles: "入 人 λ" },
  { segments: [[0, 1, 0, 2], [0, 1, 1, 2], [0, 2, 1, 1], [1, 1, 2, 0]], resembles: "K k" },
  { segments: [[0, 2, 1, 1], [0, 2, 1, 2], [1, 0, 2, 0], [1, 1, 2, 0]], resembles: "Z N 2" },
  { segments: [[0, 0, 1, 0], [0, 0, 1, 1], [1, 1, 1, 2], [1, 1, 2, 0]], resembles: "Y" },
  { segments: [[0, 1, 0, 2], [0, 1, 1, 1], [1, 1, 1, 2], [1, 1, 2, 0]], resembles: "π 冂 h" },
  { segments: [[0, 1, 1, 0], [0, 1, 1, 2], [1, 0, 2, 0], [1, 2, 2, 1]], resembles: "く < C" },
  { segments: [[0, 1, 1, 0], [0, 1, 1, 2], [1, 0, 2, 1], [1, 2, 2, 1]], resembles: "◇ 0 O" },
] satisfies Exclusion[]);
