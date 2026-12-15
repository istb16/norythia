/**
 * Reads ds-012 and runs the input check H1 of the vocabulary task (#13). CI
 * has no source files, so this checks the committed files only: their shape,
 * the counts of `rule.ts`, the agreement of the files with each other, and
 * the gate record (all gates passed, output hashes, the extract's `codeHash`).
 * The comparison with the source files is `node tools/vocabulary/extract.ts
 * <folder> --check`, run by hand.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { codeHash, parseCsv } from "./extract.ts";
import { DATASET, ITEMS } from "./rule.ts";

export class HardStop extends Error {
  readonly id: string;

  constructor(id: string, detail: string) {
    super(`${id}: ${detail}`);
    this.name = "HardStop";
    this.id = id;
  }
}

export type SampleId = "1" | "2";
export type Score = 0 | 1 | null;
export type Person = { readonly sample: SampleId; readonly scores: readonly Score[] };
export type Item = { readonly target: string; readonly options: readonly string[]; readonly answer: string };
export type Dataset = { readonly persons: readonly Person[]; readonly items: readonly Item[] };

const DIR = new URL(`../../docs/reference/datasets/${DATASET.ID}/`, import.meta.url);

export function readDatasetFile(name: string): string {
  return readFileSync(new URL(name, DIR), "utf8").replace(/\r\n/g, "\n");
}

const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");

function fail(message: string): never {
  throw new HardStop("H1", message);
}

/** Parses and checks the responses and the items; throws `HardStop` H1 on any mismatch. */
export function parseDataset(responsesText: string, itemsText: string): Dataset {
  const [header, ...rows] = parseCsv(responsesText.replace(/\n$/, ""));
  const expectedHeader = ["sample", ...ITEMS.TARGETS];
  if (JSON.stringify(header) !== JSON.stringify(expectedHeader)) fail("responses header");
  const lines = responsesText.replace(/\n$/, "").split("\n").slice(1);
  if (lines.some((l, i) => i > 0 && (lines[i - 1] as string) > l)) fail("responses rows are not sorted");
  const missingColumns = new Set(ITEMS.EXP1_MISSING.map((t) => ITEMS.TARGETS.indexOf(t)));
  const persons: Person[] = rows.map((r, i) => {
    if (r.length !== expectedHeader.length) fail(`row ${i + 1}: ${r.length} fields`);
    const sample = r[0];
    if (sample !== "1" && sample !== "2") fail(`row ${i + 1}: sample ${sample}`);
    const scores = r.slice(1).map((x, j): Score => {
      if (x === "") {
        if (sample === "1" && missingColumns.has(j)) return null;
        fail(`row ${i + 1}: empty score in column ${j + 1}`);
      }
      if (sample === "1" && missingColumns.has(j)) fail(`row ${i + 1}: column ${j + 1} must be empty in sample 1`);
      if (x !== "0" && x !== "1") fail(`row ${i + 1}: score ${x}`);
      return x === "1" ? 1 : 0;
    });
    return { sample, scores };
  });
  for (const sample of ["1", "2"] as const) {
    const n = persons.filter((p) => p.sample === sample).length;
    if (n !== DATASET.PERSONS[sample]) fail(`sample ${sample}: ${n} persons, expected ${DATASET.PERSONS[sample]}`);
  }
  const [itemHeader, ...itemRows] = parseCsv(itemsText.replace(/\n$/, ""));
  if (JSON.stringify(itemHeader) !== JSON.stringify(["position", "target", "option1", "option2", "option3", "option4", "answer"])) {
    fail("items header");
  }
  if (itemRows.length !== ITEMS.TARGETS.length) fail(`${itemRows.length} items`);
  const items: Item[] = itemRows.map((r, i) => {
    const [position, target, o1, o2, o3, o4, answer] = r as [string, string, string, string, string, string, string];
    const options = [o1, o2, o3, o4];
    if (position !== String(i + 1) || target !== ITEMS.TARGETS[i]) fail(`item ${i + 1}: ${position} ${target}`);
    if (new Set(options).size !== ITEMS.OPTIONS || options.some((o) => o === "")) fail(`item ${target}: options`);
    if (options.filter((o) => o === answer).length !== 1) fail(`item ${target}: answer ${answer}`);
    return { target, options, answer };
  });
  return { persons, items };
}

type Totals = Record<SampleId, { persons: number; items: number; missingCells: number; scoredTimeouts: number }>;

/** H1 on the committed files: shape, counts, agreement and the gate record. */
export function loadDataset(read: (name: string) => string = readDatasetFile, currentCodeHash: () => string = codeHash): Dataset {
  const responsesText = read(DATASET.RESPONSES);
  const itemsText = read(DATASET.ITEMS);
  const totalsText = read(DATASET.SAMPLE_TOTALS);
  const dataset = parseDataset(responsesText, itemsText);
  const totals = JSON.parse(totalsText) as Totals;
  for (const sample of ["1", "2"] as const) {
    const persons = dataset.persons.filter((p) => p.sample === sample);
    const t = totals[sample];
    const missing = persons.reduce((s, p) => s + p.scores.filter((x) => x === null).length, 0);
    if (!t || t.persons !== persons.length || t.items !== ITEMS.TARGETS.length || t.missingCells !== missing) {
      fail(`sample totals of sample ${sample}`);
    }
    if (!Number.isInteger(t.scoredTimeouts) || t.scoredTimeouts < 0) fail(`scored timeouts of sample ${sample}`);
  }
  const record = JSON.parse(read(DATASET.GATE_RECORD)) as {
    passed: boolean;
    gates: { id: string; passed: boolean }[];
    outputs: Record<string, string>;
    codeHash: string;
  };
  if (!record.passed || record.gates.length !== 4 || record.gates.some((g) => !g.passed)) fail("a gate of the extract did not pass");
  const expectedOutputs = {
    [DATASET.ITEMS]: sha256(itemsText),
    [DATASET.RESPONSES]: sha256(responsesText),
    [DATASET.SAMPLE_TOTALS]: sha256(totalsText),
  };
  for (const [name, hash] of Object.entries(expectedOutputs)) {
    if (record.outputs[name] !== hash) fail(`${name} does not match the gate record`);
  }
  if (Object.keys(record.outputs).length !== 3) fail("gate record outputs");
  if (record.codeHash !== currentCodeHash()) fail("the extract code changed after the files were written; rerun the extract");
  return dataset;
}
