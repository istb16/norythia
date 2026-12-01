import { readFileSync } from "node:fs";
import { parseMetadata } from "../norms/calibration.ts";
import { compareRules, itemTuples, MISSING_LIMIT, parseCsv, RAPID_LIMIT, RAPID_SECONDS, validateRows } from "./reduce.ts";
import { RULE } from "./rule.ts";
import {
  COMMITTED_FILE,
  FORM_COLUMN,
  MARS_TRIALS,
  RPM_TRIALS,
  RULE_COLUMNS,
  SAMPLES,
  SEPARATOR,
  committedColumns,
  type Kind,
  type RuleColumn,
  type Sample,
} from "./schema.ts";
import { detectable, zNeeded } from "./stats.ts";

/**
 * The MaRs-IB validation study (ds-007), read from the committed files. This
 * module computes integrity checks, exclusion membership, coverage and counts
 * only; it computes no accuracy, ability or correlation.
 */
export const DATASET_DIR = new URL("../../docs/reference/datasets/ds-007/", import.meta.url);
export const DATASET_ID = "ds-007";

export function committedPath(sample: Sample, kind: Kind): URL {
  return new URL(`${sample}/${COMMITTED_FILE[kind]}`, DATASET_DIR);
}

/** The committed table, header first; every cell is checked against its rule. */
export function readCommittedRows(sample: Sample, kind: Kind, tuples = itemTuples()): string[][] {
  const rows = parseCsv(readFileSync(committedPath(sample, kind), "utf8"), SEPARATOR[kind]);
  validateRows(sample, kind, rows, committedColumns(sample, kind), tuples);
  return rows;
}

export interface MarsTrial {
  trial: number;
  /** Value of `short_form` / `long_form`. */
  form: string;
  itemId: number;
  template: number;
  distractor: "md" | "pd";
  /** Raw cells; an empty `accuracy` or `rt` means no response was recorded. */
  accuracy: string;
  rt: string;
  allLoaded: string;
}

export interface RavenTrial {
  trial: number;
  stimulus: string;
  accuracy: string;
}

export interface Participant {
  subject: string;
  sample: Sample;
  /** The eight rule columns and `reject` of `reject.csv`. */
  reject: Readonly<Record<RuleColumn | "reject", number>>;
  age: number | null;
  /** Null when the participant has no row in `metadata-reduced.tsv`. */
  education: string | null;
  mars: MarsTrial[];
  rpm: RavenTrial[];
}

function records(rows: readonly (readonly string[])[]): Record<string, string>[] {
  const [header = [], ...body] = rows;
  return body.map((cells) => Object.fromEntries(header.map((c, i) => [c, cells[i] ?? ""])));
}

/** Every recruited participant of a sample (one per `reject.csv` row), joined with the other files. */
export function readSample(sample: Sample): Participant[] {
  const tuples = itemTuples();
  const metadata = new Map(
    parseMetadata(readFileSync(committedPath(sample, "metadata"), "utf8")).map((m) => [m.subject, m]),
  );
  readCommittedRows(sample, "metadata", tuples);
  const participants = new Map<string, Participant>();
  for (const r of records(readCommittedRows(sample, "reject", tuples))) {
    const meta = metadata.get(r.subject ?? "");
    participants.set(r.subject ?? "", {
      subject: r.subject ?? "",
      sample,
      reject: Object.fromEntries([...RULE_COLUMNS, "reject"].map((c) => [c, Number(r[c])])) as Participant["reject"],
      age: meta?.age ?? null,
      education: meta?.education ?? null,
      mars: [],
      rpm: [],
    });
  }
  const get = (subject: string, file: string) => {
    const p = participants.get(subject);
    if (!p) throw new Error(`${sample}/${file}: subject not in reject.csv`);
    return p;
  };
  for (const subject of metadata.keys()) get(subject, "metadata-reduced.tsv");
  for (const r of records(readCommittedRows(sample, "mars", tuples))) {
    get(r.subject ?? "", "mars.csv").mars.push({
      trial: Number(r.trial),
      form: r[FORM_COLUMN[sample]] ?? "",
      itemId: Number(r.item_id),
      template: Number(r.item),
      distractor: r.distractor === "pd" ? "pd" : "md",
      accuracy: r.accuracy ?? "",
      rt: r.rt ?? "",
      allLoaded: r.all_loaded ?? "",
    });
  }
  for (const r of records(readCommittedRows(sample, "rpm", tuples))) {
    get(r.subject ?? "", "rpm-reduced.csv").rpm.push({
      trial: Number(r.trial),
      stimulus: r.stimulus ?? "",
      accuracy: r.accuracy ?? "",
    });
  }
  return [...participants.values()];
}

// Analysed sample (Q7: reject.csv is the authority)

export interface SampleCounts {
  recruited: number;
  rejected: number;
  kept: number;
}

/** The counts the sample must reproduce: 347 + 360 recruited, 300 + 300 analysed (Zorowitz et al., 2023). */
export const EXPECTED_COUNTS: Readonly<Record<Sample, SampleCounts>> = {
  shortform: { recruited: 347, rejected: 47, kept: 300 },
  longform: { recruited: 360, rejected: 60, kept: 300 },
};
/** Analysed participants over both samples in the paper. */
export const PAPER_ANALYSED = 600;

export function sampleCounts(participants: readonly Participant[]): SampleCounts {
  const kept = participants.filter((p) => p.reject.reject === 0).length;
  return { recruited: participants.length, rejected: participants.length - kept, kept };
}

/**
 * The analysed participants: `reject` is 0 in `reject.csv`. Throws unless the
 * counts equal `expected` and every analysed participant has the full MaRs-IB
 * and Raven trials and a metadata row.
 */
export function analysedSample(
  sample: Sample,
  expected: SampleCounts = EXPECTED_COUNTS[sample],
  participants: readonly Participant[] = readSample(sample),
): Participant[] {
  const counts = sampleCounts(participants);
  for (const key of Object.keys(expected) as (keyof SampleCounts)[]) {
    if (counts[key] !== expected[key]) throw new Error(`${sample}: ${key} is ${counts[key]}, expected ${expected[key]}`);
  }
  const kept = participants.filter((p) => p.reject.reject === 0);
  for (const p of kept) {
    if (p.mars.length !== MARS_TRIALS[sample] || p.rpm.length !== RPM_TRIALS || p.education === null) {
      throw new Error(`${sample}: an analysed participant lacks trials or metadata`);
    }
  }
  return kept;
}

// Exclusions

export interface ExclusionSummary {
  /** Participants with each rule set. */
  perRule: Record<RuleColumn, number>;
  /** Participants per combination of rules set (`a+b`, in file order); `(none)` for kept. */
  patterns: Record<string, number>;
  union: number;
}

export function exclusionSummary(participants: readonly Participant[]): ExclusionSummary {
  const perRule = Object.fromEntries(
    RULE_COLUMNS.map((c) => [c, participants.filter((p) => p.reject[c] !== 0).length]),
  ) as Record<RuleColumn, number>;
  const patterns: Record<string, number> = {};
  for (const p of participants) {
    const key = RULE_COLUMNS.filter((c) => p.reject[c] !== 0).join("+") || "(none)";
    patterns[key] = (patterns[key] ?? 0) + 1;
  }
  const sorted = Object.fromEntries(Object.entries(patterns).sort(([a], [b]) => a.localeCompare(b)));
  return { perRule, patterns: sorted, union: participants.filter((p) => RULE_COLUMNS.some((c) => p.reject[c] !== 0)).length };
}

export const MARS_RULES = ["mars_load", "mars_missing", "mars_rapid"] as const;

/**
 * The three MaRs-IB rules re-derived from the committed `mars.csv` with the
 * upstream notebook's formulas (a participant without MaRs-IB rows is caught
 * by none), compared with `reject.csv` participant by participant.
 */
export function rederivedExclusions(sample: Sample, participants: readonly Participant[] = readSample(sample)) {
  const bySubject = new Map(participants.map((p) => [p.subject, p]));
  const trials = (s: string) => bySubject.get(s)?.mars ?? [];
  const rules: Record<(typeof MARS_RULES)[number], (s: string) => boolean> = {
    mars_load: (s) => trials(s).length > 0 && trials(s).filter((t) => t.allLoaded === "1").length < MARS_TRIALS[sample],
    mars_missing: (s) => trials(s).filter((t) => t.accuracy === "").length >= MISSING_LIMIT,
    mars_rapid: (s) => trials(s).filter((t) => t.rt !== "" && Number(t.rt) < RAPID_SECONDS).length >= RAPID_LIMIT,
  };
  const rows = [
    ["subject", ...RULE_COLUMNS, "reject"],
    ...participants.map((p) => [p.subject, ...RULE_COLUMNS.map((c) => String(p.reject[c])), String(p.reject.reject)]),
  ];
  return MARS_RULES.map((rule) => compareRules(rule, rows, rules[rule]));
}

// Counts that need no accuracy

export interface MissingCounts {
  /** Analysed MaRs-IB trials with an empty `accuracy`. */
  marsEmptyAccuracy: number;
  /** Analysed Raven trials with an empty `accuracy`. */
  ravenEmptyAccuracy: number;
  /** Analysed MaRs-IB trials with `all_loaded` = 0. */
  marsNotLoaded: number;
}

export function missingCounts(kept: readonly Participant[]): MissingCounts {
  const mars = kept.flatMap((p) => p.mars);
  return {
    marsEmptyAccuracy: mars.filter((t) => t.accuracy === "").length,
    ravenEmptyAccuracy: kept.flatMap((p) => p.rpm).filter((t) => t.accuracy === "").length,
    marsNotLoaded: mars.filter((t) => t.allLoaded === "0").length,
  };
}

export interface CellCounts {
  persons: number;
  cells: number;
  /** Age × education cells holding exactly one person. */
  ones: number;
  /** Cells holding fewer than five people. */
  underFive: number;
}

/** Age × education cells (an empty age is its own value), reported without suppression. */
export function ageEducationCells(rows: readonly { age: number | null; education: string | null }[]): CellCounts {
  const cells = new Map<string, number>();
  for (const r of rows) {
    const key = `${r.age ?? ""}|${r.education ?? ""}`;
    cells.set(key, (cells.get(key) ?? 0) + 1);
  }
  const sizes = [...cells.values()];
  return {
    persons: rows.length,
    cells: sizes.length,
    ones: sizes.filter((n) => n === 1).length,
    underFive: sizes.filter((n) => n < 5).length,
  };
}

// Coverage of the drift rule's units

export interface Unit {
  id: string;
  /** Analysed person-trials of the unit, over both samples. */
  n: number;
  /** n ≥ RULE.MIN_RESPONSES. */
  tested: boolean;
}

export interface Coverage {
  /** Family A: one unit per `item_id`. */
  familyA: Unit[];
  /** Family B: one unit per template × distractor (`<template>-<md|pd>`). */
  familyB: Unit[];
}

function units(keys: readonly string[], order: (id: string) => number[]): Unit[] {
  const counts = new Map<string, number>();
  for (const k of keys) counts.set(k, (counts.get(k) ?? 0) + 1);
  const cmp = (a: string, b: string) => {
    const [x, y] = [order(a), order(b)];
    for (let i = 0; i < Math.max(x.length, y.length); i++) {
      const d = (x[i] ?? 0) - (y[i] ?? 0);
      if (d !== 0) return d;
    }
    return 0;
  };
  return [...counts.entries()]
    .sort(([a], [b]) => cmp(a, b))
    .map(([id, n]) => ({ id, n, tested: n >= RULE.MIN_RESPONSES }));
}

/** The units of both families and their analysed n, from `item_id` and `reject` only. */
export function coverage(kept: readonly Participant[] = SAMPLES.flatMap((s) => analysedSample(s))): Coverage {
  const trials = kept.flatMap((p) => p.mars);
  return {
    familyA: units(
      trials.map((t) => String(t.itemId)),
      (id) => [Number(id)],
    ),
    familyB: units(
      trials.map((t) => `${t.template}-${t.distractor}`),
      (id) => {
        const [template = "", type = ""] = id.split("-");
        return [Number(template), type === "md" ? 0 : 1];
      },
    ),
  };
}

export interface DetectabilityRow {
  family: "A" | "B";
  q: number;
  k: number;
  /** Tested units (the family's m). */
  m: number;
  z: number;
  /** Smallest rejectable |D| at the smallest, median and largest n of the tested units. */
  atMin: number;
  atMedian: number;
  atMax: number;
  nMin: number;
  nMedian: number;
  nMax: number;
}

function median(xs: readonly number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? (s[mid] as number) : ((s[mid - 1] as number) + (s[mid] as number)) / 2;
}

/** The detectability table of the notes, at the actual m and per-unit n. */
export function detectabilityTable(
  cov: Coverage,
  qs: readonly number[] = [0.05, RULE.FDR_Q],
  ks: readonly number[] = [1, 5, 10],
): DetectabilityRow[] {
  const out: DetectabilityRow[] = [];
  for (const [family, list] of [
    ["A", cov.familyA],
    ["B", cov.familyB],
  ] as const) {
    const ns = list.filter((u) => u.tested).map((u) => u.n);
    const m = ns.length;
    const [nMin, nMedian, nMax] = [Math.min(...ns), median(ns), Math.max(...ns)];
    for (const q of qs) {
      for (const k of ks) {
        out.push({
          family,
          q,
          k,
          m,
          z: zNeeded(m, q, k),
          atMin: detectable(nMin, m, q, k),
          atMedian: detectable(nMedian, m, q, k),
          atMax: detectable(nMax, m, q, k),
          nMin,
          nMedian,
          nMax,
        });
      }
    }
  }
  return out;
}
