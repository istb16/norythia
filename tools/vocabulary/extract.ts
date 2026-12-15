/**
 * Extracts ds-012 from the two trial files of the WORDS test (OSF, CC BY 4.0;
 * kept locally only, never committed):
 *
 *   node tools/vocabulary/extract.ts <folder> [--check]
 *
 * Writes `words-items.csv` (the 30 scored items with their fixed options and
 * answer), `words-responses.csv` (one row per person: the sample and the 30
 * scores; no id, time, response time or trial order; rows sorted),
 * `sample-totals.json` and `gate-record.json`. When a gate fails, only the gate
 * record is written. `--check` rebuilds and compares with the committed files.
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DATASET, GATES, ITEMS, SCORE, SOURCE } from "./rule.ts";

const ROOT_URL = new URL("../../", import.meta.url);
const TOOL_URL = new URL("./extract.ts", import.meta.url);
export const OUTPUT_DIR = fileURLToPath(new URL(`../../docs/reference/datasets/${DATASET.ID}/`, import.meta.url));

export type SampleId = "1" | "2";
export type Inputs = Readonly<Record<"exp1" | "exp2", Uint8Array>>;
type Pin = { readonly NAME: string; readonly BYTES: number; readonly SHA256: string };
export type Pins = Readonly<Record<"exp1" | "exp2", Pin>>;

export type Gate = {
  readonly id: string;
  readonly passed: boolean;
  readonly value: unknown;
  readonly expected: unknown;
};

export type Extraction = {
  readonly passed: boolean;
  readonly gates: readonly Gate[];
  /** File name → contents to write; only the gate record when a gate fails. */
  readonly files: Readonly<Record<string, string>>;
};

function sha256(data: Uint8Array | string): string {
  return createHash("sha256").update(data).digest("hex");
}

/** RFC 4180 CSV: comma-separated, double-quoted fields with "" escapes, LF or CRLF rows. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i] as string;
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += ch;
  }
  if (quoted) throw new Error("unterminated quoted field");
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

type Record_ = Readonly<Record<string, string>>;

function records(text: string): Record_[] {
  const [header, ...body] = parseCsv(text.replace(/^\uFEFF/, ""));
  if (!header) throw new Error("empty file");
  return body
    .filter((r) => !(r.length === 1 && r[0] === ""))
    .map((r) => {
      if (r.length !== header.length) throw new Error(`row with ${r.length} fields, header has ${header.length}`);
      return Object.fromEntries(header.map((h, i) => [h, r[i] as string]));
    });
}

const REQUIRED = ["Participant.Private.ID", "Zone.Type", "Correct", "display", "text1", "option1", "option2", "option3", "option4"];

/** A trial of one person on one target: the score, or a timeout. */
type Outcome = { readonly kind: "response"; readonly correct: 0 | 1 } | { readonly kind: "timeout" };

type Parsed = {
  /** person → target → outcomes recorded (one expected). */
  readonly outcomes: ReadonlyMap<string, ReadonlyMap<string, readonly Outcome[]>>;
  /** target → distinct option tuples (joined by "\t"). */
  readonly options: ReadonlyMap<string, ReadonlySet<string>>;
  /** target → distinct answers (experiment 2 only). */
  readonly answers: ReadonlyMap<string, ReadonlySet<string>>;
  /** Response and timeout rows on unambiguous trials (experiment 1) or all trials (experiment 2). */
  readonly trials: number;
  readonly timeouts: number;
};

function parse(text: string, sample: SampleId): Parsed {
  const rows = records(text);
  const first = rows[0];
  if (!first) throw new Error(`sample ${sample}: no rows`);
  for (const column of [...REQUIRED, ...(sample === "1" ? ["Ambiguity"] : ["answer"])]) {
    if (!(column in first)) throw new Error(`sample ${sample}: missing column ${column}`);
  }
  const outcomes = new Map<string, Map<string, Outcome[]>>();
  const options = new Map<string, Set<string>>();
  const answers = new Map<string, Set<string>>();
  let trials = 0;
  let timeouts = 0;
  for (const r of rows) {
    if (r.display !== "recognition") continue;
    const zone = r["Zone.Type"];
    if (zone !== "response_button_text" && zone !== "timelimit_screen") continue;
    const counted = sample === "2" || r.Ambiguity === "Unambiguous";
    if (counted) trials++;
    const person = r["Participant.Private.ID"] as string;
    const target = r.text1 as string;
    let byTarget = outcomes.get(person);
    if (!byTarget) outcomes.set(person, (byTarget = new Map()));
    let list = byTarget.get(target);
    if (!list) byTarget.set(target, (list = []));
    if (zone === "timelimit_screen") {
      if (counted) timeouts++;
      list.push({ kind: "timeout" });
      continue;
    }
    if (r.Correct !== "0" && r.Correct !== "1") throw new Error(`sample ${sample}: Correct is ${r.Correct}`);
    list.push({ kind: "response", correct: r.Correct === "1" ? 1 : 0 });
    const tuple = [r.option1, r.option2, r.option3, r.option4].join("\t");
    let set = options.get(target);
    if (!set) options.set(target, (set = new Set()));
    set.add(tuple);
    if (sample === "2") {
      let a = answers.get(target);
      if (!a) answers.set(target, (a = new Set()));
      a.add(r.answer as string);
    }
  }
  return { outcomes, options, answers, trials, timeouts };
}

/** KR-20 of a complete 0/1 matrix (persons × items), population variance of the total. */
export function kr20(matrix: readonly (readonly number[])[]): number {
  const n = matrix.length;
  const k = matrix[0]?.length ?? 0;
  if (n < 2 || k < 2) throw new Error("KR-20 needs at least 2 persons and 2 items");
  let pq = 0;
  for (let j = 0; j < k; j++) {
    const p = matrix.reduce((s, row) => s + (row[j] as number), 0) / n;
    pq += p * (1 - p);
  }
  const totals = matrix.map((row) => row.reduce((s, x) => s + x, 0));
  const mean = totals.reduce((s, x) => s + x, 0) / n;
  const variance = totals.reduce((s, x) => s + (x - mean) ** 2, 0) / n;
  return (k / (k - 1)) * (1 - pq / variance);
}

const round = (x: number, d: number) => Math.round(x * 10 ** d) / 10 ** d;

/**
 * Hash of this tool and every file it imports by a relative path (sorted by
 * path, LF line ends). Recorded in the gate record, so that CI notices when
 * the extract code changed after the files were written.
 */
export function codeHash(entry: URL = TOOL_URL): string {
  const seen = new Set<string>();
  const visit = (url: URL) => {
    const path = fileURLToPath(url);
    if (seen.has(path)) return;
    seen.add(path);
    const source = readFileSync(url, "utf8");
    for (const m of source.matchAll(/\bfrom\s+"(\.{1,2}\/[^"]+)"/g)) visit(new URL(m[1] as string, url));
  };
  visit(entry);
  const root = fileURLToPath(ROOT_URL);
  const parts = [...seen]
    .map((p) => ({ name: relative(root, p).replace(/\\/g, "/"), text: readFileSync(p, "utf8").replace(/\r\n/g, "\n") }))
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  return sha256(parts.map((p) => `${p.name}\n${p.text}\n`).join(""));
}

const json = (x: unknown) => `${JSON.stringify(x, null, 2)}\n`;

function csvField(s: string): string {
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Checks the pins, parses, scores and judges the gates. Throws on a pin or parse failure. */
export function extract(inputs: Inputs, pins: Pins = SOURCE.FILES): Extraction {
  const inputRecord: Record<string, unknown> = {};
  for (const key of ["exp1", "exp2"] as const) {
    const bytes = inputs[key];
    const pin = pins[key];
    const hash = sha256(bytes);
    if (bytes.byteLength !== pin.BYTES || hash !== pin.SHA256) {
      throw new Error(`${pin.NAME}: expected ${pin.BYTES} bytes and SHA-256 ${pin.SHA256}, got ${bytes.byteLength} and ${hash}`);
    }
    inputRecord[key] = { name: pin.NAME, bytes: pin.BYTES, sha256: pin.SHA256 };
  }
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const parsed: Record<SampleId, Parsed> = {
    "1": parse(decoder.decode(inputs.exp1), "1"),
    "2": parse(decoder.decode(inputs.exp2), "2"),
  };
  const targets = ITEMS.TARGETS;
  const missing1 = new Set<string>(ITEMS.EXP1_MISSING);
  const gates: Gate[] = [];

  // G1: persons, and exactly one outcome per person and scored target (attention items too in sample 2).
  const persons = { "1": parsed["1"].outcomes.size, "2": parsed["2"].outcomes.size };
  const unresolved: string[] = [];
  const matrix: Record<SampleId, (number | null)[][]> = { "1": [], "2": [] };
  for (const sample of ["1", "2"] as const) {
    const needed = sample === "2" ? [...targets, ...ITEMS.ATTENTION] : targets;
    for (const byTarget of parsed[sample].outcomes.values()) {
      const row: (number | null)[] = [];
      for (const target of needed) {
        const list = byTarget.get(target) ?? [];
        if (list.length !== 1) {
          unresolved.push(`${sample}:${target}:${list.length}`);
          continue;
        }
        if (!targets.includes(target)) continue;
        const outcome = list[0] as Outcome;
        const score = outcome.kind === "timeout" ? SCORE.TIMEOUT : outcome.correct === 1 ? SCORE.CORRECT : SCORE.WRONG;
        row.push(sample === "1" && missing1.has(target) ? null : score);
      }
      if (row.length === targets.length) matrix[sample].push(row);
    }
  }
  gates.push({
    id: "G1",
    passed: persons["1"] === DATASET.PERSONS["1"] && persons["2"] === DATASET.PERSONS["2"] && unresolved.length === 0,
    value: { persons, unresolved: unresolved.length },
    expected: { persons: DATASET.PERSONS, unresolved: 0 },
  });

  // G2: trial and timeout counts against the article.
  const counts = {
    exp1Trials: parsed["1"].trials,
    exp1Timeouts: parsed["1"].timeouts,
    exp2Trials: parsed["2"].trials,
    exp2Timeouts: parsed["2"].timeouts,
  };
  const expectedCounts = {
    exp1Trials: GATES.EXP1_TRIALS,
    exp1Timeouts: GATES.EXP1_TIMEOUTS,
    exp2Trials: GATES.EXP2_TRIALS,
    exp2Timeouts: GATES.EXP2_TIMEOUTS,
  };
  gates.push({
    id: "G2",
    passed: JSON.stringify(counts) === JSON.stringify(expectedCounts),
    value: counts,
    expected: expectedCounts,
  });

  // G3: one option order per target and file, the same in both files except EXP1_MISSING, one answer among the options.
  const textProblems: string[] = [];
  const items: { target: string; options: string[]; answer: string }[] = [];
  for (const target of targets) {
    const o1 = [...(parsed["1"].options.get(target) ?? [])];
    const o2 = [...(parsed["2"].options.get(target) ?? [])];
    const a2 = [...(parsed["2"].answers.get(target) ?? [])];
    if (o1.length !== 1) textProblems.push(`${target}: ${o1.length} option orders in sample 1`);
    if (o2.length !== 1) textProblems.push(`${target}: ${o2.length} option orders in sample 2`);
    if (o1.length === 1 && o2.length === 1 && (o1[0] === o2[0]) === missing1.has(target)) {
      textProblems.push(`${target}: options ${missing1.has(target) ? "equal" : "differ"} between the samples`);
    }
    const options = (o2[0] ?? "").split("\t");
    if (a2.length !== 1 || !options.includes(a2[0] as string) || options.length !== ITEMS.OPTIONS) {
      textProblems.push(`${target}: answer ${a2.join("|")} not one of the options`);
    }
    items.push({ target, options, answer: a2[0] ?? "" });
  }
  gates.push({ id: "G3", passed: textProblems.length === 0, value: textProblems, expected: [] });

  // G4: the experiment 2 KR-20 of the 30 items, against the article.
  const complete2 = matrix["2"].map((row) => row.map((x) => x as number));
  const k = complete2.length >= 2 ? round(kr20(complete2), GATES.KR20_DECIMALS) : Number.NaN;
  gates.push({ id: "G4", passed: k === GATES.EXP2_KR20, value: k, expected: GATES.EXP2_KR20 });

  const passed = gates.every((g) => g.passed);
  const files: Record<string, string> = {};
  if (passed) {
    files[DATASET.ITEMS] =
      ["position,target,option1,option2,option3,option4,answer", ...items.map((it, i) => [String(i + 1), it.target, ...it.options, it.answer].map(csvField).join(","))].join("\n") + "\n";
    const lines: string[] = [];
    for (const sample of ["1", "2"] as const) {
      for (const row of matrix[sample]) lines.push([sample, ...row.map((x) => (x === null ? "" : String(x)))].join(","));
    }
    lines.sort();
    files[DATASET.RESPONSES] = [["sample", ...targets].join(","), ...lines].join("\n") + "\n";
    const totals: Record<string, unknown> = {};
    for (const sample of ["1", "2"] as const) {
      let timeouts = 0;
      for (const byTarget of parsed[sample].outcomes.values()) {
        for (const target of targets) {
          if (sample === "1" && missing1.has(target)) continue;
          if (byTarget.get(target)?.[0]?.kind === "timeout") timeouts++;
        }
      }
      totals[sample] = {
        persons: matrix[sample].length,
        items: targets.length,
        missingCells: matrix[sample].reduce((s, row) => s + row.filter((x) => x === null).length, 0),
        scoredTimeouts: timeouts,
      };
    }
    files[DATASET.SAMPLE_TOTALS] = json(totals);
  }
  const record = {
    source: { project: SOURCE.PROJECT, articleDoi: SOURCE.ARTICLE_DOI, license: SOURCE.LICENSE, retrieved: SOURCE.RETRIEVED },
    inputs: inputRecord,
    gates,
    passed,
    outputs: Object.fromEntries(Object.entries(files).map(([name, text]) => [name, sha256(text)])),
    codeHash: codeHash(),
  };
  files[DATASET.GATE_RECORD] = json(record);
  return { passed, gates, files };
}

function main(argv: readonly string[]): number {
  const folder = argv.find((a) => !a.startsWith("--"));
  const check = argv.includes("--check");
  if (!folder) {
    console.error("usage: node tools/vocabulary/extract.ts <folder> [--check]");
    return 2;
  }
  const inputs: Inputs = {
    exp1: readFileSync(join(folder, SOURCE.FILES.exp1.NAME)),
    exp2: readFileSync(join(folder, SOURCE.FILES.exp2.NAME)),
  };
  const result = extract(inputs);
  for (const g of result.gates) console.log(`${g.id} ${g.passed ? "pass" : "FAIL"} ${JSON.stringify(g.value)}`);
  if (check) {
    let same = true;
    for (const [name, text] of Object.entries(result.files)) {
      const committed = readFileSync(join(OUTPUT_DIR, name), "utf8").replace(/\r\n/g, "\n");
      if (committed !== text) {
        console.error(`${name}: differs from the committed file`);
        same = false;
      }
    }
    console.log(same ? "check: all files match" : "check: files differ");
    return same && result.passed ? 0 : 1;
  }
  for (const [name, text] of Object.entries(result.files)) writeFileSync(join(OUTPUT_DIR, name), text);
  return result.passed ? 0 : 1;
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2));
