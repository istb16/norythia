import { readFileSync } from "node:fs";
import { logLikelihood, makeGrid } from "../../src/core/irt/eap.ts";
import type { ScoredResponse } from "../../src/core/irt/types.ts";
import { readStats, toDifficulty } from "../items/dataset.ts";
import { EDUCATION_LEVELS, US_AGE_BANDS, type EducationLevel } from "./cps.ts";

/**
 * The MaRs-IB calibration sample (ds-004): trial responses and the reduced
 * metadata (`subject`, `age`, `education`). See ds-004/NOTICE.md.
 */
export const DATASET_DIR = new URL("../../docs/reference/datasets/ds-004/", import.meta.url);
export const DATASET_ID = "ds-004";
const MODEL_FILE = new URL("../../public/data/model.v1.json", import.meta.url);

export const TRIALS_PER_SUBJECT = 16;

const DATA_COLUMNS = [
  "subject",
  "trial",
  "item_set",
  "item_id",
  "item",
  "dimension",
  "test_form",
  "shape_set",
  "distractor",
  "choice",
  "accuracy",
  "rt",
  "minimum_resolution",
  "browser_interactions",
] as const;
const METADATA_COLUMNS = ["subject", "age", "education"] as const;

/** Calibration education values and their regression category; null is left out of the fit. */
export const EDUCATION_CATEGORY: Readonly<Record<string, EducationLevel | null>> = {
  "Less than high school": "highSchoolOrLess",
  "High school": "highSchoolOrLess",
  "Some college": "someCollege",
  "Associate degree": "associate",
  "Bachelor degree": "bachelor",
  "Master degree or higher": "graduate",
  "Rather not say": null,
};

export function educationCategory(value: string): EducationLevel | null {
  if (!Object.hasOwn(EDUCATION_CATEGORY, value)) throw new Error(`unknown education value "${value}"`);
  return EDUCATION_CATEGORY[value] ?? null;
}

export interface Trial {
  itemId: number;
  /** Raw cells; an empty string means no response was recorded. */
  choice: string;
  accuracy: string;
  rt: string;
  minimumResolution: string;
}

export interface Subject {
  subject: string;
  /** Self-reported age, or null when left empty. */
  age: number | null;
  education: string;
  trials: Trial[];
}

function lines(text: string): string[] {
  const out = text.replace(/\r\n/g, "\n").split("\n");
  if (out.at(-1) === "") out.pop();
  return out;
}

function table(text: string, separator: string, columns: readonly string[], name: string): string[][] {
  const [header, ...rows] = lines(text);
  if (header !== columns.join(separator)) throw new Error(`${name}: unexpected header ${header}`);
  return rows.map((line, i) => {
    const cells = line.split(separator);
    if (cells.length !== columns.length) throw new Error(`${name}: row ${i + 2} has ${cells.length} cells`);
    return cells;
  });
}

export interface MetadataRow {
  subject: string;
  age: number | null;
  education: string;
}

/** Parses `metadata-reduced.tsv`; an unknown education value or a bad age throws. */
export function parseMetadata(text: string): MetadataRow[] {
  return table(text, "\t", METADATA_COLUMNS, "metadata-reduced.tsv").map(([subject = "", age = "", education = ""]) => {
    educationCategory(education);
    if (!/^(?:\d{1,3})?$/.test(age)) throw new Error(`metadata: bad age "${age}" for ${subject}`);
    return { subject, age: age === "" ? null : Number(age), education };
  });
}

const ACCURACY_VALUES = new Set(["", "0.0", "1.0"]);
const RESOLUTION_VALUES = new Set(["0", "1"]);

/** Reads `data.csv` and `metadata-reduced.tsv`; each subject has exactly 16 trials and one metadata row. */
export function readCalibration(): Subject[] {
  const metadata = parseMetadata(readFileSync(new URL("metadata-reduced.tsv", DATASET_DIR), "utf8"));
  const bySubject = new Map(metadata.map((m) => [m.subject, m]));
  if (bySubject.size !== metadata.length) throw new Error("metadata: duplicate subjects");
  const rows = table(readFileSync(new URL("data.csv", DATASET_DIR), "utf8"), ",", DATA_COLUMNS, "data.csv");
  const subjects = new Map<string, Subject>();
  const col = (name: (typeof DATA_COLUMNS)[number]) => DATA_COLUMNS.indexOf(name);
  for (const cells of rows) {
    const id = cells[col("subject")] ?? "";
    let subject = subjects.get(id);
    if (!subject) {
      const meta = bySubject.get(id);
      if (!meta) throw new Error(`data.csv: subject ${id} has no metadata`);
      subject = { ...meta, trials: [] };
      subjects.set(id, subject);
    }
    const trial: Trial = {
      itemId: Number(cells[col("item_id")]),
      choice: cells[col("choice")] ?? "",
      accuracy: cells[col("accuracy")] ?? "",
      rt: cells[col("rt")] ?? "",
      minimumResolution: cells[col("minimum_resolution")] ?? "",
    };
    if (!Number.isInteger(trial.itemId)) throw new Error(`data.csv: bad item_id for ${id}`);
    if (!ACCURACY_VALUES.has(trial.accuracy)) throw new Error(`data.csv: bad accuracy "${trial.accuracy}"`);
    if (!RESOLUTION_VALUES.has(trial.minimumResolution)) {
      throw new Error(`data.csv: bad minimum_resolution "${trial.minimumResolution}"`);
    }
    subject.trials.push(trial);
  }
  for (const s of subjects.values()) {
    if (s.trials.length !== TRIALS_PER_SUBJECT) throw new Error(`data.csv: ${s.subject} has ${s.trials.length} trials`);
  }
  if (subjects.size !== metadata.length) throw new Error("metadata: subjects without trials");
  return [...subjects.values()];
}

// Screening (the paper's three exclusion rules, applied per subject over its 16 trials)

/** A response faster than this many seconds counts as rapid. */
export const RAPID_SECONDS = 3;
/** A subject with this many rapid trials or more is excluded. */
export const RAPID_LIMIT = 4;
/** A subject with this many trials without a response or more is excluded. */
export const MISSING_LIMIT = 4;

export interface ScreeningCounts {
  rapid: number;
  missing: number;
  smallWindow: number;
  union: number;
  kept: number;
}

/** The counts the screening must reproduce (Zorowitz et al., 2023: 1,501 analysed). */
export const EXPECTED_SCREENING: ScreeningCounts = { rapid: 70, missing: 8, smallWindow: 7, union: 83, kept: 1501 };

export function isRapid(s: Subject): boolean {
  return s.trials.filter((t) => t.rt !== "" && Number(t.rt) < RAPID_SECONDS).length >= RAPID_LIMIT;
}

export function isMissing(s: Subject): boolean {
  return s.trials.filter((t) => t.choice === "" || t.accuracy === "").length >= MISSING_LIMIT;
}

export function isSmallWindow(s: Subject): boolean {
  return s.trials.some((t) => t.minimumResolution === "0");
}

export function screeningCounts(subjects: readonly Subject[]): ScreeningCounts {
  const union = subjects.filter((s) => isRapid(s) || isMissing(s) || isSmallWindow(s)).length;
  return {
    rapid: subjects.filter(isRapid).length,
    missing: subjects.filter(isMissing).length,
    smallWindow: subjects.filter(isSmallWindow).length,
    union,
    kept: subjects.length - union,
  };
}

/** Applies the three rules. Throws unless the counts equal `expected`; there is no fallback. */
export function screen(
  subjects: readonly Subject[],
  expected: ScreeningCounts = EXPECTED_SCREENING,
): { kept: Subject[]; counts: ScreeningCounts } {
  const counts = screeningCounts(subjects);
  for (const key of Object.keys(expected) as (keyof ScreeningCounts)[]) {
    if (counts[key] !== expected[key]) {
      throw new Error(`screening: ${key} is ${counts[key]}, expected ${expected[key]}`);
    }
  }
  return { kept: subjects.filter((s) => !(isRapid(s) || isMissing(s) || isSmallWindow(s))), counts };
}

// Likelihoods

/** The θ grid of `public/data/model.v1.json`. */
export function modelGrid(): number[] {
  const model = JSON.parse(readFileSync(MODEL_FILE, "utf8")) as { quadrature: { min: number; max: number; points: number } };
  return makeGrid(model.quadrature);
}

/** A subject's 16 responses with the per-clone 3PL of ds-001 (a = α, b = β/α, c = γ). Empty counts as incorrect. */
export function scoredResponses(s: Subject, stats = readStats()): ScoredResponse[] {
  const byId = new Map(stats.map((r) => [r.itemId, r]));
  return s.trials.map((t) => {
    const item = byId.get(t.itemId);
    if (!item) throw new Error(`item ${t.itemId} not in ds-001`);
    return {
      itemId: String(t.itemId),
      a: item.alpha,
      b: toDifficulty(item.alpha, item.beta),
      c: item.gamma,
      correct: t.accuracy === "1.0",
    };
  });
}

/** Prior-free log-likelihood of each subject on `grid`, in subject order. */
export function subjectLogLikelihoods(grid: readonly number[], subjects: readonly Subject[]): number[][] {
  const stats = readStats();
  return subjects.map((s) => logLikelihood(grid, scoredResponses(s, stats)));
}

// Regression design

export const AGE_REFERENCE = US_AGE_BANDS[0]?.id;
export const EDUCATION_REFERENCE = EDUCATION_LEVELS[0];

export function ageBandFor(age: number | null): string | null {
  if (age === null) return null;
  const band = US_AGE_BANDS.find((b) => age >= b.ageMin && (b.ageMax === null || age <= b.ageMax));
  return band?.id ?? null;
}

/** Intercept, then one indicator per non-reference age band, then per non-reference education level. */
export function designRow(band: string, level: EducationLevel): number[] {
  if (!US_AGE_BANDS.some((b) => b.id === band)) throw new Error(`unknown age band ${band}`);
  return [
    1,
    ...US_AGE_BANDS.slice(1).map((b) => (b.id === band ? 1 : 0)),
    ...EDUCATION_LEVELS.slice(1).map((l) => (l === level ? 1 : 0)),
  ];
}

/**
 * Design rows for the subjects with a known age band and education category,
 * and their indices into `subjects`. Subjects with no age or "Rather not say"
 * are left out of the regression.
 */
export function regressionDesign(subjects: readonly Subject[]): { index: number[]; design: number[][] } {
  const index: number[] = [];
  const design: number[][] = [];
  subjects.forEach((s, i) => {
    const band = ageBandFor(s.age);
    const level = educationCategory(s.education);
    if (band === null || level === null) return;
    index.push(i);
    design.push(designRow(band, level));
  });
  return { index, design };
}
