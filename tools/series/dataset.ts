import { readFileSync } from "node:fs";
import { parseCsv } from "../validation/reduce.ts";
import { COLUMNS, FILES } from "./extract.ts";
import { D1, D2_TOLERANCE, SCORED_MODELS } from "./rule.ts";

/**
 * Loe et al. (2018) Tables 2, 3, 4, 6 and 8 (ds-008), read from the committed
 * CSV files, and the two transcription checks D1 and D2. D2 compares a pure
 * prediction from Tables 4 and 6 with the printed LLTM columns of Table 8; it
 * computes no variance component, reliability or other result.
 */
export const DATASET_DIR = new URL("../../docs/reference/datasets/ds-008/", import.meta.url);

export const OPERATORS = ["AOS", "PS", "CF", "NPCP", "PCP"] as const;
export type Operator = (typeof OPERATORS)[number];
export type QRow = Readonly<Record<Operator, 0 | 1>>;
export type LltmModel = "lltm" | "lltm_e";

const readFile = (file: string) => readFileSync(new URL(file, DATASET_DIR), "utf8");

/** The rows of a ds-008 CSV, after the header and the field count of every row are checked. */
export function readTable(file: string, header: readonly string[], text: string = readFile(file)): string[][] {
  const [found, ...rows] = parseCsv(text);
  if ((found ?? []).join(",") !== header.join(",")) throw new Error(`ds-008/${file}: unexpected header`);
  for (const [k, row] of rows.entries()) {
    if (row.length !== header.length) throw new Error(`ds-008/${file}: row ${k + 2} has ${row.length} fields`);
  }
  return rows;
}

export function num(file: string, value: string | undefined): number {
  if (value === undefined || !/^-?\d+(?:\.\d+)?$/.test(value)) throw new Error(`ds-008/${file}: "${value}" is not a number`);
  return Number(value);
}

export interface ItemModel {
  model: number;
  sampleItem: string;
  taskObjective: string;
  itemLogic: string;
  example: string;
}

/** Table 2. */
export function readItemModels(text?: string): ItemModel[] {
  return readTable(FILES.itemModels, COLUMNS.itemModels, text).map((r) => ({
    model: num(FILES.itemModels, r[0]),
    sampleItem: r[1] ?? "",
    taskObjective: r[2] ?? "",
    itemLogic: r[3] ?? "",
    example: r[4] ?? "",
  }));
}

/** The shown terms and the bracketed answer terms of a Table 2 sample item. */
export function parseSampleItem(text: string): { shown: number[]; answer: number[] } {
  const tokens = text.split(" ");
  const shown = tokens.filter((t) => /^\d+$/.test(t)).map(Number);
  const answer = tokens.filter((t) => /^\(\d+\)$/.test(t)).map((t) => Number(t.slice(1, -1)));
  if (shown.length + answer.length !== tokens.length) throw new Error(`sample item "${text}"`);
  return { shown, answer };
}

export interface SampleRow {
  form: "A" | "B";
  formN: number;
  group: string;
  category: string;
  n: number;
  /** As printed (one decimal or none). */
  percent: number;
}

/** Table 3. */
export function readSample(text?: string): SampleRow[] {
  return readTable(FILES.sample, COLUMNS.sample, text).map((r) => {
    if (r[0] !== "A" && r[0] !== "B") throw new Error(`ds-008/${FILES.sample}: form "${r[0]}"`);
    return {
      form: r[0],
      formN: num(FILES.sample, r[1]),
      group: r[2] ?? "",
      category: r[3] ?? "",
      n: num(FILES.sample, r[4]),
      percent: num(FILES.sample, r[5]),
    };
  });
}

/** Table 4, keyed by item model 1–13. */
export function readQMatrix(text?: string): Map<number, QRow> {
  const out = new Map<number, QRow>();
  for (const r of readTable(FILES.qMatrix, COLUMNS.qMatrix, text)) {
    const bits = r.slice(1).map((v) => {
      if (v !== "0" && v !== "1") throw new Error(`ds-008/${FILES.qMatrix}: "${v}"`);
      return v === "1" ? 1 : 0;
    });
    const row = Object.fromEntries(OPERATORS.map((op, k) => [op, bits[k] ?? 0])) as Record<Operator, 0 | 1>;
    out.set(num(FILES.qMatrix, r[0]), Object.freeze(row));
  }
  return out;
}

export interface Weights {
  /** Easiness weights of the fixed effects. */
  constant: number;
  operators: Readonly<Record<Operator, number>>;
  personVariance: number;
  /** `null` where the table prints "-" (the LLTM has no item error term). */
  itemVariance: number | null;
}

/** Table 6, per model. */
export function readWeights(text?: string): Record<LltmModel, Weights> {
  const rows = readTable(FILES.weights, COLUMNS.weights, text);
  const pick = (model: LltmModel, effect: string, parameter: string) =>
    rows.filter((r) => r[0] === model && r[1] === effect && r[2] === parameter);
  const one = (model: LltmModel, effect: string, parameter: string) => {
    const found = pick(model, effect, parameter);
    if (found.length !== 1) throw new Error(`ds-008/${FILES.weights}: ${model} ${parameter}: ${found.length} rows`);
    return found[0] ?? [];
  };
  const of = (model: LltmModel): Weights => {
    const item = pick(model, "random", "item");
    return {
      constant: num(FILES.weights, one(model, "fixed", "constant")[3]),
      operators: Object.fromEntries(
        OPERATORS.map((op) => [op, num(FILES.weights, one(model, "fixed", op)[3])]),
      ) as Record<Operator, number>,
      personVariance: num(FILES.weights, one(model, "random", "person")[6]),
      itemVariance: item.length === 0 ? null : num(FILES.weights, item[0]?.[6]),
    };
  };
  return { lltm: of("lltm"), lltm_e: of("lltm_e") };
}

export interface CalibratedItem {
  item: number;
  model: number;
  rasch: number;
  raschSe: number;
  lltm: number;
  lltmBootstrapSe: number;
  lltmE: number;
  lltmEBootstrapSe: number;
}

/** Table 8. */
export function readDifficulties(text?: string): CalibratedItem[] {
  return readTable(FILES.difficulties, COLUMNS.difficulties, text).map((r) => {
    const [item, model, rasch, raschSe, lltm, lltmSe, lltmE, lltmESe] = r.map((v) => num(FILES.difficulties, v));
    return {
      item: item ?? NaN,
      model: model ?? NaN,
      rasch: rasch ?? NaN,
      raschSe: raschSe ?? NaN,
      lltm: lltm ?? NaN,
      lltmBootstrapSe: lltmSe ?? NaN,
      lltmE: lltmE ?? NaN,
      lltmEBootstrapSe: lltmESe ?? NaN,
    };
  });
}

/** A Q row as a string key, e.g. "10010". */
export function qKey(row: QRow): string {
  return OPERATORS.map((op) => row[op]).join("");
}

/** Logit difficulty b_m = −(constant + Σ q_mk·w_k) of an item model. */
export function predictedDifficulty(q: QRow, weights: Weights): number {
  return -(weights.constant + OPERATORS.reduce((s, op) => s + q[op] * weights.operators[op], 0));
}

/** D1: the published shape. Returns the problems found (empty when it holds). */
export function checkD1(items = readDifficulties(), qMatrix = readQMatrix()): string[] {
  const out: string[] = [];
  if (items.length !== D1.ITEM_ROWS) out.push(`Table 8 has ${items.length} item rows, expected ${D1.ITEM_ROWS}`);
  const counts = SCORED_MODELS.map((m) => items.filter((i) => i.model === m).length);
  if (counts.join(",") !== D1.ITEMS_PER_MODEL.join(",")) {
    out.push(`items per model ${counts.join(",")}, expected ${D1.ITEMS_PER_MODEL.join(",")}`);
  }
  if (items.some((i) => !SCORED_MODELS.includes(i.model))) out.push("Table 8 has an item outside models 3–13");
  if (qMatrix.size !== D1.Q_ROWS) out.push(`Q-matrix has ${qMatrix.size} rows, expected ${D1.Q_ROWS}`);
  const missing = SCORED_MODELS.filter((m) => !qMatrix.has(m));
  if (missing.length > 0) out.push(`Q-matrix has no row for model ${missing.join(", ")}`);
  const distinct = new Set(
    SCORED_MODELS.flatMap((m) => {
      const q = qMatrix.get(m);
      return q ? [qKey(q)] : [];
    }),
  );
  if (distinct.size !== D1.DISTINCT_SCORED_Q_ROWS) {
    out.push(`${distinct.size} distinct Q rows over models 3–13, expected ${D1.DISTINCT_SCORED_Q_ROWS}`);
  }
  return out;
}

export interface D2Row {
  model: number;
  column: LltmModel;
  predicted: number;
  printed: number;
  difference: number;
}

/** D2: the prediction from Tables 4 and 6 next to Table 8's printed LLTM columns, one row per item. */
export function d2Rows(items = readDifficulties(), qMatrix = readQMatrix(), weights = readWeights()): D2Row[] {
  return items.flatMap((item) => {
    const q = qMatrix.get(item.model);
    if (!q) throw new Error(`no Q row for model ${item.model}`);
    return (["lltm", "lltm_e"] as const).map((column) => {
      const predicted = predictedDifficulty(q, weights[column]);
      const printed = column === "lltm" ? item.lltm : item.lltmE;
      return { model: item.model, column, predicted, printed, difference: predicted - printed };
    });
  });
}

/** D2 problems (empty when every row is within the tolerance). */
export function checkD2(rows = d2Rows()): string[] {
  return rows
    .filter((r) => !(Math.abs(r.difference) <= D2_TOLERANCE))
    .map((r) => `model ${r.model} ${r.column}: predicted ${r.predicted.toFixed(2)}, printed ${r.printed.toFixed(2)}`);
}
