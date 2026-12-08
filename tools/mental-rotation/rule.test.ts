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
  COMPLETED,
  DATASET,
  DESIGN,
  GATES,
  GENERATOR,
  LINK,
  MARGIN,
  MAX_FAILED_REFIT_SHARE,
  MAX_MATCHABLE_SHARE,
  METHOD_VERSION,
  MIN_CELL,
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
  TABLE,
  ZERO_VARIANCE,
} from "./rule.ts";

const SECTION = "## 心的回転課題のパラメータ推定（#13）";

/** A subsection of the #13 mental rotation section of the research notes. */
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
  LINK,
  SCORE,
  COMPLETED,
  GATES,
  MODEL,
  SEEDS,
  BOOTSTRAP,
  CALIBRATION,
  TABLE,
  MARGIN,
  OUTPUT,
  CHECK,
  SCALE,
  REPORT,
  ZERO_VARIANCE,
  PROCEDURE,
  PRACTICE,
  GENERATOR,
};

describe("pre-registered constants", () => {
  // A guard against accidental edits only: the rule is frozen by the commit
  // that added it, before any value was computed from the data.
  it("have the pre-registered literal values and are frozen", () => {
    expect(METHOD_VERSION).toBe("mental-rotation-gpcm-1");
    expect(SOURCE).toEqual({
      DOI: "10.23668/psycharchives.8110",
      RECORD: "https://psycharchives.org/en/item/633514a3-4cb9-4de4-9fdd-f6aa273ccf52",
      RETRIEVED: "2026-12-07",
      FILES: {
        codebook: {
          NAME: "Codebook.txt",
          BITSTREAM: "6e6df768-d4b8-487f-bc16-deeeffb54a42",
          BYTES: 2901,
          MD5: "a8f8c875acbdfa74f6ffe8d576681b1d",
          SHA256: "c38e93791829aa40c47f3cedb25f2d51466a54e5f6c4d9c96b583e3181752653",
        },
        processed: {
          NAME: "datasetFull.csv",
          BITSTREAM: "3356f907-813c-44cd-8bfc-bbeb50544c98",
          BYTES: 14943234,
          MD5: "7b8adeabe5055eb5823d83a77ae266bf",
          SHA256: "475be51843f63de4260602ac0d32a73170ba1fb9a185b0b77cb917efe5a97ab3",
        },
        men: {
          NAME: "men-anonymized.csv",
          BITSTREAM: "db06ae4f-698c-4d9d-88af-488dd911b1b3",
          BYTES: 3487095,
          MD5: "0994a28083431a977621082ee824efa9",
          SHA256: "79d435a13ee096c66174730d998be8803dce310dea7ed644ee521065d1229061",
        },
        women: {
          NAME: "women-anonymized.csv",
          BITSTREAM: "ed13a181-413e-4596-b3d7-1dc2a0c9ed47",
          BYTES: 3231376,
          MD5: "d6f74e6bd1e83fabe76e40ef05f01454",
          SHA256: "3d317aa1c19b7452793b6578155977118f11b52b4ee8737a3818b57756c1fc81",
        },
      },
    });
    expect(DATASET).toEqual({
      ID: "ds-010",
      SCORES: "mr-scores.csv",
      FIGURE_CELLS: "figure-cells.json",
      DESIGN_SUMMARY: "design-summary.json",
      SAMPLE_TOTALS: "sample-totals.json",
      GATE_RECORD: "gate-record.json",
      LINKAGE_GATE: "linkage-gate.json",
      CODEBOOK: "Codebook.txt",
      COLUMNS: ["score2Mixed", "score2Paired", "score8Mixed", "score8Paired", "selected"],
      IDS: 1250,
      NON_OUTLIERS: 861,
      SELECTED: 838,
    });
    expect(DESIGN).toEqual({
      CONDITIONS: ["2-mixed", "2-paired", "8-mixed", "8-paired"],
      BLOCKS: ["main1", "main2", "main3", "main4"],
      BLOCK_SECONDS: 180,
      ALTERNATIVES: [2, 8],
      TYPES: ["mixed", "paired"],
      TRIALS: { "2": 24, "8": 6 },
      CORRECT: { "2": 1, "8": 4 },
      BLOCK_MAX: 24,
      FIGURES: [2, 3, 4, 5, 6, 7, 8, 12, 13, 14, 15, 16],
      ANGLES: [0, 45, 90, 135, 180, 225, 270, 315],
    });
    expect(SELECTION).toEqual({ NON_OUTLIER: "FALSE", EXCLUDED_EXPERIENCE: "yes" });
    expect(LINK).toEqual({ KEY: "model-reaction-time-sets", AGREE: ["sex", "education", "experience"], MAX_UNMATCHED_RECORDS: 1 });
    expect(SCORE).toEqual({
      TRIAL: "correct-selections",
      OVER_SELECTED: 0,
      UNREACHED: 0,
      DEADLINE: "strictly-before",
      OPEN_AT_DEADLINE: "recorded-selections",
      BLOCK: "sum",
    });
    expect(COMPLETED).toEqual({ RULE: "selections-equal-correct" });
    expect(MIN_CELL).toBe(10);
    expect(MAX_MATCHABLE_SHARE).toBe(1);
    expect(GATES).toEqual({
      WOMEN: 421,
      MEN: 417,
      AGE_MEAN: 42.58,
      AGE_SD: 12.54,
      SAMPLE_DECIMALS: 2,
      AGE_MIN: 18,
      MAX_BOUND_SHARE: 0.5,
    });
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
      SEED: 132027,
      RESTART: "mrot:restart:",
      GOF: "mrot:gof:",
      NORM: "mrot:norm:",
      CALIBRATION: "mrot:cal:",
      POWER: "mrot:power:",
      FIGURES: "figures",
    });
    expect(BOOTSTRAP).toEqual({ GOF_REPLICATIONS: 1000, NORM_REPLICATIONS: 2000 });
    expect(CALIBRATION).toEqual({
      DATASETS: 200,
      REFITS: 99,
      ALPHA: 0.05,
      SE_FACTOR: 3,
      MAX_REJECT_SHARE: 0.096,
      POWER_DATASETS: 100,
      POWER_MIN_SHARE: 0.5,
      POWER_DESIGNS: ["A1", "A2"],
      A1_FIRST_BLOCKS: ["2-mixed", "2-paired"],
      A1_SECOND_BLOCKS: ["8-mixed", "8-paired"],
      A1_FACTOR_CORRELATION: 0.3,
      A2_CHI_SQUARE_DF: 4,
      SMALL_POWER_DATASETS: 20,
      SMALL_POWER_REFITS: 39,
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
    expect(MARGIN).toEqual({ SOURCE_FIGURES: 12, OWN_FIGURES: 12, POINTS: 41, SPAN_SD: 4 });
    expect(OUTPUT).toEqual({ DECIMALS: 4 });
    expect(CHECK).toEqual({ PARAMETER_TOL: 1e-6, SE_TOL: 1e-4, NORM_TOL: 1e-4, P_TOL: 0.002, TABLE_TOL: 1e-4 });
    expect(SCALE).toEqual({ MEAN: 100, SD: 15, ALLOWANCE: 0, REFERENCE_ID: "de-online-sample" });
    expect(REPORT).toEqual({ A_MIN: 0.2, A_MAX: 5, B_MIN: -6, B_MAX: 6 });
    expect(ZERO_VARIANCE).toEqual({ REAL: "stop", BOOTSTRAP: "failed-refit", POWER: "not-rejected" });
    expect(PROCEDURE).toEqual({
      ORDER_SCHEME: "observed-frequencies",
      ANGLE_SCHEME: "observed-frequencies",
      FIGURE_SCHEME: { "2": "each-twice", "8": "distinct" },
      SELECT_RULE: "confirm",
      ROTATION_AXIS: "vertical",
      LAYOUT: { TARGET: "left", ROWS_2: 1, ROWS_8: 2, PAIRS: "adjacent" },
      FLAG_MIN_ATTEMPTED_ACCURACY: 0.5,
    });
    expect(PRACTICE).toEqual({ TRIALS: 4, FEEDBACK: "selected-correct", TIMED: false });
    expect(GENERATOR).toEqual({ CUBES: 10, ARMS: 4, ARM_MIN: 2, ARM_MAX: 5, ARM_SUM: 13, COUNT: 12 });
    for (const x of Object.values(GROUPS)) expect(deeplyFrozen(x)).toBe(true);
  });

  it("re-export the acceptance constants of src/core/mental-rotation", () => {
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
      MIN_CELL,
      MAX_MATCHABLE_SHARE,
      ...flatten("ACCEPTANCE", ACCEPTANCE),
      MAX_FAILED_REFIT_SHARE,
      ACCEPTANCE_DECIMALS,
    });
  });

  it("agree with each other and with the method text", () => {
    // Grid −6..6 in steps of 0.1; table nodes −4..4 in steps of 0.1 (81 nodes, 80 midpoints).
    expect((MODEL.GRID_MAX - MODEL.GRID_MIN) / (MODEL.GRID_POINTS - 1)).toBeCloseTo(0.1, 12);
    expect(Math.round((TABLE.THETA_MAX - TABLE.THETA_MIN) / TABLE.THETA_STEP) + 1).toBe(81);
    // The calibration bound is the pre-registered formula rounded to 3 decimals.
    const { ALPHA, SE_FACTOR, DATASETS } = CALIBRATION;
    expect(Number((ALPHA + SE_FACTOR * Math.sqrt((ALPHA * (1 - ALPHA)) / DATASETS)).toFixed(3))).toBe(CALIBRATION.MAX_REJECT_SHARE);
    // The two-ability design splits the four blocks by their number of alternatives.
    expect([...CALIBRATION.A1_FIRST_BLOCKS, ...CALIBRATION.A1_SECOND_BLOCKS]).toEqual([...DESIGN.CONDITIONS]);
    // Conditions are alternatives × types; every block ranges 0..24 (24 × 1 or 6 × 4).
    expect(DESIGN.CONDITIONS).toEqual(DESIGN.ALTERNATIVES.flatMap((n) => DESIGN.TYPES.map((t) => `${n}-${t}`)));
    for (const n of ["2", "8"] as const) expect(DESIGN.TRIALS[n] * DESIGN.CORRECT[n]).toBe(DESIGN.BLOCK_MAX);
    for (const n of DESIGN.ALTERNATIVES) expect(DESIGN.CORRECT[String(n) as "2" | "8"]).toBe(n / 2);
    expect(DESIGN.BLOCKS).toHaveLength(DESIGN.CONDITIONS.length);
    // 25 categories per block before merging: at most 25⁴ score vectors.
    expect((DESIGN.BLOCK_MAX + 1) ** DESIGN.CONDITIONS.length).toBe(390625);
    // 60 trials, 4 blocks of 3 minutes, 12 figures, 8 angles in steps of 45°.
    expect(DESIGN.TRIALS["2"] * 2 + DESIGN.TRIALS["8"] * 2).toBe(60);
    expect(DESIGN.FIGURES).toHaveLength(12);
    expect(DESIGN.ANGLES).toEqual(Array.from({ length: 8 }, (_, i) => i * 45));
    // The selected persons are a subset of the non-outliers, which are a subset of the ids.
    expect(DATASET.SELECTED).toBeLessThanOrEqual(DATASET.NON_OUTLIERS);
    expect(DATASET.NON_OUTLIERS).toBeLessThanOrEqual(DATASET.IDS);
    expect(GATES.WOMEN + GATES.MEN).toBe(DATASET.SELECTED);
    expect(DATASET.COLUMNS).toHaveLength(DESIGN.CONDITIONS.length + 1);
    // Figures: 12 of the source and 12 of NORYTHIA's; four arms of 2..5 sharing three corners hold 10 cubes.
    expect(MARGIN.SOURCE_FIGURES).toBe(DESIGN.FIGURES.length);
    expect(MARGIN.OWN_FIGURES).toBe(GENERATOR.COUNT);
    expect(GENERATOR.ARM_SUM - (GENERATOR.ARMS - 1)).toBe(GENERATOR.CUBES);
    expect(GENERATOR.ARMS * GENERATOR.ARM_MIN).toBeLessThanOrEqual(GENERATOR.ARM_SUM);
    expect(GENERATOR.ARMS * GENERATOR.ARM_MAX).toBeGreaterThanOrEqual(GENERATOR.ARM_SUM);
    expect(MARGIN.POINTS % 2).toBe(1);
    // Practice: one trial per condition.
    expect(PRACTICE.TRIALS).toBe(DESIGN.CONDITIONS.length);
    // Limits within their ranges.
    expect(MAX_MATCHABLE_SHARE).toBeGreaterThan(0);
    expect(MAX_MATCHABLE_SHARE).toBeLessThanOrEqual(1);
    expect(GATES.MAX_BOUND_SHARE).toBe(0.5);
    expect(PROCEDURE.FLAG_MIN_ATTEMPTED_ACCURACY).toBe(0.5);
    // This task's own seed and salts: none equals the symmetry span's.
    // The symmetry span's values, read as text: importing its rule.ts is against the reuse rule.
    const spanRule = readFileSync(new URL("../symmetry-span/rule.ts", import.meta.url), "utf8");
    const spanSeeds = /export const SEEDS = Object\.freeze\(\{([^}]*)\}\)/.exec(spanRule)?.[1] ?? "";
    expect(spanSeeds).toContain("SEED: 132026");
    expect(SEEDS.SEED).not.toBe(132026);
    const spanSalts = [...spanSeeds.matchAll(/: "([^"]+)"/g)].map((m) => m[1]);
    expect(spanSalts.length).toBeGreaterThan(5);
    for (const salt of (Object.values(SEEDS) as unknown[]).filter((s): s is string => typeof s === "string")) {
      expect(spanSalts).not.toContain(salt);
    }
    // The functions the method names exist.
    expect(typeof rngFor(SEEDS.SEED, `${SEEDS.RESTART}0`)).toBe("function");
    expect(typeof fitMarginal).toBe("function");
    const method = notesSubsection("方法");
    for (const name of [
      "fitMarginal",
      "rngFor(SEEDS.SEED, salt)",
      "categoryOf",
      "`MODEL.MIN_CATEGORY_COUNT`",
      "`SCORE.DEADLINE`",
      "`COMPLETED`",
      "`ZERO_VARIANCE`",
      "`PROCEDURE.FLAG_MIN_ATTEMPTED_ACCURACY`",
      "390,625",
    ]) {
      expect(method).toContain(name);
    }
    const conditions = notesSubsection("事前に決めた条件");
    for (const id of ["G1", "G2", "G3", "G4", "G5", "G6", "G7", "G8", "H1", "H9", "A1", "A4"]) {
      expect(conditions).toContain(`| ${id} |`);
    }
  });
});
