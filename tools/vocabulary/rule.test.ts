import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { markdownSection } from "../markdown-section.ts";
import {
  ACCEPTANCE,
  ACCEPTANCE_DECIMALS,
  BOOTSTRAP,
  CALIBRATION,
  CHECK,
  DATASET,
  GATES,
  ITEMS,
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
  SOURCE,
  TABLE,
  ZERO_VARIANCE,
} from "./rule.ts";

const SECTION = "## 語彙の課題のパラメータ推定（#13）";

/** A subsection of the #13 vocabulary section of the research notes. */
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
  ITEMS,
  SCORE,
  GATES,
  MODEL,
  SEEDS,
  BOOTSTRAP,
  CALIBRATION,
  TABLE,
  OUTPUT,
  CHECK,
  SCALE,
  REPORT,
  ZERO_VARIANCE,
  PROCEDURE,
  PRACTICE,
  ACCEPTANCE,
};

function allConstants(): Record<string, Written> {
  return Object.assign(
    { METHOD_VERSION, MAX_FAILED_REFIT_SHARE, ACCEPTANCE_DECIMALS },
    ...Object.entries(GROUPS).map(([name, value]) => flatten(name, value)),
  );
}

describe("pre-registered constants of the vocabulary task", () => {
  it("are deeply frozen", () => {
    for (const value of Object.values(GROUPS)) expect(deeplyFrozen(value)).toBe(true);
  });

  it("are written, one by one and with the same values, in 事前に決めた条件", () => {
    // Single-element lists are written as one value, and list elements that
    // look like numbers are read as numbers, so compare them as such.
    const numeric = (x: number | string) => (typeof x === "string" && /^-?[0-9.]+$/.test(x) ? Number(x) : x);
    const expected = Object.fromEntries(
      Object.entries(allConstants()).map(([k, v]) => [k, Array.isArray(v) ? (v.length === 1 ? v[0] : v.map(numeric)) : v]),
    );
    const written = writtenConstants(notesSubsection("事前に決めた条件"));
    expect(written).toEqual(expected);
  });

  it("keep the 30 scored items distinct from the attention items and the practice inside them", () => {
    expect(ITEMS.TARGETS).toHaveLength(30);
    expect(new Set(ITEMS.TARGETS).size).toBe(30);
    expect(ITEMS.ATTENTION.some((t) => ITEMS.TARGETS.includes(t))).toBe(false);
    expect(PRACTICE.TARGETS.every((t) => ITEMS.ATTENTION.includes(t))).toBe(true);
    expect(ITEMS.EXP1_MISSING.every((t) => ITEMS.TARGETS.includes(t))).toBe(true);
    expect(SCALE.NORM_SAMPLES).toEqual([MODEL.FREE_SAMPLE, MODEL.REFERENCE_SAMPLE].sort());
  });

  it("derive the calibration reject share from alpha, the SE factor and the datasets", () => {
    const { ALPHA, SE_FACTOR, DATASETS } = CALIBRATION;
    const share = ALPHA + SE_FACTOR * Math.sqrt((ALPHA * (1 - ALPHA)) / DATASETS);
    expect(Math.round(share * 1000) / 1000).toBe(CALIBRATION.MAX_REJECT_SHARE);
  });
});
