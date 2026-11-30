import { readFileSync } from "node:fs";
import type { DistractorType, ElementCodes } from "../../src/core/data/schemas.ts";

/**
 * MaRs-IB structures and item parameters (ds-001). The files are read as they
 * were downloaded; see `NOTICE.md` in the same folder for source and licence.
 */
export const DATASET_DIR = new URL("../../docs/reference/datasets/ds-001/", import.meta.url);

export const DATASET_ID = "ds-001";
/** Zorowitz et al. (2023), the calibration the parameters come from. */
export const PARAMETER_DOI = "10.3758/s13428-023-02067-8";

export const TEMPLATE_COUNT = 64;
/** Rows per template: 3 shape sets × 2 distractor types. */
export const CLONES_PER_TEMPLATE = 6;
export const GUESSING = 0.25;

const ELEMENT_COLUMNS = ["color", "shape", "pos_tri", "pos_row", "pos_col", "size"] as const;
const ELEMENT_SLOTS = [1, 2, 3, 4] as const;

const FEATURE_COLUMNS = [
  "item_id",
  "item",
  "dimension",
  "shape_set",
  "shape_subset",
  "distractor",
  "n_features",
  ...ELEMENT_SLOTS.flatMap((k) => ELEMENT_COLUMNS.map((c) => `f${k}_${c}`)),
];

const STATS_COLUMNS = [
  "item_id",
  "item",
  "n_elements",
  "n_rules",
  "distractor",
  "shape_set",
  "beta",
  "alpha",
  "gamma",
];

/**
 * Difficulty on NORYTHIA's a(θ − b) scale from the dataset's α and β.
 *
 * Zorowitz et al. (2023, Behavior Research Methods 56(3), 1104–1122,
 * doi:10.3758/s13428-023-02067-8, model section) write the 3PL in intercept
 * form, P = γ + (1 − γ)·logit⁻¹(α·θ − β), which is the form `stats.csv`
 * (mars-irt `tutorials/stats.csv`) reports. α·θ − β = α(θ − β/α), so b = β/α.
 */
export function toDifficulty(alpha: number, beta: number): number {
  if (!(alpha > 0)) throw new Error(`alpha must be positive, got ${alpha}`);
  return beta / alpha;
}

type Row = Record<string, string>;

function readCsv(name: string, columns: readonly string[]): Row[] {
  const text = readFileSync(new URL(name, DATASET_DIR), "utf8");
  const lines = text.split(/\r?\n/).filter((line) => line !== "");
  const header = lines.shift()?.split(",") ?? [];
  if (header.join(",") !== columns.join(",")) {
    throw new Error(`${name}: unexpected columns ${header.join(",")}`);
  }
  return lines.map((line, i) => {
    const cells = line.split(",");
    if (cells.length !== columns.length) {
      throw new Error(`${name}: row ${i + 2} has ${cells.length} cells`);
    }
    return Object.fromEntries(columns.map((c, j) => [c, cells[j] ?? ""]));
  });
}

function int(row: Row, column: string): number {
  const value = Number(row[column]);
  if (!Number.isInteger(value)) throw new Error(`${column}: not an integer in row ${row.item_id}`);
  return value;
}

function num(row: Row, column: string): number {
  const value = Number(row[column]);
  if (!Number.isFinite(value) || row[column] === "") {
    throw new Error(`${column}: not a number in row ${row.item_id}`);
  }
  return value;
}

function distractor(row: Row): DistractorType {
  const value = row.distractor;
  if (value !== "md" && value !== "pd") throw new Error(`distractor: "${value}" in row ${row.item_id}`);
  return value;
}

function code(row: Row, column: string): 0 | 1 | 2 {
  const value = int(row, column);
  if (value !== 0 && value !== 1 && value !== 2) throw new Error(`${column}: code ${value}`);
  return value;
}

export interface FeatureRow {
  itemId: number;
  template: number;
  distractor: DistractorType;
  nFeatures: number;
  /** All four element slots as in the file, including unused ones. */
  elements: ElementCodes[];
}

export interface StatsRow {
  itemId: number;
  template: number;
  nElements: number;
  distractor: DistractorType;
  shapeSet: number;
  alpha: number;
  beta: number;
  gamma: number;
}

export function readFeatures(): FeatureRow[] {
  return readCsv("features.csv", FEATURE_COLUMNS).map((row) => ({
    itemId: int(row, "item_id"),
    template: int(row, "item"),
    distractor: distractor(row),
    nFeatures: int(row, "n_features"),
    elements: ELEMENT_SLOTS.map((k) => ({
      color: code(row, `f${k}_color`),
      shape: code(row, `f${k}_shape`),
      posTri: code(row, `f${k}_pos_tri`),
      posRow: code(row, `f${k}_pos_row`),
      posCol: code(row, `f${k}_pos_col`),
      size: code(row, `f${k}_size`),
    })),
  }));
}

export function readStats(): StatsRow[] {
  return readCsv("stats.csv", STATS_COLUMNS).map((row) => ({
    itemId: int(row, "item_id"),
    template: int(row, "item"),
    nElements: int(row, "n_elements"),
    distractor: distractor(row),
    shapeSet: int(row, "shape_set"),
    alpha: num(row, "alpha"),
    beta: num(row, "beta"),
    gamma: num(row, "gamma"),
  }));
}

export interface Template {
  template: number;
  /** One entry per element (`n_features` of them); static elements are all zero. */
  elements: ElementCodes[];
}

const isStatic = (e: ElementCodes) => Object.values(e).every((c) => c === 0);

/**
 * The structures, sorted by template number. Checks that there are 64 of
 * them with 6 rows each, that all rows of a template carry the same codes,
 * that `n_features` equals `n_elements` and that unused slots are empty.
 */
export function templates(): Template[] {
  const features = readFeatures();
  const stats = new Map(readStats().map((s) => [s.itemId, s]));
  const byTemplate = new Map<number, FeatureRow[]>();
  for (const row of features) {
    const stat = stats.get(row.itemId);
    if (!stat || stat.template !== row.template || stat.distractor !== row.distractor) {
      throw new Error(`item ${row.itemId}: no matching stats row`);
    }
    if (stat.nElements !== row.nFeatures) {
      throw new Error(`item ${row.itemId}: n_features ${row.nFeatures} ≠ n_elements ${stat.nElements}`);
    }
    byTemplate.set(row.template, [...(byTemplate.get(row.template) ?? []), row]);
  }
  if (byTemplate.size !== TEMPLATE_COUNT) {
    throw new Error(`expected ${TEMPLATE_COUNT} templates, found ${byTemplate.size}`);
  }
  return [...byTemplate.entries()]
    .sort(([x], [y]) => x - y)
    .map(([template, rows]) => {
      if (rows.length !== CLONES_PER_TEMPLATE) {
        throw new Error(`template ${template}: ${rows.length} rows`);
      }
      const first = rows[0] as FeatureRow;
      const key = (r: FeatureRow) => JSON.stringify([r.nFeatures, r.elements]);
      if (rows.some((r) => key(r) !== key(first))) {
        throw new Error(`template ${template}: clones disagree on codes`);
      }
      if (first.nFeatures < 1 || first.elements.slice(first.nFeatures).some((e) => !isStatic(e))) {
        throw new Error(`template ${template}: codes outside n_features`);
      }
      return { template, elements: first.elements.slice(0, first.nFeatures) };
    });
}

export interface CloneMean {
  a: number;
  b: number;
  cloneIds: number[];
}

const round3 = (x: number) => Math.round(x * 1000) / 1000 + 0;

/**
 * Mean α and mean converted difficulty over the shape-set clones of one
 * template and distractor type, rounded to 3 decimals.
 */
export function cloneMean(template: number, type: DistractorType, rows = readStats()): CloneMean {
  const clones = rows
    .filter((r) => r.template === template && r.distractor === type)
    .sort((x, y) => x.itemId - y.itemId);
  if (clones.length !== CLONES_PER_TEMPLATE / 2) {
    throw new Error(`template ${template} ${type}: ${clones.length} clones`);
  }
  if (clones.some((r) => r.gamma !== GUESSING)) {
    throw new Error(`template ${template} ${type}: gamma is not ${GUESSING}`);
  }
  const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
  return {
    a: round3(mean(clones.map((r) => r.alpha))),
    b: round3(mean(clones.map((r) => toDifficulty(r.alpha, r.beta)))),
    cloneIds: clones.map((r) => r.itemId),
  };
}

/** The fenced copyright and licence text of `NOTICE.md`, verbatim. */
export function licenseNotice(): string {
  const text = readFileSync(new URL("NOTICE.md", DATASET_DIR), "utf8").replace(/\r\n/g, "\n");
  const match = /^```\n([\s\S]*?)\n```$/m.exec(text);
  const body = match?.[1];
  if (!body || !body.includes("Copyright") || !body.includes("Permission is hereby granted")) {
    throw new Error("NOTICE.md: licence block not found");
  }
  return body;
}
