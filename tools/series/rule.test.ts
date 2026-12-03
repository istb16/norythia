import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { coverageFloor, VALIDATION_THETA } from "../correction/validate.ts";
import { readWeights } from "./dataset.ts";
import { AMBIGUITY, BANK, COMMON, GEN_RULE_VERSION, MODELS, SUBSEQUENCES, WRONG_OPTIONS } from "./gen-rule.ts";
import { FROZEN_FILES, frozenFilesHash } from "./prereg.ts";
import {
  CAP_SCENARIO,
  CORRECTION,
  CRITERIA,
  D1,
  D2_TOLERANCE,
  FORM,
  METHOD_VERSION,
  NORM,
  PRACTICE_MODELS,
  PREDICTION,
  REML,
  SCALE,
  SCORED_MODELS,
  SEEDS,
  SOURCE,
  VALIDATION,
} from "./rule.ts";

function readRoot(path: string): string {
  return readFileSync(new URL(`../../${path}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
}

/** The #13 section of the research notes, or one of its subsections. */
function notes(subsection?: string): string {
  const section = readRoot("docs/reference/research-notes.md")
    .split(/^## /m)
    .find((s) => s.startsWith("数列の課題（#13）"));
  if (!section) throw new Error("research notes: #13 series section not found");
  if (subsection === undefined) return section;
  const sub = section.split(/^### /m).find((s) => s.startsWith(subsection));
  if (!sub) throw new Error(`research notes: ${subsection} not found`);
  return sub;
}

function deeplyFrozen(x: unknown): boolean {
  if (typeof x !== "object" || x === null) return true;
  return Object.isFrozen(x) && Object.values(x).every(deeplyFrozen);
}

type Written = number | string | number[];

/** `- \`NAME\` = value` lines: a number, a comma-separated list of numbers, or a bare word. */
function writtenConstants(text: string): Record<string, Written> {
  const out: Record<string, Written> = {};
  for (const m of text.matchAll(/^- `([A-Za-z0-9_.-]+)` = (.+)$/gm)) {
    const raw = (m[2] ?? "").trim();
    // A range is written `min..max`, so it can never be read as a two-number list.
    if (/^-?[0-9.]+\.\.-?[0-9.]+$/.test(raw)) {
      out[m[1] ?? ""] = raw;
      continue;
    }
    const parts = raw.split(", ");
    const numeric = parts.every((p) => /^-?[0-9.]+(?:e-?[0-9]+)?$/.test(p));
    out[m[1] ?? ""] = !numeric ? raw : parts.length > 1 || raw.includes(",") ? parts.map(Number) : Number(raw);
  }
  return out;
}

/** Scalar and list constants of a frozen object, keyed `PREFIX.NAME`. */
function flatten(prefix: string, obj: object): Record<string, Written> {
  const out: Record<string, Written> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (typeof v === "number" || typeof v === "string") out[`${prefix}.${k}`] = v;
    else if (Array.isArray(v) && v.every((x) => typeof x === "number")) out[`${prefix}.${k}`] = [...v];
  }
  return out;
}

function isRange(v: unknown): v is { min: number; max: number } {
  return typeof v === "object" && v !== null && !Array.isArray(v) && "min" in v && "max" in v;
}

/**
 * Everything a generator-spec object states: numbers, words, `Range` objects as
 * `min..max`, lists (words joined with ", ") and nested objects. With
 * `numericOnly`, only numbers, ranges and number lists, and not the shown and
 * blank counts (the domain table covers those).
 */
function flattenSpec(prefix: string, obj: object, numericOnly = false): Record<string, Written> {
  const out: Record<string, Written> = {};
  for (const [k, v] of Object.entries(obj)) {
    const key = `${prefix}.${k}`;
    if (numericOnly && (k === "shown" || k === "blanks")) continue;
    if (typeof v === "number" || (!numericOnly && typeof v === "string")) out[key] = v;
    else if (isRange(v)) out[key] = `${v.min}..${v.max}`;
    else if (Array.isArray(v) && v.every((x) => typeof x === "number")) out[key] = [...v];
    else if (!numericOnly && Array.isArray(v) && v.every((x) => typeof x === "string")) out[key] = v.join(", ");
    else if (!Array.isArray(v) && typeof v === "object" && v !== null) Object.assign(out, flattenSpec(key, v, numericOnly));
  }
  return out;
}

const RULE_GROUPS = { SOURCE, SCALE, REML, PREDICTION, FORM, CAP_SCENARIO, CORRECTION, VALIDATION, SEEDS, NORM, D1, CRITERIA };

describe("pre-registered method (rule.ts)", () => {
  // A guard against accidental edits only: the rule is frozen by the commit
  // that added it, before any simulated value existed, and by the hash below.
  it("has the pre-registered literal values and is frozen", () => {
    expect(METHOD_VERSION).toBe("series-1");
    expect(SCORED_MODELS).toEqual([3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
    expect(PRACTICE_MODELS).toEqual([1, 2]);
    expect(SOURCE).toEqual({
      MODEL: "lltm_e",
      CONSTANT: 5.32,
      AOS: 0.37,
      PS: -1.83,
      CF: -2.25,
      NPCP: -3.09,
      PCP: -4.28,
      PERSON_VARIANCE: 1.67,
    });
    expect(FORM).toEqual({ LADDER: [2, 3, 4, 5, 6], BANK_PER_MODEL: 12, CAP_MINUTES: 90 });
    expect(SEEDS).toEqual({ TABLE: 1320181, VALIDATION: 1320182, BANK: 1320183 });
    expect(CRITERIA.P1_RELIABILITY).toBe(0.809);
    expect(D2_TOLERANCE).toBe(0.02);
    for (const x of [SCORED_MODELS, PRACTICE_MODELS, ...Object.values(RULE_GROUPS)]) {
      expect(deeplyFrozen(x)).toBe(true);
    }
  });

  it("equals the constants written in the research notes", () => {
    const written = writtenConstants(notes("事前に決めた条件"));
    const expected: Record<string, Written> = {
      ...Object.fromEntries(Object.entries(RULE_GROUPS).flatMap(([name, obj]) => Object.entries(flatten(name, obj)))),
      D2_TOLERANCE,
      ...flatten("COMMON", COMMON),
      ...flatten("BANK", BANK),
      ...flattenSpec("AMBIGUITY", AMBIGUITY),
      ...flattenSpec("WRONG_OPTIONS", WRONG_OPTIONS),
      ...Object.fromEntries(
        Object.entries(MODELS).flatMap(([m, spec]) => Object.entries(flattenSpec(`MODELS.${m}`, spec, true))),
      ),
    };
    expect(written).toEqual(expected);
    expect(notes()).toContain(`方法の版は \`${METHOD_VERSION}\``);
    expect(notes()).toContain(`生成器の仕様の版は \`${GEN_RULE_VERSION}\``);
  });

  it("names the source column of ds-008 with the weights it prints", () => {
    const w = readWeights()[SOURCE.MODEL as "lltm_e"];
    expect({
      CONSTANT: w.constant,
      AOS: w.operators.AOS,
      PS: w.operators.PS,
      CF: w.operators.CF,
      NPCP: w.operators.NPCP,
      PCP: w.operators.PCP,
      PERSON_VARIANCE: w.personVariance,
    }).toEqual(Object.fromEntries(Object.entries(SOURCE).filter(([k]) => k !== "MODEL")));
    expect(Math.sqrt(w.itemVariance ?? NaN)).toBeCloseTo(PREDICTION.ALT_ITEM_SD, 2);
  });

  it("reuses the shipped grid, prior and the #38 validation θ and coverage floor", () => {
    const model = JSON.parse(readRoot("public/data/model.v1.json")) as {
      quadrature: { min: number; max: number; points: number };
    };
    expect([SCALE.GRID_MIN, SCALE.GRID_MAX, SCALE.GRID_POINTS]).toEqual([
      model.quadrature.min,
      model.quadrature.max,
      model.quadrature.points,
    ]);
    expect(VALIDATION.FIXED_THETA).toEqual([...VALIDATION_THETA]);
    expect(CRITERIA.P2_COVERAGE).toBe(
      Number(coverageFloor(VALIDATION.FIXED_REPLICATIONS, CORRECTION.REPLICATIONS).toFixed(4)),
    );
  });

  it("keeps the per-item budgets of the notes consistent with the cap", () => {
    // The notes round the cap divided by n = 11·k to the nearest second.
    const rounded = FORM.LADDER.map((k) => Math.round((FORM.CAP_MINUTES * 60) / (11 * k)));
    expect(notes("方法")).toContain(`${rounded.join("、")} 秒`);
  });
});

describe("pre-registered generator specification (gen-rule.ts)", () => {
  it("is frozen and covers every item model", () => {
    for (const x of [COMMON, BANK, MODELS, SUBSEQUENCES, AMBIGUITY, WRONG_OPTIONS]) {
      expect(deeplyFrozen(x)).toBe(true);
    }
    expect(Object.keys(MODELS).map(Number)).toEqual([...PRACTICE_MODELS, ...SCORED_MODELS]);
    expect(BANK.PER_MODEL).toBe(FORM.BANK_PER_MODEL);
    expect(BANK.OPTIONS * BANK.POSITION_REPEATS).toBe(BANK.PER_MODEL);
  });

  it("has the shown and blank counts of the domain table in the notes", () => {
    const rows = [...notes("事前に決めた条件").matchAll(/^\| (\d+) \| [^|]+ \| [^|]+ \| (\d+) \/ (\d+) \|$/gm)];
    expect(rows.map((m) => Number(m[1]))).toEqual(Object.keys(MODELS).map(Number));
    for (const m of rows) {
      const spec = MODELS[Number(m[1]) as keyof typeof MODELS];
      expect([spec.shown, spec.blanks], `model ${m[1]}`).toEqual([Number(m[2]), Number(m[3])]);
    }
  });

  it("asks for the last one or two terms and has room for the shown sub-sequences", () => {
    for (const spec of Object.values(MODELS)) {
      expect([1, 2]).toContain(spec.blanks);
      if (spec.rule === "interleaved") expect(spec.shown % 2).toBe(0);
    }
  });
});

describe("frozen-files hash (prereg.ts)", () => {
  it("lists rule.ts, gen-rule.ts and the five ds-008 CSV files", () => {
    expect(FROZEN_FILES).toEqual([
      "tools/series/rule.ts",
      "tools/series/gen-rule.ts",
      "docs/reference/datasets/ds-008/item-models.csv",
      "docs/reference/datasets/ds-008/sample.csv",
      "docs/reference/datasets/ds-008/q-matrix.csv",
      "docs/reference/datasets/ds-008/lltm-weights.csv",
      "docs/reference/datasets/ds-008/item-difficulties.csv",
    ]);
  });

  it("equals the hash line in the research notes", () => {
    const lines = [...notes().matchAll(/^凍結したファイルのハッシュ: `([0-9a-f]{64})`$/gm)];
    expect(lines).toHaveLength(1);
    expect(frozenFilesHash()).toBe(lines[0]?.[1]);
  });

  it("ignores CRLF but changes with one byte of any frozen file", () => {
    const read = (p: string) => readRoot(p);
    const base = frozenFilesHash(read);
    expect(frozenFilesHash((p) => read(p).replace(/\n/g, "\r\n"))).toBe(base);
    for (const target of FROZEN_FILES) {
      expect(frozenFilesHash((p) => (p === target ? `${read(p)} ` : read(p))), target).not.toBe(base);
    }
  });
});
