import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * One-off extraction of Tables 2, 3, 4, 6 and 8 of Loe, Sun, Simonfy &
 * Doebler (2018, doi:10.3390/jintelligence6020020) from the article's PMC XML
 * into the ds-008 CSV files (see ds-008/NOTICE.md). The XML is checked against
 * its pinned SHA-256 and every table against its printed shape before anything
 * is written. The article itself is not committed.
 *
 * Usage: node tools/series/extract.ts <article XML>
 */
export const OUTPUT_DIR = new URL("../../docs/reference/datasets/ds-008/", import.meta.url);

/** SHA-256 of the PMC XML of the article (PMC6480725) the files were extracted from. */
export const ARTICLE_SHA256 = "4896fe7a9145c6a0f32d8c78613f1c3d26d073ac77fdc2fc3c184b1770a7e103";

/** The `id` prefix of the article's tables in the PMC XML. */
const TABLE_ID_PREFIX = "jintelligence-06-00020-";

/** Output files, in the order they are written. */
export const FILES = Object.freeze({
  itemModels: "item-models.csv",
  sample: "sample.csv",
  qMatrix: "q-matrix.csv",
  weights: "lltm-weights.csv",
  difficulties: "item-difficulties.csv",
} as const);

export const COLUMNS = Object.freeze({
  itemModels: ["item_model", "sample_item", "task_objective", "item_logic", "example"],
  sample: ["form", "form_n", "group", "category", "n", "percent"],
  qMatrix: ["item_model", "AOS", "PS", "CF", "NPCP", "PCP"],
  weights: ["model", "effect", "parameter", "estimate", "se", "significance", "variance", "sd"],
  difficulties: [
    "item",
    "item_model",
    "rasch",
    "rasch_se",
    "lltm",
    "lltm_bootstrap_se",
    "lltm_e",
    "lltm_e_bootstrap_se",
  ],
} as const);

// Markup

interface Cell {
  text: string;
  rowspan: number;
  colspan: number;
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

/** Tags removed, entities decoded, whitespace collapsed and trimmed. */
export function cellText(markup: string): string {
  return markup
    .replace(/<[^>]*>/g, "")
    .replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi, (whole, name: string) => {
      if (name.startsWith("#x") || name.startsWith("#X")) return String.fromCodePoint(parseInt(name.slice(2), 16));
      if (name.startsWith("#")) return String.fromCodePoint(parseInt(name.slice(1), 10));
      const decoded = ENTITIES[name];
      if (decoded === undefined) throw new Error(`unknown entity ${whole}`);
      return decoded;
    })
    .replace(/\s+/g, " ")
    .trim();
}

function attribute(attrs: string, name: string): number {
  const m = new RegExp(`\\b${name}="(\\d+)"`).exec(attrs);
  return m ? Number(m[1]) : 1;
}

function rowsOf(markup: string, cellTag: "td" | "th"): Cell[][] {
  return [...markup.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)].map((tr) =>
    [...(tr[1] ?? "").matchAll(new RegExp(`<${cellTag}\\b([^>]*)>([\\s\\S]*?)</${cellTag}>`, "g"))].map((c) => ({
      text: cellText(c[2] ?? ""),
      rowspan: attribute(c[1] ?? "", "rowspan"),
      colspan: attribute(c[1] ?? "", "colspan"),
    })),
  );
}

interface Table {
  label: string;
  head: Cell[][];
  body: Cell[][];
}

/** The table with `id` `<prefix>t00<n>`; throws unless exactly one is found. */
export function findTable(xml: string, n: number): Table {
  const id = `${TABLE_ID_PREFIX}t${String(n).padStart(3, "0")}`;
  const found = [...xml.matchAll(/<table-wrap\b[^>]*>[\s\S]*?<\/table-wrap>/g)].filter((m) =>
    m[0].startsWith(`<table-wrap id="${id}"`),
  );
  if (found.length !== 1) throw new Error(`Table ${n}: expected one table-wrap ${id}, found ${found.length}`);
  const wrap = found[0]?.[0] ?? "";
  const label = cellText(/<label>([\s\S]*?)<\/label>/.exec(wrap)?.[1] ?? "");
  if (label !== `Table ${n}`) throw new Error(`Table ${n}: label "${label}"`);
  const head = /<thead>([\s\S]*?)<\/thead>/.exec(wrap)?.[1];
  const body = /<tbody>([\s\S]*?)<\/tbody>/.exec(wrap)?.[1];
  if (head === undefined || body === undefined) throw new Error(`Table ${n}: no thead or tbody`);
  return { label, head: rowsOf(head, "th"), body: rowsOf(body, "td") };
}

function texts(row: readonly Cell[] | undefined): string[] {
  return (row ?? []).map((c) => c.text);
}

function expectRow(where: string, row: readonly Cell[] | undefined, expected: readonly string[]): void {
  const got = texts(row);
  if (got.join("|") !== expected.join("|")) throw new Error(`${where}: expected ${expected.join(" | ")}, got ${got.join(" | ")}`);
}

/** A printed number: the Unicode minus becomes "-", nothing else changes. */
export function printedNumber(where: string, text: string): string {
  const value = text.replace(/^−/, "-");
  if (!/^-?\d+(?:\.\d+)?$/.test(value)) throw new Error(`${where}: "${text}" is not a number`);
  return value;
}

function printedInteger(where: string, text: string): string {
  if (!/^\d+$/.test(text)) throw new Error(`${where}: "${text}" is not an integer`);
  return text;
}

// The five tables

/** Table 2: one row per item model, the example on the second of two rows. */
export function itemModelRows(table: Table): string[][] {
  expectRow("Table 2 head", table.head[0], ["Item Model", "Sample Item", "Task Objective", "Item Logic"]);
  if (table.body.length !== 26) throw new Error(`Table 2: expected 26 body rows, got ${table.body.length}`);
  const out: string[][] = [];
  for (let m = 1; m <= 13; m += 1) {
    const first = table.body[2 * m - 2] ?? [];
    const second = table.body[2 * m - 1] ?? [];
    const where = `Table 2 item model ${m}`;
    if (first.length !== 4 || second.length !== 1) throw new Error(`${where}: unexpected cell count`);
    if (!first.slice(0, 3).every((c) => c.rowspan === 2) || first[3]?.rowspan !== 1) {
      throw new Error(`${where}: unexpected rowspan`);
    }
    const [model, sample, objective, logic] = texts(first);
    if (model !== String(m)) throw new Error(`${where}: model "${model}"`);
    if (!/^\d+(?: \d+)*(?: \(\d+\)){1,2}$/.test(sample ?? "")) throw new Error(`${where}: sample item "${sample}"`);
    const example = second[0]?.text ?? "";
    if (!example.startsWith("Example: ")) throw new Error(`${where}: example "${example}"`);
    out.push([model, sample ?? "", objective ?? "", logic ?? "", example]);
  }
  return out;
}

/** Table 3: counts and printed percentages per form, long format. */
export function sampleRows(table: Table): string[][] {
  const head = texts(table.head[0]);
  if (head.length !== 3 || head[0] !== "") throw new Error(`Table 3 head: ${head.join(" | ")}`);
  const forms = head.slice(1).map((h) => {
    const m = /^Form ([AB]) \(n = (\d+)\)$/.exec(h);
    if (!m) throw new Error(`Table 3 head: "${h}"`);
    return { form: m[1] ?? "", n: m[2] ?? "" };
  });
  const out: string[][] = [];
  let group = "";
  for (const row of table.body) {
    if (row.length === 1 && row[0]?.colspan === 3) {
      group = row[0].text;
      continue;
    }
    if (row.length !== 3 || group === "") throw new Error(`Table 3: unexpected row ${texts(row).join(" | ")}`);
    const [category, ...cells] = texts(row);
    cells.forEach((cell, k) => {
      const m = /^(\d+) \((\d+(?:\.\d+)?)%\)$/.exec(cell);
      const form = forms[k];
      if (!m || !form) throw new Error(`Table 3 ${group} ${category}: "${cell}"`);
      out.push([form.form, form.n, group, category ?? "", m[1] ?? "", m[2] ?? ""]);
    });
  }
  // 3 + 3 + 6 categories printed, in each of the two forms.
  if (out.length !== 24) throw new Error(`Table 3: expected 24 counts, got ${out.length}`);
  // Long format: Form A rows first, then Form B, each in printed order.
  return [...out.filter((r) => r[0] === "A"), ...out.filter((r) => r[0] === "B")];
}

const OPERATORS = [
  ["Apprehension of Succession", "AOS"],
  ["Parallel Sequences", "PS"],
  ["Cluster Formation", "CF"],
  ["Non-Progressive Coefficient Patterns", "NPCP"],
  ["Progressive Coefficient Patterns", "PCP"],
] as const;

/** Table 4: the Q-matrix, columns named by the abbreviations of Table 6's note. */
export function qMatrixRows(table: Table): string[][] {
  expectRow("Table 4 head", table.head[0], ["Item Model", ...OPERATORS.map(([name]) => name)]);
  if (table.body.length !== 13) throw new Error(`Table 4: expected 13 body rows, got ${table.body.length}`);
  return table.body.map((row, k) => {
    const cells = texts(row);
    if (cells.length !== 6 || cells[0] !== String(k + 1)) throw new Error(`Table 4 row ${k + 1}: ${cells.join(" | ")}`);
    for (const c of cells.slice(1)) if (c !== "0" && c !== "1") throw new Error(`Table 4 row ${k + 1}: "${c}"`);
    return cells;
  });
}

const FIXED_PARAMETERS = [
  ["Constant", "constant"],
  ["AOS", "AOS"],
  ["PS", "PS"],
  ["CF", "CF"],
  ["NPCP", "NPCP"],
  ["PCP", "PCP"],
] as const;

function estimateWithStars(where: string, text: string): [string, string] {
  const m = /^(\S+?)(?: (\*{1,3}))?$/.exec(text);
  if (!m) throw new Error(`${where}: "${text}"`);
  return [printedNumber(where, m[1] ?? ""), m[2] ?? ""];
}

/** Table 6: fixed effects (estimate, SE, stars) and random effects (variance, SD) of both models. */
export function weightRows(table: Table): string[][] {
  expectRow("Table 6 head", table.head[0], ["Effects", "Parameter", "LLTM", "LLTM + ε"]);
  expectRow("Table 6 head", table.head[1], ["Estimate", "SE", "Estimate", "SE"]);
  const body = table.body;
  if (body.length !== 10) throw new Error(`Table 6: expected 10 body rows, got ${body.length}`);
  const fixed: Record<"lltm" | "lltm_e", string[][]> = { lltm: [], lltm_e: [] };
  FIXED_PARAMETERS.forEach(([printed, name], k) => {
    const cells = texts(body[k]);
    const values = k === 0 ? cells.slice(1) : cells;
    if (k === 0 && cells[0] !== "Fixed effects") throw new Error("Table 6: no Fixed effects row");
    if (values.length !== 5 || values[0] !== printed) throw new Error(`Table 6 ${printed}: ${cells.join(" | ")}`);
    const [est, se, estE, seE] = values.slice(1);
    const [lltm, lltmStars] = estimateWithStars(`Table 6 ${printed} LLTM`, est ?? "");
    const [lltmE, lltmEStars] = estimateWithStars(`Table 6 ${printed} LLTM + ε`, estE ?? "");
    fixed.lltm.push(["lltm", "fixed", name, lltm, printedNumber(`Table 6 ${printed}`, se ?? ""), lltmStars, "", ""]);
    fixed.lltm_e.push(["lltm_e", "fixed", name, lltmE, printedNumber(`Table 6 ${printed}`, seE ?? ""), lltmEStars, "", ""]);
  });
  expectRow("Table 6 random head", body[6], ["", "", "LLTM", "LLTM + ε"]);
  expectRow("Table 6 random head", body[7], ["", "", "Variance", "Std. Dev", "Variance", "Std. Dev"]);
  const person = texts(body[8]);
  if (person.length !== 6 || person[0] !== "Random effects" || person[1] !== "θj (persons)") {
    throw new Error(`Table 6 persons: ${person.join(" | ")}`);
  }
  const item = texts(body[9]);
  // The item row prints U+025B (ɛ), the header U+03B5 (ε).
  if (item.length !== 5 || item[0] !== "ɛi (item)" || item[1] !== "-" || item[2] !== "-") {
    throw new Error(`Table 6 item: ${item.join(" | ")}`);
  }
  const num = (where: string, s: string | undefined) => printedNumber(`Table 6 ${where}`, s ?? "");
  return [
    ...fixed.lltm,
    ["lltm", "random", "person", "", "", "", num("persons", person[2]), num("persons", person[3])],
    ...fixed.lltm_e,
    ["lltm_e", "random", "person", "", "", "", num("persons", person[4]), num("persons", person[5])],
    ["lltm_e", "random", "item", "", "", "", num("item", item[3]), num("item", item[4])],
  ];
}

/** Table 8: the 49 calibrated items, with the Rasch SE and both bootstrap SE columns. */
export function difficultyRows(table: Table): string[][] {
  expectRow("Table 8 head", table.head[0], [
    "Item",
    "Item Model",
    "Rasch Estimate",
    "Std. Error",
    "LLTM",
    "Bootstrap SE",
    "LLTM + ε",
    "Bootstrap SE",
  ]);
  if (table.body.length !== 49) throw new Error(`Table 8: expected 49 body rows, got ${table.body.length}`);
  return table.body.map((row, k) => {
    const cells = texts(row);
    const where = `Table 8 row ${k + 1}`;
    if (cells.length !== 8 || cells[0] !== String(k + 1)) throw new Error(`${where}: ${cells.join(" | ")}`);
    return [
      printedInteger(where, cells[0] ?? ""),
      printedInteger(where, cells[1] ?? ""),
      ...cells.slice(2).map((c) => printedNumber(where, c)),
    ];
  });
}

// Output

function csvField(value: string): string {
  return /[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/** RFC 4180 with LF line endings and a final newline. */
export function toCsv(header: readonly string[], rows: readonly (readonly string[])[]): string {
  return `${[header, ...rows].map((r) => r.map(csvField).join(",")).join("\n")}\n`;
}

export function sha256(bytes: Buffer | string): string {
  return createHash("sha256").update(bytes).digest("hex");
}

/** Every output file's text, keyed by file name. Throws on the first problem; nothing is written here. */
export function extract(xml: Buffer, expectedHash: string = ARTICLE_SHA256): Map<string, string> {
  if (sha256(xml) !== expectedHash) throw new Error("article XML: SHA-256 differs from the pinned hash");
  const text = xml.toString("utf8");
  const out = new Map<string, string>();
  out.set(FILES.itemModels, toCsv(COLUMNS.itemModels, itemModelRows(findTable(text, 2))));
  out.set(FILES.sample, toCsv(COLUMNS.sample, sampleRows(findTable(text, 3))));
  out.set(FILES.qMatrix, toCsv(COLUMNS.qMatrix, qMatrixRows(findTable(text, 4))));
  out.set(FILES.weights, toCsv(COLUMNS.weights, weightRows(findTable(text, 6))));
  out.set(FILES.difficulties, toCsv(COLUMNS.difficulties, difficultyRows(findTable(text, 8))));
  return out;
}

/** Runs `extract` and writes the files only if every table passed. */
export function writeExtraction(
  xmlPath: string,
  outputDir: URL | string = OUTPUT_DIR,
  expectedHash: string = ARTICLE_SHA256,
): Map<string, string> {
  const files = extract(readFileSync(xmlPath), expectedHash);
  const root = outputDir instanceof URL ? fileURLToPath(outputDir) : outputDir;
  mkdirSync(root, { recursive: true });
  // Every file is written beside its target first and renamed only once all writes have succeeded.
  const staged = [...files].map(([name, data]) => ({ target: join(root, name), temp: join(root, `${name}.tmp`), data }));
  try {
    for (const f of staged) writeFileSync(f.temp, f.data);
  } catch (error) {
    for (const f of staged) rmSync(f.temp, { force: true });
    throw error;
  }
  for (const f of staged) renameSync(f.temp, f.target);
  return files;
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const input = process.argv[2];
  if (input === undefined) throw new Error("usage: node tools/series/extract.ts <article XML>");
  for (const [name, data] of writeExtraction(input)) {
    console.log(`wrote ds-008/${name} (${data.split("\n").length - 2} rows)`);
  }
}
