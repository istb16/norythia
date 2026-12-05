import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { rngFor } from "../../src/core/irt/rng.ts";
import { markdownSection } from "../markdown-section.ts";
import { fitMarginal } from "../norms/latent.ts";
import {
  ACCEPTANCE,
  ACCEPTANCE_DECIMALS,
  BOOTSTRAP,
  CALIBRATION,
  CHECK,
  CORRELATION,
  DATASET,
  DESIGN,
  LINK,
  MAX_FAILED_REFIT_SHARE,
  METHOD_VERSION,
  MODEL,
  OUTPUT,
  PRACTICE,
  PROCEDURE,
  REPORT,
  SCALE,
  SCORE,
  SEEDS,
  SELECTION,
  SOURCE,
  STIMULUS,
  TABLE,
} from "./rule.ts";

const SECTION = "## 対称スパン課題のパラメータ推定（#13）";

/** A subsection of the #13 symmetry span section of the research notes. */
function notesSubsection(title: string): string {
  const notes = readFileSync(new URL("../../docs/reference/research-notes.md", import.meta.url), "utf8").replace(
    /\r\n/g,
    "\n",
  );
  return markdownSection(markdownSection(notes, SECTION, true), `### ${title}`, true);
}

function deeplyFrozen(x: unknown): boolean {
  if (typeof x !== "object" || x === null) return true;
  return Object.isFrozen(x) && Object.values(x).every(deeplyFrozen);
}

type Written = number | string | boolean | null | (number | string)[];

/**
 * `- \`NAME\` = value` lines: a number, `true`/`false`, `null`, text in double
 * quotes (kept as text even when it looks like a number), a comma-separated
 * list, or bare text.
 */
function writtenConstants(text: string): Record<string, Written> {
  const numeric = (s: string) => /^-?[0-9.]+(?:e-?[0-9]+)?$/.test(s);
  const out: Record<string, Written> = {};
  for (const m of text.matchAll(/^- `([A-Za-z0-9_.]+)` = (.+)$/gm)) {
    const raw = (m[2] ?? "").trim();
    let value: Written;
    if (raw === "true" || raw === "false") value = raw === "true";
    else if (raw === "null") value = null;
    else if (/^"[^"]*"$/.test(raw)) value = raw.slice(1, -1);
    else if (raw.includes(", ")) value = raw.split(", ").map((p) => (numeric(p) ? Number(p) : p));
    else value = numeric(raw) ? Number(raw) : raw;
    out[m[1] ?? ""] = value;
  }
  return out;
}

/** Leaves of a constants object, keyed `PREFIX.PATH`. */
function flatten(prefix: string, value: unknown): Record<string, Written> {
  if (Array.isArray(value)) return { [prefix]: [...(value as (number | string)[])] };
  if (typeof value === "object" && value !== null) {
    return Object.assign({}, ...Object.entries(value).map(([k, v]) => flatten(`${prefix}.${k}`, v)));
  }
  return { [prefix]: value as Written };
}

const GROUPS = {
  SOURCE,
  DATASET,
  DESIGN,
  SELECTION,
  SCORE,
  MODEL,
  SEEDS,
  BOOTSTRAP,
  CALIBRATION,
  TABLE,
  OUTPUT,
  CHECK,
  SCALE,
  REPORT,
  CORRELATION,
  LINK,
  PROCEDURE,
  STIMULUS,
  PRACTICE,
};

describe("pre-registered constants", () => {
  // A guard against accidental edits only: the rule is frozen by the commit
  // that added it, before any value was computed from the trial data.
  it("have the pre-registered literal values and are frozen", () => {
    expect(METHOD_VERSION).toBe("symmetry-span-gpcm-1");
    expect(SOURCE).toEqual({
      DOI: "10.57903/UJ/JXOPW3",
      VERSION: "1.1",
      ZIP: "Data_raw_Online-Lab.zip",
      ZIP_BYTES: 104064821,
      ZIP_MD5: "fdead33d945e4d6ea26946f411c42fbb",
      ZIP_SHA256: "9d1f5e80ad118c157b6eee506cafb9586f953d56ed71a0a0982bf2af1652d0fa",
      SHEET: "Inquisit Data",
      MEMBERS: {
        online: {
          NAME: "data in brief_raw data/ONLINE_SYMSPAN_raw.xlsx",
          BYTES: 20230309,
          SHA256: "37329a361dea257ffb7adee0292518165f58dc24e2c0959f333ef17de5263c04",
        },
        L1: {
          NAME: "data in brief_raw data/L1_SYMSPAN_raw.xlsx",
          BYTES: 8970245,
          SHA256: "7eb591f18215c6af632de6480c39c41db084435bdd47d4c4da6963f17ec31082",
        },
        L2: {
          NAME: "data in brief_raw data/L2_SYMSPAN_raw.xlsx",
          BYTES: 8924865,
          SHA256: "5b01dc99aec28f197a41e0c496e131217c12bca05237e042f2d70c784c4e91ca",
        },
      },
    });
    expect(DATASET).toEqual({
      ID: "ds-009",
      FILE: "symspan-trials.csv",
      SHA256: "8d38e03a0b285214b412e26fd129c201c60f3006e902dd852d218c724760adcf",
      COLUMNS: [
        "session",
        "subjectid",
        "trial",
        "setSize",
        "scoreCumulative",
        "scoreEvents",
        "judgmentsCorrect",
        "judgmentsLate",
        "deadlineMs",
      ],
      SESSIONS: ["online", "L1", "L2"],
      ROWS: { online: 6793, L1: 2496, L2: 2484 },
      IDS: { online: 565, L1: 208, L2: 207 },
      DESIGN_IDS: { online: 563, L1: 208, L2: 207 },
      SELECTED_IDS: { online: 534, L1: 199, L2: 190 },
    });
    expect(DESIGN).toEqual({ SET_SIZES: [2, 3, 4, 5], TRIALS_PER_SET_SIZE: 3 });
    expect(SELECTION).toEqual({ CALIBRATION_SESSION: "online", RETEST_SESSIONS: ["L1", "L2"], MIN_CORRECT: 36 });
    expect(SCORE).toEqual({ PRIMARY: "scoreCumulative", CROSS_CHECK: "scoreEvents" });
    expect(MODEL).toEqual({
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
    expect(SEEDS).toEqual({
      SEED: 132026,
      RESTART: "restart:",
      GOF: "gof:",
      NORM: "norm:",
      RETEST: "retest:",
      ONLINE_LAB: "online-lab:",
      OSPAN: "ospan:",
      CALIBRATION: "cal:",
      POWER: "power:",
    });
    expect(BOOTSTRAP).toEqual({
      GOF_REPLICATIONS: 1000,
      NORM_REPLICATIONS: 2000,
      RETEST_REPLICATIONS: 2000,
      ONLINE_LAB_REPLICATIONS: 2000,
      OSPAN_REPLICATIONS: 2000,
    });
    expect(CALIBRATION).toEqual({
      DATASETS: 200,
      REFITS: 99,
      ALPHA: 0.05,
      SE_FACTOR: 3,
      MAX_REJECT_SHARE: 0.096,
      POWER_DATASETS: 100,
      POWER_MIN_SHARE: 0.5,
      POWER_DESIGNS: ["A1", "A2"],
      A2_SHIFTED_OCCURRENCE: 3,
      A2_THRESHOLD_SHIFT: 1,
      A1_FIRST_SET_SIZES: [2, 3],
      A1_SECOND_SET_SIZES: [4, 5],
      A1_FACTOR_CORRELATION: 0.3,
    });
    expect(TABLE).toEqual({
      THETA_MIN: -4,
      THETA_MAX: 4,
      THETA_STEP: 0.1,
      TAIL: 0.025,
      MIN_COVERAGE: 0.95,
      BIAS_THETA: [-1, 0, 1],
      DECIMALS: 4,
    });
    expect(OUTPUT).toEqual({ DECIMALS: 4 });
    expect(CHECK).toEqual({
      PARAMETER_TOL: 1e-6,
      SE_TOL: 1e-4,
      NORM_TOL: 1e-4,
      CORRELATION_TOL: 1e-4,
      P_TOL: 0.002,
      TABLE_TOL: 1e-4,
    });
    expect(SCALE).toEqual({ MEAN: 100, SD: 15, ALLOWANCE: 0, REFERENCE_ID: "pl-young-adults", AGE_MIN: 18, AGE_MAX: 40 });
    expect(REPORT).toEqual({ A_MIN: 0.2, A_MAX: 5, B_MIN: -6, B_MAX: 6 });
    expect(CORRELATION).toEqual({ ESTIMATE: "eap", INTERVAL_LEVEL: 0.95, EXPECTED_SIGN: "positive" });
    expect(LINK).toEqual({
      DATASET: "ds-002",
      FILE: "Data_Base_WMC_Lab-Online.xlsx",
      SHEET: "Batch#2_ONLINE_BASE_V1_Bez_",
      ID_HEADER: "ID LAB",
      OSPAN_PARTIAL_HEADER: "ONLINE_OSPAN_totalcorrectletters",
      SYMSPAN_PARTIAL_HEADER: "ONLINE_SYMSPAN_totalcorrectsquares",
    });
    expect(PROCEDURE).toEqual({
      TRIAL_ORDER: "fixed",
      FIXED_ORDER: [2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5],
      SQUARES_DISTINCT: true,
      ALLOW_BLANK: true,
      RECALL_REPEATS: true,
      PROCESSING_LIMIT: { SD_MULTIPLIER: 2.5, SD: "sample", ROUNDING: "ms", MIN_MS: 1000, MAX_MS: 10000 },
      PROCESSING_MIN_ACCURACY: 0.85,
    });
    expect(STIMULUS).toEqual({
      GRID_ROWS: 4,
      GRID_COLS: 4,
      PATTERN_SIZE: 8,
      BLACK_PROBABILITY: 0.5,
      MIN_BLACK_HALF: 10,
      MAX_BLACK_HALF: 22,
      ASYM_PAIRS: [3, 4],
      SYMMETRIC_SHARE: 0.5,
      SQUARE_MS: 650,
      GAP_MS: 250,
    });
    expect(PRACTICE).toEqual({
      SQUARE_SET_SIZES: [2, 2, 3, 3],
      JUDGMENTS: 15,
      COMBINED_TRIALS: 3,
      COMBINED_SET_SIZE: 2,
      FEEDBACK: "practice",
    });
    for (const x of Object.values(GROUPS)) expect(deeplyFrozen(x)).toBe(true);
  });

  it("re-export the acceptance constants of src/core", () => {
    expect(ACCEPTANCE.A3).toEqual({ threshold: 0.7, direction: "min" });
    expect(MAX_FAILED_REFIT_SHARE).toBe(0.01);
    expect(ACCEPTANCE_DECIMALS).toBe(4);
  });

  it("equal the constants written in the research notes, one line each", () => {
    const text = notesSubsection("事前に決めた条件");
    const lines = [...text.matchAll(/^- `([A-Za-z0-9_.]+)` = /gm)].map((m) => m[1]);
    expect(new Set(lines).size).toBe(lines.length);
    expect(writtenConstants(text)).toEqual({
      METHOD_VERSION,
      ...Object.assign({}, ...Object.entries(GROUPS).map(([name, group]) => flatten(name, group))),
      ...flatten("ACCEPTANCE", ACCEPTANCE),
      MAX_FAILED_REFIT_SHARE,
      ACCEPTANCE_DECIMALS,
    });
  });

  it("agree with each other and with the method text", () => {
    // Grid: −6..6 in steps of 0.1; table nodes −4..4 in steps of 0.1 (81 nodes, 80 midpoints).
    expect((MODEL.GRID_MAX - MODEL.GRID_MIN) / (MODEL.GRID_POINTS - 1)).toBeCloseTo(0.1, 12);
    expect(Math.round((TABLE.THETA_MAX - TABLE.THETA_MIN) / TABLE.THETA_STEP) + 1).toBe(81);
    // The calibration bound is the pre-registered formula rounded to 3 decimals.
    const { ALPHA, SE_FACTOR, DATASETS } = CALIBRATION;
    const bound = ALPHA + SE_FACTOR * Math.sqrt((ALPHA * (1 - ALPHA)) / DATASETS);
    expect(Number(bound.toFixed(3))).toBe(CALIBRATION.MAX_REJECT_SHARE);
    // The two-factor design splits the set sizes in two; the shifted occurrence exists.
    expect([...CALIBRATION.A1_FIRST_SET_SIZES, ...CALIBRATION.A1_SECOND_SET_SIZES]).toEqual([...DESIGN.SET_SIZES]);
    expect(CALIBRATION.A2_SHIFTED_OCCURRENCE).toBeLessThanOrEqual(DESIGN.TRIALS_PER_SET_SIZE);
    // 12 trials, 66 pairs, 42 judgments, 18 unmerged parameters, 14,560 total vectors.
    const trials = DESIGN.SET_SIZES.length * DESIGN.TRIALS_PER_SET_SIZE;
    const judgments = DESIGN.SET_SIZES.reduce((s, k) => s + k, 0) * DESIGN.TRIALS_PER_SET_SIZE;
    expect(trials).toBe(12);
    expect((trials * (trials - 1)) / 2).toBe(66);
    expect(judgments).toBe(42);
    expect(DESIGN.SET_SIZES.length + DESIGN.SET_SIZES.reduce((s, k) => s + k, 0)).toBe(18);
    expect(DESIGN.SET_SIZES.reduce((p, k) => p * (DESIGN.TRIALS_PER_SET_SIZE * k + 1), 1)).toBe(14560);
    // The fixed order holds each set size three times.
    expect(PROCEDURE.FIXED_ORDER).toHaveLength(trials);
    for (const k of DESIGN.SET_SIZES) {
      expect(PROCEDURE.FIXED_ORDER.filter((x) => x === k)).toHaveLength(DESIGN.TRIALS_PER_SET_SIZE);
    }
    // The accuracy rule and the processing flag are the same figure: 36 of 42 is the smallest count at or above 85%.
    expect(SELECTION.MIN_CORRECT).toBe(Math.ceil(PROCEDURE.PROCESSING_MIN_ACCURACY * judgments - 1e-9));
    expect(SELECTION.MIN_CORRECT / judgments).toBeGreaterThanOrEqual(PROCEDURE.PROCESSING_MIN_ACCURACY);
    expect((SELECTION.MIN_CORRECT - 1) / judgments).toBeLessThan(PROCEDURE.PROCESSING_MIN_ACCURACY);
    // Counts: selected ⊆ design-complete ⊆ ids; rows of the calibration session.
    for (const s of DATASET.SESSIONS) {
      expect(DATASET.SELECTED_IDS[s]).toBeLessThanOrEqual(DATASET.DESIGN_IDS[s]);
      expect(DATASET.DESIGN_IDS[s]).toBeLessThanOrEqual(DATASET.IDS[s]);
    }
    expect([SELECTION.CALIBRATION_SESSION, ...SELECTION.RETEST_SESSIONS]).toEqual([...DATASET.SESSIONS]);
    expect(Object.keys(SOURCE.MEMBERS)).toEqual([...DATASET.SESSIONS]);
    expect(SCORE.PRIMARY).toBe(DATASET.COLUMNS[4]);
    expect(SCORE.CROSS_CHECK).toBe(DATASET.COLUMNS[5]);
    // Procedure constants within the loader's bounds.
    expect(PROCEDURE.PROCESSING_MIN_ACCURACY).toBeGreaterThanOrEqual(0.5);
    expect(PROCEDURE.PROCESSING_MIN_ACCURACY).toBeLessThanOrEqual(0.95);
    expect(PROCEDURE.PROCESSING_LIMIT.SD_MULTIPLIER).toBeGreaterThan(0);
    expect(PROCEDURE.PROCESSING_LIMIT.MIN_MS).toBeGreaterThan(0);
    expect(PROCEDURE.PROCESSING_LIMIT.MIN_MS).toBeLessThan(PROCEDURE.PROCESSING_LIMIT.MAX_MS);
    expect(PRACTICE.JUDGMENTS).toBeGreaterThanOrEqual(2);
    const half = (STIMULUS.PATTERN_SIZE * STIMULUS.PATTERN_SIZE) / 2;
    expect(half).toBe(32);
    expect(0 < STIMULUS.MIN_BLACK_HALF && STIMULUS.MIN_BLACK_HALF < STIMULUS.MAX_BLACK_HALF).toBe(true);
    expect(STIMULUS.MAX_BLACK_HALF).toBeLessThan(half);
    expect(STIMULUS.GRID_ROWS * STIMULUS.GRID_COLS).toBe(16);
    expect(SCALE.AGE_MIN).toBeLessThan(SCALE.AGE_MAX);
    // The functions the method names exist.
    expect(typeof rngFor(SEEDS.SEED, `${SEEDS.RESTART}0`)).toBe("function");
    expect(typeof fitMarginal).toBe("function");
    const method = notesSubsection("方法");
    for (const name of [
      "fitMarginal",
      "rngFor(SEEDS.SEED, salt)",
      "categoryOf",
      "`MODEL.MIN_CATEGORY_COUNT`",
      "`PROCEDURE.PROCESSING_LIMIT`",
      "`SELECTION.MIN_CORRECT`",
      "`CORRELATION.INTERVAL_LEVEL`",
      "`LINK.OSPAN_PARTIAL_HEADER`",
      "14,560",
    ]) {
      expect(method).toContain(name);
    }
  });
});
