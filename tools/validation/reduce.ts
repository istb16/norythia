import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { readStats } from "../items/dataset.ts";
import {
  COMMITTED_FILE,
  ITEM_TUPLE_COLUMNS,
  KINDS,
  MARS_TRIALS,
  METADATA_COLUMNS,
  ONE_ROW_PER_SUBJECT,
  PROLIFIC_PATTERN,
  RPM_COLUMNS,
  RPM_TRIALS,
  SAMPLES,
  UPSTREAM_FILE,
  UPSTREAM_SHA256,
  columnRules,
  committedColumns,
  sourceColumns,
  upstreamKey,
  type Kind,
  type Sample,
} from "./schema.ts";

/**
 * One-off reduction of the validation study's files (mars-irt
 * `04_Validation/data/`, see ds-007/NOTICE.md). `mars.csv` and `reject.csv` are
 * admitted unchanged; `metadata.csv` is reduced to `subject`, `age`,
 * `education`, and `rpm.csv` to `subject`, `trial`, `test_form`, `stimulus`,
 * `accuracy`. All eight inputs are checked before anything is written.
 *
 * Usage: node tools/validation/reduce.ts <path to 04_Validation/data>
 */
export const OUTPUT_DIR = new URL("../../docs/reference/datasets/ds-007/", import.meta.url);

/** RFC 4180: quoted fields, doubled quotes, embedded separators and newlines; CRLF or LF. */
export function parseCsv(text: string, separator = ","): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  let wasQuoted = false;
  let i = 0;
  const endField = () => {
    row.push(field);
    field = "";
    wasQuoted = false;
  };
  while (i < text.length) {
    const c = text[i] as string;
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        quoted = false;
        wasQuoted = true;
      } else {
        field += c;
      }
      i += 1;
      continue;
    }
    if (c === separator) {
      endField();
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i += 1;
      endField();
      rows.push(row);
      row = [];
    } else if (c === '"') {
      if (field !== "" || wasQuoted) throw new Error(`csv: stray quote in row ${rows.length + 1}`);
      quoted = true;
    } else {
      if (wasQuoted) throw new Error(`csv: text after a closing quote in row ${rows.length + 1}`);
      field += c;
    }
    i += 1;
  }
  if (quoted) throw new Error("csv: unterminated quoted field");
  if (field !== "" || wasQuoted || row.length > 0) {
    endField();
    rows.push(row);
  }
  return rows;
}

/** `item_id,item,distractor,shape_set` of every ds-001 row. */
export function itemTuples(stats = readStats()): Set<string> {
  return new Set(stats.map((s) => [s.itemId, s.template, s.distractor, s.shapeSet].join(",")));
}

/**
 * Checks a parsed table: the header, the field count, the subject shape, the
 * value rule of every column that is committed, the ds-001 tuple of `mars.csv`
 * and duplicates. Throws on the first problem.
 */
export function validateRows(
  sample: Sample,
  kind: Kind,
  rows: readonly (readonly string[])[],
  header: readonly string[],
  tuples: ReadonlySet<string>,
): void {
  const name = `${sample}/${kind}`;
  const [found, ...body] = rows;
  if ((found ?? []).join(",") !== header.join(",")) {
    throw new Error(`${name}: unexpected header ${(found ?? []).join(",")}`);
  }
  const rules = columnRules(sample, kind);
  const checked = Object.keys(rules).map((column) => {
    const index = header.indexOf(column);
    if (index < 0) throw new Error(`${name}: rule for missing column ${column}`);
    return [column, index, rules[column]] as const;
  });
  const tupleIndex = ITEM_TUPLE_COLUMNS.map((c) => header.indexOf(c));
  const trialIndex = header.indexOf("trial");
  const seen = new Set<string>();
  body.forEach((cells, r) => {
    const line = r + 2;
    if (cells.length !== header.length) {
      throw new Error(`${name}: row ${line}: expected ${header.length} fields, got ${cells.length}`);
    }
    const subject = cells[0] ?? "";
    if (PROLIFIC_PATTERN.test(subject)) throw new Error(`${name}: row ${line}: Prolific-shaped subject`);
    for (const [column, index, rule] of checked) {
      const value = cells[index] ?? "";
      if (!rule?.(value)) throw new Error(`${name}: row ${line}: ${column} "${value}" outside its rule`);
    }
    if (kind === "mars") {
      const tuple = tupleIndex.map((k) => cells[k] ?? "").join(",");
      if (!tuples.has(tuple)) throw new Error(`${name}: row ${line}: item ${tuple} not in ds-001`);
    }
    const key = ONE_ROW_PER_SUBJECT[kind] ? subject : `${subject}#${cells[trialIndex] ?? ""}`;
    if (seen.has(key)) throw new Error(`${name}: row ${line}: duplicate ${ONE_ROW_PER_SUBJECT[kind] ? "subject" : "trial"}`);
    seen.add(key);
  });
}

function checkedRows(sample: Sample, kind: Kind, text: string, tuples: ReadonlySet<string>): string[][] {
  const rows = parseCsv(text);
  validateRows(sample, kind, rows, sourceColumns(sample, kind), tuples);
  return rows;
}

/** Validates an upstream `mars.csv` or `reject.csv` and returns it unchanged. */
export function admitText(
  sample: Sample,
  kind: "mars" | "reject",
  text: string,
  tuples: ReadonlySet<string> = itemTuples(),
): string {
  checkedRows(sample, kind, text, tuples);
  return text;
}

function project(rows: readonly (readonly string[])[], from: readonly string[], to: readonly string[]): string[][] {
  const index = to.map((c) => from.indexOf(c));
  return rows.slice(1).map((cells) => index.map((k) => cells[k] ?? ""));
}

/** Reduces an upstream `metadata.csv` to `subject`, `age`, `education` (TSV, LF). */
export function reduceMetadataText(sample: Sample, text: string): string {
  const rows = checkedRows(sample, "metadata", text, new Set());
  const kept = project(rows, sourceColumns(sample, "metadata"), METADATA_COLUMNS);
  for (const cells of kept) {
    if (cells.some((c) => c.includes("\t"))) throw new Error(`${sample}/metadata: tab in a kept cell`);
  }
  return `${[METADATA_COLUMNS, ...kept].map((cells) => cells.join("\t")).join("\n")}\n`;
}

/** Reduces an upstream `rpm.csv` to `subject`, `trial`, `test_form`, `stimulus`, `accuracy` (CSV, LF). */
export function reduceRpmText(sample: Sample, text: string): string {
  const rows = checkedRows(sample, "rpm", text, new Set());
  const kept = project(rows, sourceColumns(sample, "rpm"), RPM_COLUMNS);
  return `${[RPM_COLUMNS, ...kept].map((cells) => cells.join(",")).join("\n")}\n`;
}

// The three Raven exclusion rules, re-derived once from the full rpm.csv

/** Thresholds of the upstream screening notebook (`04_Validation/02_Screening.ipynb`). */
export const RAPID_SECONDS = 3;
export const RAPID_LIMIT = 4;
export const MISSING_LIMIT = 4;

export const RAVEN_RULES = ["rpm_load", "rpm_missing", "rpm_rapid"] as const;
export type RavenRule = (typeof RAVEN_RULES)[number];

export interface RuleComparison {
  rule: string;
  /** Participants with the rule set in `reject.csv`. */
  file: number;
  /** Participants the rule catches when re-derived. */
  rederived: number;
  both: number;
  fileOnly: number;
  rederivedOnly: number;
  /** Of `rederivedOnly`, those `reject.csv` keeps (`reject` = 0). */
  rederivedOnlyKept: number;
}

export function compareRules(
  rule: string,
  rejectRows: readonly (readonly string[])[],
  rederived: (subject: string) => boolean,
): RuleComparison {
  const [header = [], ...body] = rejectRows;
  const ruleIndex = header.indexOf(rule);
  const rejectIndex = header.indexOf("reject");
  const out: RuleComparison = { rule, file: 0, rederived: 0, both: 0, fileOnly: 0, rederivedOnly: 0, rederivedOnlyKept: 0 };
  for (const cells of body) {
    const inFile = cells[ruleIndex] !== "0";
    const derived = rederived(cells[0] ?? "");
    if (inFile) out.file += 1;
    if (derived) out.rederived += 1;
    if (inFile && derived) out.both += 1;
    if (inFile && !derived) out.fileOnly += 1;
    if (!inFile && derived) {
      out.rederivedOnly += 1;
      if (cells[rejectIndex] === "0") out.rederivedOnlyKept += 1;
    }
  }
  return out;
}

/**
 * Re-derives `rpm_load` (fewer than 9 images loaded), `rpm_missing` (4 or more
 * empty `accuracy`) and `rpm_rapid` (4 or more `rt` under 3 s) from the full
 * upstream `rpm.csv`, as the notebook's formulas state them, and compares each
 * with `reject.csv`. A participant without Raven rows is caught by none.
 */
export function compareRavenRules(rpmText: string, rejectText: string): RuleComparison[] {
  const [header = [], ...body] = parseCsv(rpmText);
  const col = (c: string) => header.indexOf(c);
  const bySubject = new Map<string, string[][]>();
  for (const cells of body) {
    const s = cells[0] ?? "";
    bySubject.set(s, [...(bySubject.get(s) ?? []), cells]);
  }
  const count = (s: string, f: (cells: string[]) => boolean) => (bySubject.get(s) ?? []).filter(f).length;
  const rule: Record<RavenRule, (s: string) => boolean> = {
    rpm_load: (s) =>
      bySubject.has(s) && (bySubject.get(s) ?? []).reduce((a, c) => a + Number(c[col("all_loaded")]), 0) < RPM_TRIALS,
    rpm_missing: (s) => count(s, (c) => c[col("accuracy")] === "") >= MISSING_LIMIT,
    rpm_rapid: (s) =>
      count(s, (c) => c[col("rt")] !== "" && Number(c[col("rt")]) < RAPID_SECONDS) >= RAPID_LIMIT,
  };
  const rejectRows = parseCsv(rejectText);
  return RAVEN_RULES.map((r) => compareRules(r, rejectRows, rule[r]));
}

// Whole run

export interface Reduction {
  /** Bytes to write, keyed `<sample>/<committed file>`. */
  outputs: Map<string, Buffer>;
  raven: Record<Sample, RuleComparison[]>;
}

function sha256(bytes: Buffer): string {
  return createHash("sha256").update(bytes).digest("hex");
}

/** Every subject of the trial and metadata files is in `reject.csv`, with the full number of trials. */
function crossCheck(sample: Sample, parsed: Record<Kind, string[][]>): void {
  const recruited = new Set(parsed.reject.slice(1).map((c) => c[0] ?? ""));
  const trials: [Kind, number][] = [
    ["mars", MARS_TRIALS[sample]],
    ["rpm", RPM_TRIALS],
    ["metadata", 1],
  ];
  for (const [kind, per] of trials) {
    const counts = new Map<string, number>();
    for (const cells of parsed[kind].slice(1)) counts.set(cells[0] ?? "", (counts.get(cells[0] ?? "") ?? 0) + 1);
    for (const [subject, n] of counts) {
      if (!recruited.has(subject)) throw new Error(`${sample}/${kind}: subject not in reject.csv`);
      if (n !== per) throw new Error(`${sample}/${kind}: a subject has ${n} rows, expected ${per}`);
    }
  }
}

/**
 * Reads the eight inputs under `inputDir` (`<sample>/<file>`), checks every
 * one, and only then returns the outputs. Nothing is written here.
 */
export function reduceAll(
  inputDir: string,
  hashes: Readonly<Record<string, string>> = UPSTREAM_SHA256,
  tuples: ReadonlySet<string> = itemTuples(),
): Reduction {
  const outputs = new Map<string, Buffer>();
  const raven = {} as Record<Sample, RuleComparison[]>;
  for (const sample of SAMPLES) {
    const bytes = {} as Record<Kind, Buffer>;
    const parsed = {} as Record<Kind, string[][]>;
    for (const kind of KINDS) {
      const key = upstreamKey(sample, kind);
      const data = readFileSync(join(inputDir, sample, UPSTREAM_FILE[kind]));
      if (sha256(data) !== hashes[key]) throw new Error(`${key}: SHA-256 differs from the pinned hash`);
      bytes[kind] = data;
      parsed[kind] = parseCsv(data.toString("utf8"));
    }
    const text = (kind: Kind) => bytes[kind].toString("utf8");
    for (const kind of ["mars", "reject"] as const) {
      if (admitText(sample, kind, text(kind), tuples) !== text(kind)) throw new Error(`${sample}/${kind}: changed`);
      outputs.set(`${sample}/${COMMITTED_FILE[kind]}`, bytes[kind]);
    }
    outputs.set(`${sample}/${COMMITTED_FILE.metadata}`, Buffer.from(reduceMetadataText(sample, text("metadata"))));
    outputs.set(`${sample}/${COMMITTED_FILE.rpm}`, Buffer.from(reduceRpmText(sample, text("rpm"))));
    for (const kind of KINDS) {
      // The committed header must be the one the dataset readers expect.
      const committed = outputs.get(`${sample}/${COMMITTED_FILE[kind]}`)?.toString("utf8").split("\n")[0];
      const separator = kind === "metadata" ? "\t" : ",";
      if (committed !== committedColumns(sample, kind).join(separator)) throw new Error(`${sample}/${kind}: header`);
    }
    crossCheck(sample, parsed);
    raven[sample] = compareRavenRules(text("rpm"), text("reject"));
  }
  return { outputs, raven };
}

/** Runs `reduceAll` and writes its outputs only if every input passed. */
export function writeReduction(
  inputDir: string,
  outputDir: URL | string = OUTPUT_DIR,
  hashes: Readonly<Record<string, string>> = UPSTREAM_SHA256,
): Reduction {
  const reduction = reduceAll(inputDir, hashes);
  const root = outputDir instanceof URL ? fileURLToPath(outputDir) : outputDir;
  for (const [key, data] of reduction.outputs) {
    const path = join(root, key);
    mkdirSync(join(path, ".."), { recursive: true });
    writeFileSync(path, data);
  }
  return reduction;
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const input = process.argv[2];
  if (input === undefined) throw new Error("usage: node tools/validation/reduce.ts <04_Validation/data>");
  const { outputs, raven } = writeReduction(input);
  for (const [key, data] of outputs) {
    console.log(`wrote ds-007/${key} (${data.toString("utf8").split("\n").length - 2} rows)`);
  }
  for (const sample of SAMPLES) {
    console.log(`\n${sample}: Raven rules re-derived from the full rpm.csv against reject.csv`);
    console.table(raven[sample]);
  }
}
