import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  extract,
  isCompleted,
  main,
  MAX_FIELD_LENGTH,
  MAX_PROCESSED_LINES,
  MAX_RAW_LINES,
  PROCESSED_HEADER,
  RAW_HEADERS,
  TARGETS,
  trialScore,
  type Condition,
  type Extraction,
  type Inputs,
  type Pins,
  type RawTrial,
  type Targets,
} from "./extract.ts";
import { DATASET, DESIGN } from "./rule.ts";

// Small synthetic raw and processed files with the source's shape: the
// pinned headers, `;` separators, CRLF line ends, records from a demographic
// row to an experience row, and 24 processed rows per block. No real data.

type Trial = {
  readonly n: 2 | 8;
  readonly answers: readonly number[];
  readonly correct: readonly number[];
  readonly model: number;
  readonly rt: number;
  readonly angle: number;
  readonly angles: readonly number[];
};

type Person = {
  readonly id: string;
  readonly file?: "men" | "women";
  readonly age?: number;
  readonly sex?: "male" | "female";
  /** The sex written in the processed file, when it differs from the raw one. */
  readonly processedSex?: "male" | "female";
  /** The education written in the processed file, when it differs from the raw one. */
  readonly processedEducation?: string;
  /** The experience written in the processed file, when it differs from the raw one. */
  readonly processedExperience?: "yes" | "no";
  readonly education?: string;
  readonly experience?: "yes" | "no";
  readonly acute?: "yes" | "no" | "NA";
  readonly chronic?: "yes" | "no" | "NA";
  readonly outlier?: boolean;
  readonly order?: readonly Condition[];
  /** Trials per block, in block order; defaults to one completed trial per block. */
  readonly blocks?: readonly (readonly Trial[])[];
  /** Write processed rows of trials with no selection with an NA reaction time (as if unreached). */
  readonly dropMissReactionTimes?: boolean;
};

let nextRt = 10_000;
const CORRECT_2 = [0, 1];
const CORRECT_8 = [1, 0, 1, 0, 1, 0, 1, 0];

/** A trial with explicit selections (1 = selected), the source's angle shapes, and a fresh reaction time. */
function trial(n: 2 | 8, answers: readonly number[], options: { model?: number; rt?: number; paired?: boolean } = {}): Trial {
  const paired = options.paired ?? false;
  return {
    n,
    answers,
    correct: n === 2 ? CORRECT_2 : CORRECT_8,
    model: options.model ?? 2,
    rt: options.rt ?? nextRt++,
    angle: paired ? 45 : 0,
    angles: paired ? (n === 2 ? [90, 270] : [0, 0, 90, 270, 270, 90, 180, 180]) : Array.from({ length: n }, () => 90),
  };
}

/** A completed 2-alternative trial scoring `score` (0 or 1). */
const two = (score: number, options: { model?: number; paired?: boolean } = {}) =>
  trial(2, score === 1 ? [0, 1] : [1, 0], options);

/** A completed 8-alternative trial with `right` correct of its 4 selections. */
function eight(right: number, options: { model?: number; paired?: boolean } = {}): Trial {
  const answers = [0, 0, 0, 0, 0, 0, 0, 0];
  for (let i = 0; i < right; i++) answers[2 * i] = 1;
  for (let i = 0; i < 4 - right; i++) answers[2 * i + 1] = 1;
  return trial(8, answers, options);
}

const ORDER: readonly Condition[] = ["2-mixed", "8-mixed", "2-paired", "8-paired"];

function defaultBlocks(order: readonly Condition[]): Trial[][] {
  return order.map((c) => {
    const paired = c.endsWith("paired");
    return c.startsWith("2") ? [two(1, { paired }), two(0, { paired, model: 3 })] : [eight(3, { paired })];
  });
}

type Optional = "processedSex" | "processedEducation" | "processedExperience" | "dropMissReactionTimes";
type Full = Required<Omit<Person, Optional>> & Pick<Person, Optional>;

function full(p: Person): Full {
  const order = p.order ?? ORDER;
  return {
    file: "men",
    age: 40,
    sex: "male",
    education: "Abitur",
    experience: "no",
    acute: "NA",
    chronic: "NA",
    outlier: false,
    blocks: defaultBlocks(order),
    ...p,
    order,
  };
}

const list = (a: readonly number[]) => `[${a.join(", ")}]`;

function rawLine(file: "men" | "women", fields: Record<string, string>): string {
  return RAW_HEADERS[file]
    .split(";")
    .map((name) => (name === "" ? "" : (fields[name] ?? "")))
    .join(";");
}

function trialLine(file: "men" | "women", block: string, t: Trial, item: number): string {
  const correctAnswers = t.answers.map((a, i) => (a === t.correct[i] ? 1 : 0));
  return rawLine(file, {
    aaBlock: block,
    angle: String(t.angle),
    anglesArray: list(t.angles),
    answers: list(t.answers),
    correctAnswers: list(correctAnswers),
    correctStimuli: list(t.correct),
    itemNumber: String(item),
    model: String(t.model),
    nStimuli: String(t.n),
    orientation: "a",
    reactionTime: String(t.rt),
    sumCorrect: String(correctAnswers.reduce((s: number, x) => s + x, 0)),
  });
}

/** Raw lines of one complete record: demographic row, one practice trial, main1–main4, experience row. */
function recordLines(p: Full, file: "men" | "women"): string[] {
  const lines = [rawLine(file, { age: String(p.age), education: p.education, sex: p.sex })];
  lines.push(trialLine(file, "practice", trial(2, [0, 1]), 1));
  p.blocks.forEach((trials, b) => trials.forEach((t, i) => lines.push(trialLine(file, `main${b + 1}`, t, i + 1))));
  const flag = (x: string) => (x === "NA" ? "" : x);
  lines.push(rawLine(file, { experience: p.experience, experienceAcute: flag(p.acute), experienceChronic: flag(p.chronic) }));
  return lines;
}

function processedLines(p: Full): string[] {
  const lines: string[] = [];
  const q = (s: string) => `"${s}"`;
  const flag = (x: string) => (x === "NA" ? "NA" : q(x));
  p.blocks.forEach((trials, b) => {
    const [n, type] = (p.order[b] as string).split("-");
    const row = (rt: string, kind: string, model: number) =>
      [
        q(p.id),
        q(`main${b + 1}`),
        n,
        rt,
        "1",
        q(type as string),
        "45",
        q(kind),
        q(`m${model}`),
        "0.5",
        q(p.processedEducation ?? p.education),
        q(p.processedSex ?? p.sex),
        q(p.processedExperience ?? p.experience),
        flag(p.acute),
        flag(p.chronic),
        p.outlier ? "TRUE" : "FALSE",
        "FALSE",
        "FALSE",
        "FALSE",
        "FALSE",
      ].join(";");
    let written = 0;
    for (const t of trials) {
      const score = trialScore(toRaw(t, `main${b + 1}`));
      const chosen = t.answers.some((a) => a === 1);
      const rt = !chosen && p.dropMissReactionTimes ? "NA" : String(t.rt);
      const rows = t.n === 2 ? 1 : 4;
      for (let i = 0; i < rows; i++) lines.push(row(rt, i < score ? "hit" : chosen ? "incorrect" : "miss", t.model));
      written += rows;
    }
    for (; written < DESIGN.BLOCK_MAX; written++) lines.push(row("NA", "miss", 2));
  });
  return lines;
}

function toRaw(t: Trial, block: string): RawTrial {
  return {
    block: block as RawTrial["block"],
    angle: t.angle,
    angles: t.angles,
    answers: t.answers,
    correct: t.correct,
    model: t.model,
    n: t.n,
    reactionTime: t.rt,
  };
}

type Files = { codebook: string; processed: string; men: string; women: string };

function build(
  persons: readonly Person[],
  options: {
    extraRaw?: Partial<Record<"men" | "women", string[]>>;
    rawOnly?: Person[];
    /** Ids whose raw record is left out, as if the processed file had an id with no record. */
    skipRaw?: string[];
    reverse?: boolean;
  } = {},
): Files {
  const all = persons.map(full);
  const rawFile = (file: "men" | "women") => {
    const own = [...all.filter((p) => !(options.skipRaw ?? []).includes(p.id)), ...(options.rawOnly ?? []).map(full)].filter(
      (p) => p.file === file,
    );
    const records = own.map((p) => recordLines(p, file));
    if (options.reverse) records.reverse();
    const lines = [RAW_HEADERS[file], ...(options.extraRaw?.[file] ?? []), ...records.flat()];
    return `${lines.join("\r\n")}\r\n`;
  };
  const rows = all.flatMap(processedLines);
  if (options.reverse) rows.reverse();
  return {
    codebook: "Raw data (one row for each trial)\r\n",
    processed: `${[PROCESSED_HEADER, ...rows].join("\r\n")}\r\n`,
    men: rawFile("men"),
    women: rawFile("women"),
  };
}

const md5 = (b: Uint8Array) => createHash("md5").update(b).digest("hex");
const sha = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");

function inputsOf(f: Files): Inputs {
  return {
    codebook: Buffer.from(f.codebook),
    processed: Buffer.from(f.processed),
    men: Buffer.from(f.men),
    women: Buffer.from(f.women),
  };
}

function pinsOf(inputs: Inputs): Pins {
  const pin = (name: string, b: Uint8Array) => ({ NAME: name, BYTES: b.length, MD5: md5(b), SHA256: sha(b) });
  return {
    codebook: pin("Codebook.txt", inputs.codebook),
    processed: pin("datasetFull.csv", inputs.processed),
    men: pin("men-anonymized.csv", inputs.men),
    women: pin("women-anonymized.csv", inputs.women),
  };
}

/** Targets that the synthetic set meets, unless a test overrides some. */
function targetsFor(persons: readonly Person[], change: Partial<Targets> = {}): Targets {
  const all = persons.map(full);
  const nonOutliers = all.filter((p) => !p.outlier);
  const selected = nonOutliers.filter((p) => p.acute !== "yes" && p.chronic !== "yes");
  const ages = selected.map((p) => p.age);
  const mean = ages.reduce((s, a) => s + a, 0) / ages.length;
  const sd = Math.sqrt(ages.reduce((s, a) => s + (a - mean) ** 2, 0) / (ages.length - 1));
  return {
    ...TARGETS,
    ids: all.length,
    nonOutliers: nonOutliers.length,
    selected: selected.length,
    women: selected.filter((p) => p.sex === "female").length,
    men: selected.filter((p) => p.sex === "male").length,
    ageMean: Number(mean.toFixed(2)),
    ageSd: Number((Number.isFinite(sd) ? sd : 0).toFixed(2)),
    ageMin: 18,
    minCell: 1,
    maxMatchableShare: 1,
    ...change,
  };
}

function run(persons: readonly Person[], options: Parameters<typeof build>[1] = {}, change: Partial<Targets> = {}): Extraction {
  const inputs = inputsOf(build(persons, options));
  return extract(inputs, pinsOf(inputs), targetsFor(persons, change));
}

/** Like `run`, with one edit of the generated files before extraction (the pins follow the edited bytes). */
function runEdited(persons: readonly Person[], edit: (f: Files) => Files, change: Partial<Targets> = {}): Extraction {
  const inputs = inputsOf(edit(build(persons)));
  return extract(inputs, pinsOf(inputs), targetsFor(persons, change));
}

const gate = (e: Extraction, id: string) => e.gates.find((g) => g.id === id);
const text = (e: Extraction, name: string) => String(e.files[name]);
const parsed = (e: Extraction, name: string) => JSON.parse(text(e, name)) as Record<string, unknown>;
const scoreRows = (e: Extraction) => text(e, DATASET.SCORES).trim().split("\n").slice(1);

const BASE: Person[] = [
  { id: "id1", age: 30 },
  { id: "id2", age: 50, sex: "female", file: "women" },
  { id: "id3", age: 41 },
];

describe("record boundaries and the link", () => {
  it("links every id to its record, ignoring dropouts and blank rows", () => {
    const dropout = [rawLine("men", { age: "33", education: "Abitur", sex: "male" }), trialLine("men", "main1", two(1), 1)];
    const blank = rawLine("men", {});
    const e = run(BASE, { extraRaw: { men: [blank, ...dropout, blank] } });
    expect(e.passed).toBe(true);
    expect(gate(e, "G1")?.value).toMatchObject({ ids: 3, completeRecords: 3, linked: 3, unmatchedRecords: 0 });
    const record = parsed(e, DATASET.GATE_RECORD) as { structure: { men: Record<string, number> } };
    expect(record.structure.men).toMatchObject({ blank: 2, demographic: 3, experience: 2, complete: 2, incomplete: 1 });
  });

  it("allows one complete raw record without an id, not two", () => {
    const extra = [{ id: "x1", age: 60 }];
    expect(gate(run(BASE, { rawOnly: extra }), "G1")?.passed).toBe(true);
    expect(gate(run(BASE, { rawOnly: [...extra, { id: "x2", age: 61 }] }), "G1")?.passed).toBe(false);
  });

  it("needs a processed miss row with a finite reaction time to link a trial with no selection", () => {
    const blocks = defaultBlocks(ORDER).map((b, i) => (i === 0 ? [...b, trial(2, [0, 0])] : b));
    const persons = [...BASE, { id: "id4", blocks }];
    expect(run(persons).passed).toBe(true);
    const without = run([...BASE, { id: "id4", blocks, dropMissReactionTimes: true }]);
    expect(gate(without, "G1")?.passed).toBe(false);
    expect(gate(without, "G1")?.value).toMatchObject({ idsWithoutRecord: 1 });
  });

  it("links a female demographic row inside the men file by its own sex value", () => {
    const persons = [...BASE, { id: "id4", sex: "female" as const, file: "men" as const, age: 35 }];
    const e = run(persons);
    expect(e.passed).toBe(true);
    expect((parsed(e, DATASET.SAMPLE_TOTALS).selected as { women: number }).women).toBe(2);
  });

  it("fails G1 on a sex mismatch", () => {
    const e = run([...BASE, { id: "id4", processedSex: "female" }]);
    expect(gate(e, "G1")?.passed).toBe(false);
    expect(e.passed).toBe(false);
  });

  it("fails G1 on an education or an experience mismatch", () => {
    const education = run([...BASE, { id: "id4", processedEducation: "Promotion" }]);
    expect(gate(education, "G1")?.passed).toBe(false);
    expect(gate(education, "G1")?.value).toMatchObject({ idsWithoutRecord: 1 });
    const experience = run([...BASE, { id: "id4", experience: "no", processedExperience: "yes" }]);
    expect(gate(experience, "G1")?.passed).toBe(false);
    expect(gate(experience, "G1")?.value).toMatchObject({ idsWithoutRecord: 1 });
  });

  it("links two ids with the same keys when their records differ in education or in experience", () => {
    const shared = defaultBlocks(ORDER);
    for (const other of [{ education: "Promotion" }, { experience: "yes" as const, acute: "no" as const, chronic: "no" as const }]) {
      const e = run([...BASE, { id: "id4", blocks: shared }, { id: "id5", blocks: shared, ...other }]);
      expect(gate(e, "G1")?.value).toMatchObject({ idsWithSeveralRecords: 0, recordsWithSeveralIds: 0, linked: 5, idsWithoutRecord: 0 });
      expect(gate(e, "G1")?.passed).toBe(true);
    }
  });

  it("fails G1 when two ids have the same keys, or one id matches two records", () => {
    const shared = defaultBlocks(ORDER);
    const twins = run([...BASE, { id: "id4", blocks: shared }, { id: "id5", blocks: shared }]);
    expect(gate(twins, "G1")?.value).toMatchObject({ idsWithSeveralRecords: 2, recordsWithSeveralIds: 2 });
    expect(gate(twins, "G1")?.passed).toBe(false);
    const one = run([...BASE, { id: "id4", blocks: shared }], { rawOnly: [{ id: "copy", blocks: shared }] });
    expect(gate(one, "G1")?.value).toMatchObject({ idsWithSeveralRecords: 1, recordsWithSeveralIds: 0 });
    expect(gate(one, "G1")?.passed).toBe(false);
  });

  it("fails G1 when one raw record matches two ids", () => {
    const shared = defaultBlocks(ORDER);
    const e = run([...BASE, { id: "id4", blocks: shared }, { id: "id5", blocks: shared }], { skipRaw: ["id5"] });
    expect(gate(e, "G1")?.value).toMatchObject({ idsWithoutRecord: 0, idsWithSeveralRecords: 0, recordsWithSeveralIds: 1, linked: 3, ids: 5 });
    expect(gate(e, "G1")?.passed).toBe(false);
  });

  it("fails G1 when the processed block size differs from the raw one", () => {
    // The processed file puts 8-alternative blocks where the raw file has 2-alternative ones, and the reverse.
    const swapped: Condition[] = ["8-mixed", "2-mixed", "2-paired", "8-paired"];
    const e = run([...BASE, { id: "id4", blocks: defaultBlocks(ORDER), order: swapped }]);
    expect(gate(e, "G1")?.value).toMatchObject({ blockSizeMismatches: 2, idsWithoutRecord: 0, idsWithSeveralRecords: 0 });
    expect(gate(e, "G1")?.passed).toBe(false);
    expect(Object.keys(e.files)).toEqual([DATASET.GATE_RECORD]);
  });

  it("links a trial with the source's negative reaction time", () => {
    const blocks = defaultBlocks(ORDER).map((b, i) => (i === 0 ? [trial(2, [0, 1], { rt: -5468 }), ...b.slice(1)] : b));
    const e = run([...BASE, { id: "id4", blocks }]);
    expect(e.passed).toBe(true);
    expect(gate(e, "G1")?.value).toMatchObject({ linked: 4, idsWithoutRecord: 0 });
    expect(gate(e, "G4")?.value).toEqual({ mismatchedTrialKeys: 0 });
  });

  it("writes only the gate record when a gate fails", () => {
    const e = run([...BASE, { id: "id4", processedSex: "female" }]);
    expect(Object.keys(e.files)).toEqual([DATASET.GATE_RECORD]);
    expect((parsed(e, DATASET.GATE_RECORD) as { passed: boolean; outputs: object }).outputs).toEqual({});
  });
});

describe("checks of the inputs", () => {
  it("stops on a wrong hash or a changed header", () => {
    const inputs = inputsOf(build(BASE));
    const pins = pinsOf(inputs);
    expect(() => extract(inputs, { ...pins, men: { ...pins.men, SHA256: "0".repeat(64) } }, targetsFor(BASE))).toThrow(
      /SHA-256/,
    );
    expect(() => extract(inputs, { ...pins, women: { ...pins.women, MD5: "0".repeat(32) } }, targetsFor(BASE))).toThrow(/MD5/);
    expect(() => extract(inputs, { ...pins, processed: { ...pins.processed, BYTES: 1 } }, targetsFor(BASE))).toThrow(/bytes/);
    const files = build(BASE);
    const changed = { ...files, men: files.men.replace("aaBlock;age", "aaBlock;Age") };
    const changedInputs = inputsOf(changed);
    expect(() => extract(changedInputs, pinsOf(changedInputs), targetsFor(BASE))).toThrow(/men: header/);
  });

  const parseFails = (edit: (f: Files) => Files, message: RegExp) => {
    const inputs = inputsOf(edit(build(BASE)));
    expect(() => extract(inputs, pinsOf(inputs), targetsFor(BASE))).toThrow(message);
  };

  it("stops on an answers array of the wrong length", () => {
    parseFails((f) => ({ ...f, men: f.men.replace(";[0, 1];;", ";[0, 1, 0];;") }), /trial row: .*answers/);
  });

  it("stops on a value of 2 in an array", () => {
    parseFails((f) => ({ ...f, men: f.men.replace(";[0, 1];;", ";[0, 2];;") }), /trial row: .*answers/);
  });

  it("stops on an over-long field", () => {
    parseFails((f) => ({ ...f, men: f.men.replace(";Abitur;", `;${"A".repeat(MAX_FIELD_LENGTH + 1)};`) }), /demographic row/);
  });

  it("stops on an unknown block name", () => {
    parseFails((f) => ({ ...f, men: f.men.replace("\r\nmain2;", "\r\nmain5;") }), /trial row: .*aaBlock/);
    parseFails((f) => ({ ...f, processed: f.processed.replace(';"main2";', ';"main5";') }), /processed line .*block/);
  });

  /** Edit the processed data rows (without the header). */
  const editRows = (f: Files, edit: (rows: string[][]) => string[][]): Files => {
    const [header, ...rows] = f.processed.trimEnd().split("\r\n");
    const out = edit(rows.map((r) => r.split(";"))).map((r) => r.join(";"));
    return { ...f, processed: `${[header, ...out].join("\r\n")}\r\n` };
  };
  const rowsOf = (rows: string[][], id: string, block: string) => rows.filter((r) => r[0] === `"${id}"` && r[1] === `"${block}"`);

  it("stops when a person field changes between the processed rows of one id", () => {
    parseFails((f) => ({ ...f, processed: f.processed.replace(';"male";', ';"female";') }), /sex differs within id1/);
    parseFails((f) => ({ ...f, processed: f.processed.replace(';"Abitur";', ';"Promotion";') }), /education differs within id1/);
  });

  it("stops when a block has two conditions", () => {
    parseFails(
      (f) =>
        editRows(f, (rows) => {
          (rowsOf(rows, "id1", "main1")[1] as string[])[2] = "8";
          return rows;
        }),
      /id1 main1 has two conditions/,
    );
  });

  it("stops when one condition is repeated across blocks", () => {
    parseFails(
      (f) =>
        editRows(f, (rows) => {
          const first = rowsOf(rows, "id1", "main1")[0] as string[];
          for (const r of rowsOf(rows, "id1", "main2")) {
            r[2] = first[2] as string;
            r[5] = first[5] as string;
          }
          return rows;
        }),
      /id1 does not have one block of each condition/,
    );
  });

  it("stops when a block does not have 24 rows", () => {
    parseFails(
      (f) =>
        editRows(f, (rows) => {
          const gone = rowsOf(rows, "id1", "main1")[0] as string[];
          return rows.filter((r) => r !== gone);
        }),
      /id1 main1 has 23 rows, not 24/,
    );
  });

  it("stops on a trial row or an experience row outside a record", () => {
    const insert = (line: string) => (f: Files) => ({ ...f, men: f.men.replace("\r\n", `\r\n${line}\r\n`) });
    parseFails(insert(trialLine("men", "main1", two(1), 1)), /a trial row outside a record/);
    parseFails(insert(rawLine("men", { experience: "no" })), /an experience row outside a record/);
  });

  it("stops on a row that closes a record twice", () => {
    const stray = rawLine("men", { experience: "no" });
    parseFails((f) => ({ ...f, men: f.men.replace(/\r\n$/, `\r\n${stray}\r\n`) }), /an experience row outside a record/);
  });

  it("stops on an invalid education, sex, age or experience value", () => {
    const insert = (line: string) => (f: Files) => ({ ...f, men: f.men.replace("\r\n", `\r\n${line}\r\n`) });
    parseFails(insert(rawLine("men", { age: "40", education: "Nope", sex: "male" })), /demographic row: .*education/);
    parseFails(insert(rawLine("men", { age: "40", education: "Abitur", sex: "other" })), /demographic row: .*sex/);
    parseFails(insert(rawLine("men", { age: "121", education: "Abitur", sex: "male" })), /demographic row: .*age/);
    parseFails(insert(rawLine("men", { age: "x", education: "Abitur", sex: "male" })), /demographic row: .*age/);
    parseFails(insert(rawLine("men", { experience: "maybe" })), /experience row: .*experience/);
  });

  it("stops on a file with more lines than the cap", () => {
    parseFails((f) => ({ ...f, men: `${f.men}${"\r\n".repeat(MAX_RAW_LINES)}` }), /men: \d+ lines, more than 100000/);
    parseFails(
      (f) => ({ ...f, processed: `${f.processed}${"\r\n".repeat(MAX_PROCESSED_LINES)}` }),
      /processed: \d+ lines, more than 200000/,
    );
  });

  it("stops on a row of no known kind, a wrong field count or a missing final line break", () => {
    parseFails((f) => ({ ...f, men: f.men.replace(/\r\n$/, "\r\n;;;;;;;;;;;;;;;;;;;;x\r\n") }), /no known kind/);
    parseFails((f) => ({ ...f, women: f.women.replace(/\r\n$/, "\r\n;;\r\n") }), /3 fields/);
    parseFails((f) => ({ ...f, processed: f.processed.replace(/\r\n$/, "") }), /line break/);
  });
});

describe("selection", () => {
  it("keeps exactly the non-outliers without acute or chronic experience; a flag of \"no\" is not true", () => {
    const persons: Person[] = [
      { id: "id1", age: 30 },
      { id: "id2", age: 31, experience: "yes", acute: "yes", chronic: "no" },
      { id: "id3", age: 32, experience: "yes", acute: "no", chronic: "yes" },
      { id: "id4", age: 33, experience: "yes", acute: "yes", chronic: "yes" },
      { id: "id5", age: 34, experience: "yes", acute: "no", chronic: "no" },
      { id: "id6", age: 35, outlier: true },
      { id: "id7", age: 36, outlier: true, experience: "yes", acute: "yes", chronic: "no" },
      { id: "id8", age: 37, outlier: true, experience: "yes", acute: "no", chronic: "yes" },
    ];
    const e = run(persons);
    expect(e.passed).toBe(true);
    expect(gate(e, "G2")?.value).toEqual({ ids: 8, nonOutliers: 5, selected: 2 });
    const totals = parsed(e, DATASET.SAMPLE_TOTALS);
    expect(totals).toMatchObject({ ids: 8, nonOutliers: 5, experienceYes: 4, experienceNo: 1, excludedForExperience: 3 });
    expect(totals.selected).toEqual({ n: 2, women: 0, men: 2, ageMin: 30, ageMax: 34, ageMean: 32, ageSd: 2.83 });
    // Rows of the non-outliers only; the selected flag marks id1 and id5.
    expect(scoreRows(e)).toHaveLength(5);
    expect(scoreRows(e).filter((r) => r.endsWith(",1"))).toHaveLength(2);
  });
});

describe("scores", () => {
  it("scores 8-alternative trials by correct selections, and 0 with more selections than correct alternatives", () => {
    for (const right of [0, 1, 3, 4]) expect(trialScore(toRaw(eight(right), "main1"))).toBe(right);
    const five = trial(8, [1, 1, 1, 0, 1, 0, 1, 0]);
    expect(trialScore(toRaw(five, "main1"))).toBe(0);
    expect(isCompleted(toRaw(five, "main1"))).toBe(false);
    expect(trialScore(toRaw(two(1), "main1"))).toBe(1);
    expect(trialScore(toRaw(trial(2, [1, 1]), "main1"))).toBe(0);
  });

  it("scores a partial final row on its selections without completing it; an absent trial adds 0", () => {
    const partial = trial(8, [1, 1, 0, 0, 1, 0, 0, 0]);
    expect(trialScore(toRaw(partial, "main1"))).toBe(2);
    expect(isCompleted(toRaw(partial, "main1"))).toBe(false);
    const blocks: Trial[][] = [
      [two(1), two(1), two(0)],
      [eight(4), eight(1), partial],
      [two(1, { paired: true })],
      [eight(0, { paired: true })],
    ];
    const e = run([{ id: "id1", age: 30, blocks }], {}, { maxBoundShare: 1 });
    expect(e.passed).toBe(true);
    // Columns in DESIGN.CONDITIONS order: 2-mixed, 2-paired, 8-mixed, 8-paired.
    expect(scoreRows(e)).toEqual(["2,1,7,0,1"]);
  });

  it("adds 4 units for a completed 8-alternative trial and none for a partial one", () => {
    const blocks: Trial[][] = [
      [two(1, { model: 5 })],
      [eight(3, { model: 6 }), trial(8, [1, 1, 1, 0, 0, 0, 0, 0], { model: 7 })],
      [two(0, { paired: true, model: 5 })],
      [eight(2, { paired: true, model: 6 })],
    ];
    const e = run([{ id: "id1", age: 30, blocks }], {}, { maxBoundShare: 1 });
    const cells = (parsed(e, DATASET.FIGURE_CELLS).cells as { condition: string; figure: number; units: number; successes: number; persons: number }[])
      .filter((c) => c.units > 0);
    expect(cells).toEqual([
      { condition: "2-mixed", figure: 5, units: 1, successes: 1, persons: 1 },
      { condition: "2-paired", figure: 5, units: 1, successes: 0, persons: 1 },
      { condition: "8-mixed", figure: 6, units: 4, successes: 3, persons: 1 },
      { condition: "8-paired", figure: 6, units: 4, successes: 2, persons: 1 },
    ]);
    expect((parsed(e, DATASET.FIGURE_CELLS).cells as unknown[]).length).toBe(48);
  });

  it("checks the raw scores against the processed hit rows (G4)", () => {
    expect(gate(run(BASE), "G4")?.value).toEqual({ mismatchedTrialKeys: 0 });
    // One processed hit row turned into a miss: the raw score of that key no longer equals the hit rows.
    const e = runEdited(BASE, (f) => ({ ...f, processed: f.processed.replace(';"hit";', ';"miss";') }));
    expect(gate(e, "G4")).toMatchObject({ passed: false, value: { mismatchedTrialKeys: 1 } });
    expect(gate(e, "G1")?.passed).toBe(true);
    expect(Object.keys(e.files)).toEqual([DATASET.GATE_RECORD]);
  });

  it("fails G2 and G3 when the persons differ from the pinned counts, ages or sexes", () => {
    const ok = run(BASE);
    expect(gate(ok, "G2")?.passed).toBe(true);
    expect(gate(ok, "G3")?.passed).toBe(true);
    expect(gate(run(BASE, {}, { ids: 4 }), "G2")?.passed).toBe(false);
    expect(gate(run(BASE, {}, { nonOutliers: 2 }), "G2")?.passed).toBe(false);
    expect(gate(run(BASE, {}, { selected: 2 }), "G2")?.passed).toBe(false);
    // A person aged 41 instead of 40 moves the mean; a woman instead of a man moves the sex split.
    const aged = BASE.map((p) => (p.id === "id3" ? { ...p, age: 42 } : p));
    expect(gate(runEdited(aged, (f) => f, targetsFor(BASE)), "G3")?.passed).toBe(false);
    const swapped = BASE.map((p) => (p.id === "id3" ? { ...p, sex: "female" as const, file: "women" as const } : p));
    expect(gate(runEdited(swapped, (f) => f, targetsFor(BASE)), "G3")?.passed).toBe(false);
    expect(gate(run(BASE, {}, { ageSd: 1 }), "G3")?.passed).toBe(false);
    expect(gate(run(BASE, {}, { women: 2 }), "G3")?.passed).toBe(false);
  });
});

describe("sample totals and the age gate", () => {
  it("fails G5 with ages 3 or 12 among the selected persons; 88 passes and is the maximum", () => {
    expect(gate(run([...BASE, { id: "id4", age: 3 }]), "G5")?.passed).toBe(false);
    expect(gate(run([...BASE, { id: "id4", age: 12 }]), "G5")?.passed).toBe(false);
    const old = run([...BASE, { id: "id4", age: 88 }]);
    expect(gate(old, "G5")?.passed).toBe(true);
    expect((parsed(old, DATASET.SAMPLE_TOTALS).selected as { ageMax: number }).ageMax).toBe(88);
    // An outlier aged 12 is not selected and does not count.
    expect(gate(run([...BASE, { id: "id4", age: 12, outlier: true }]), "G5")?.passed).toBe(true);
  });

  it("tests the age gate at its boundary: 17 fails, 18 passes", () => {
    const at17 = run([...BASE, { id: "id4", age: 17 }]);
    expect(gate(at17, "G5")).toMatchObject({ passed: false, value: { ageMin: 17, minimum: 18 } });
    expect(gate(run([...BASE, { id: "id4", age: 18 }]), "G5")?.passed).toBe(true);
  });

  it("fails G2 and G5 without throwing when every person is an outlier", () => {
    const persons = BASE.map((p) => ({ ...p, outlier: true }));
    const e = run(persons, {}, { selected: 3, nonOutliers: 3 });
    expect(gate(e, "G2")?.passed).toBe(false);
    expect(gate(e, "G5")?.passed).toBe(false);
    expect(e.passed).toBe(false);
    expect(Object.keys(e.files)).toEqual([DATASET.GATE_RECORD]);
  });

  it("writes totals, floor and ceiling shares equal to hand-computed values", () => {
    const top = (paired: boolean) => Array.from({ length: 24 }, () => two(1, { paired }));
    const persons: Person[] = [
      { id: "id1", age: 20, sex: "female", file: "women", blocks: [top(false), [eight(4), eight(4), eight(4), eight(4), eight(4), eight(4)], top(true), [eight(0, { paired: true })]] },
      { id: "id2", age: 30, blocks: [[two(0)], [eight(0)], [two(0, { paired: true })], [eight(0, { paired: true })]] },
      { id: "id3", age: 40 },
      { id: "id4", age: 70 },
    ];
    const e = run(persons);
    expect(e.passed).toBe(true);
    const totals = parsed(e, DATASET.SAMPLE_TOTALS);
    // Ages 20, 30, 40, 70: mean 40, SD √(1400/3) = 21.60.
    expect(totals.selected).toEqual({ n: 4, women: 1, men: 3, ageMin: 20, ageMax: 70, ageMean: 40, ageSd: 21.6 });
    const bounds = parsed(e, DATASET.DESIGN_SUMMARY).scoreBounds as Record<string, Record<string, number>>;
    expect(bounds["2-mixed"]).toEqual({ n: 4, atMin: 1, atMax: 1, shareAtMin: 0.25, shareAtMax: 0.25 });
    expect(bounds["8-mixed"]).toEqual({ n: 4, atMin: 1, atMax: 1, shareAtMin: 0.25, shareAtMax: 0.25 });
    expect(bounds["8-paired"]).toEqual({ n: 4, atMin: 2, atMax: 0, shareAtMin: 0.5, shareAtMax: 0 });
    // Exactly half at an end passes G8; more than half fails.
    expect(gate(e, "G8")?.passed).toBe(true);
    const more = run([...persons, { id: "id5", age: 50, blocks: [[two(1)], [eight(3)], [two(1, { paired: true })], [eight(0, { paired: true })]] }]);
    expect(gate(more, "G8")?.passed).toBe(false);
  });
});

describe("the matchable share and identical persons", () => {
  const same = () => defaultBlocks(ORDER).map((b) => b.map((t) => ({ ...t, rt: nextRt++ })));

  it("gives 1/3 for two persons sharing a score row and one unique row, and fails G6 above the maximum", () => {
    const unique = [[two(0), two(0)], [eight(0)], [two(0, { paired: true })], [eight(0, { paired: true })]];
    const persons: Person[] = [
      { id: "id1", blocks: same() },
      { id: "id2", blocks: same() },
      { id: "id3", blocks: unique },
    ];
    const e = run(persons);
    expect(gate(e, "G6")?.value).toMatchObject({ unique: 1, rows: 3, persons: 3, share: 0.3333 });
    expect(JSON.parse(text(e, DATASET.LINKAGE_GATE))).toMatchObject({ matchableShare: 0.3333, maxMatchableShare: 1 });
    expect(gate(run(persons, {}, { maxMatchableShare: 0.3 }), "G6")?.passed).toBe(false);
    expect(gate(run(persons, {}, { maxMatchableShare: 0.3333 }), "G6")?.passed).toBe(false);
    expect(gate(run(persons, {}, { maxMatchableShare: 0.34 }), "G6")?.passed).toBe(true);
  });

  it("counts an outlier with the same tuple against a committed row, though the outlier's row is not written", () => {
    // id1 has experience, so its committed tuple is (scores, 0); the outlier id2 has the same scores and selected 0.
    const persons: Person[] = [
      { id: "id1", experience: "yes", acute: "yes", chronic: "no", blocks: same() },
      { id: "id2", outlier: true, blocks: same() },
      { id: "id3", blocks: [[two(0), two(0)], [eight(0)], [two(0, { paired: true })], [eight(0, { paired: true })]] },
    ];
    const e = run(persons, {}, { maxBoundShare: 1 });
    expect(e.passed).toBe(true);
    expect(scoreRows(e)).toHaveLength(2);
    // Among the two committed rows alone both would be unique; with the outlier only id3's is.
    expect(gate(e, "G6")?.value).toMatchObject({ unique: 1, rows: 2, persons: 3, share: 0.5 });
    expect(JSON.parse(text(e, DATASET.LINKAGE_GATE))).toMatchObject({ matchableShare: 0.5 });
  });

  it("does not let an outlier with a different selected flag make a committed row non-unique", () => {
    // The same scores, but id1 is selected (1) and the outlier's selected value is 0.
    const persons: Person[] = [
      { id: "id1", blocks: same() },
      { id: "id2", outlier: true, blocks: same() },
    ];
    const e = run(persons, {}, { maxBoundShare: 1 });
    expect(gate(e, "G6")?.value).toMatchObject({ unique: 1, rows: 1, persons: 2, share: 1 });
  });

  it("writes two identical rows for two identical persons and succeeds", () => {
    const e = run([
      { id: "id1", blocks: same() },
      { id: "id2", blocks: same() },
    ]);
    expect(e.passed).toBe(true);
    const rows = scoreRows(e);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toBe(rows[1]);
  });
});

describe("cell sizes", () => {
  it("pools an order seen fewer than the minimum into other and never lists it", () => {
    const other: Condition[] = ["8-paired", "2-paired", "8-mixed", "2-mixed"];
    const third: Condition[] = ["2-paired", "2-mixed", "8-mixed", "8-paired"];
    const persons: Person[] = [
      { id: "id1", age: 30 },
      { id: "id2", age: 31 },
      { id: "id3", age: 32 },
      { id: "id4", age: 33, order: other },
      { id: "id5", age: 34, order: third },
    ];
    const e = run(persons, {}, { minCell: 2 });
    const orders = parsed(e, DATASET.DESIGN_SUMMARY).orders as { cells: { key: string }[]; other: unknown };
    expect(orders.cells.map((c) => c.key)).toEqual([ORDER.join(",")]);
    expect(orders.other).toEqual({ cells: 2, count: 2, persons: 2 });
    expect(JSON.stringify(orders)).not.toContain(other.join(","));
  });

  it("pools a listed cell into other while other is below the minimum", () => {
    const other: Condition[] = ["8-paired", "2-paired", "8-mixed", "2-mixed"];
    const persons: Person[] = [
      { id: "id1", age: 30 },
      { id: "id2", age: 31 },
      { id: "id3", age: 32, order: other },
    ];
    const orders = parsed(run(persons, {}, { minCell: 2 }), DATASET.DESIGN_SUMMARY).orders;
    expect(orders).toEqual({ cells: [], other: { cells: 2, count: 3, persons: 3 } });
  });

  describe("the design summary's cells", () => {
    const over = trial(8, [1, 1, 1, 0, 1, 0, 1, 0], { model: 3, paired: true });
    const blocks: Trial[][] = [
      // 2-mixed: each of the 12 figures twice.
      DESIGN.FIGURES.flatMap((m) => [two(1, { model: m }), two(1, { model: m })]),
      // 8-mixed: 6 distinct figures, three unpaired and three paired trials, so both angle sets occur.
      [2, 3, 4].map((m) => eight(3, { model: m })).concat([5, 6, 7].map((m) => eight(3, { model: m, paired: true }))),
      // 2-paired: one figure 24 times.
      Array.from({ length: 24 }, () => two(1, { model: 2, paired: true })),
      // 8-paired: figure 2 twice, a trial with 5 selections that is not the last.
      [eight(3, { model: 2, paired: true }), over, eight(2, { model: 4, paired: true }), eight(1, { model: 5, paired: true }), eight(4, { model: 6, paired: true }), eight(0, { model: 2, paired: true })],
    ];
    type Cells = { cells: { key: string; count: number; persons: number }[]; other: unknown };
    const summary = () => {
      const e = run([{ id: "id1", blocks }], {}, { maxBoundShare: 1 });
      expect(e.passed).toBe(true);
      return parsed(e, DATASET.DESIGN_SUMMARY).conditions as Record<Condition, Record<string, Cells | null>>;
    };
    const counts = (g: Cells | null | undefined) => Object.fromEntries((g?.cells ?? []).map((c) => [c.key, c.count]));

    it("classifies the target angle sets and the figure use", () => {
      const c = summary();
      expect(counts(c["2-mixed"]?.targetAngleSets)).toEqual({ "0,90,180,270": 1 });
      expect(counts(c["8-mixed"]?.targetAngleSets)).toEqual({ both: 1 });
      expect(counts(c["2-paired"]?.targetAngleSets)).toEqual({ "45,135,225,315": 1 });
      expect(counts(c["2-mixed"]?.figureUse)).toEqual({ "each-twice": 1 });
      expect(counts(c["8-mixed"]?.figureUse)).toEqual({ distinct: 1 });
      expect(counts(c["2-paired"]?.figureUse)).toEqual({ other: 1 });
      expect(counts(c["8-paired"]?.figureUse)).toEqual({ other: 1 });
    });

    it("writes each alternative's angle relative to the target, wrapping below 0, split by rotated and mirrored", () => {
      const c = summary();
      // 2-mixed: target 0, alternatives 90 and 90, the second one correct.
      expect(counts(c["2-mixed"]?.alternativeAngles)).toEqual({ "mirrored:90": 24, "rotated:90": 24 });
      // 2-paired: target 45; 90 → 45, 270 → 225.
      expect(counts(c["2-paired"]?.alternativeAngles)).toEqual({ "mirrored:45": 24, "rotated:225": 24 });
      // 8-paired: target 45, angles 0,0,90,270,270,90,180,180 (0 − 45 wraps to 315), six trials each.
      expect(counts(c["8-paired"]?.alternativeAngles)).toEqual({
        "rotated:315": 6,
        "mirrored:315": 6,
        "rotated:45": 6,
        "mirrored:225": 6,
        "rotated:225": 6,
        "mirrored:45": 6,
        "rotated:135": 6,
        "mirrored:135": 6,
      });
    });

    it("writes the pairs and the sorted left angles only for the paired conditions", () => {
      const c = summary();
      expect(c["2-mixed"]?.pairs).toBeNull();
      expect(c["8-mixed"]?.pairSets).toBeNull();
      expect(counts(c["2-paired"]?.pairs)).toEqual({ "90/270:01": 24 });
      expect(counts(c["2-paired"]?.pairSets)).toEqual({ "90": 24 });
      expect(counts(c["8-paired"]?.pairs)).toEqual({ "0/0:10": 6, "90/270:10": 6, "270/90:10": 6, "180/180:10": 6 });
      expect(counts(c["8-paired"]?.pairSets)).toEqual({ "0,90,180,270": 6 });
    });

    it("counts the selections of the non-final trials and the trials with more selections than correct alternatives", () => {
      const c = summary();
      expect(counts(c["2-mixed"]?.nonFinalSelections)).toEqual({ "1": 23 });
      expect(counts(c["8-paired"]?.nonFinalSelections)).toEqual({ "4": 4, "5": 1 });
      expect(counts(c["2-mixed"]?.overSelected)).toEqual({ within: 24 });
      expect(counts(c["8-paired"]?.overSelected)).toEqual({ over: 1, within: 5 });
    });
  });

  it("fails G7 with a figure cell of one person", () => {
    const persons: Person[] = [{ id: "id1", age: 30 }, { id: "id2", age: 31 }];
    const e = run(persons, {}, { minCell: 2 });
    // Every used figure cell holds both persons; give one person a figure of its own.
    expect(gate(e, "G7")?.passed).toBe(true);
    const lone = run(
      [{ id: "id1", age: 30 }, { id: "id2", age: 31, blocks: [[two(1, { model: 16 })], [eight(3)], [two(1, { paired: true })], [eight(3, { paired: true })]] }],
      {},
      { minCell: 2 },
    );
    expect(gate(lone, "G7")?.value).toEqual({ smallestCell: 1, minCellSize: 2 });
    expect(gate(lone, "G7")?.passed).toBe(false);
  });
});

describe("what is written", () => {
  // Built once: `full` makes fresh trials with fresh reaction times on every call, so the same objects
  // must be written to the input files and checked against the outputs.
  const persons: Full[] = (
    [
      { id: "id71", age: 29, education: "Promotion" },
      { id: "id72", age: 47, sex: "female", file: "women", education: "Mittlere Reife" },
      { id: "id73", age: 52, education: "Master/Diplom" },
    ] satisfies Person[]
  ).map(full);

  it("writes no id, reaction time, age per person, sex or education", () => {
    const e = run(persons);
    expect(e.passed).toBe(true);
    const inputs = build(persons);
    const times = persons.flatMap((p) => p.blocks.flat()).map((t) => String(t.rt));
    expect(times.length).toBeGreaterThan(0);
    // The reaction times really are in the files given to the extractor.
    for (const rt of times) expect(inputs.men + inputs.women + inputs.processed).toContain(rt);
    const all = Object.entries(e.files)
      .filter(([name]) => name !== DATASET.CODEBOOK && name !== DATASET.GATE_RECORD)
      .map(([, content]) => String(content))
      .join("\n");
    for (const s of ["id71", "id72", "id73", "Promotion", "Mittlere Reife", "Master/Diplom", "male", "female", "reactionTime"]) {
      expect(all).not.toContain(s);
    }
    for (const rt of times) expect(all).not.toContain(rt);
    expect(text(e, DATASET.SCORES).split("\n")[0]).toBe(DATASET.COLUMNS.join(","));
    expect(scoreRows(e).every((r) => r.split(",").length === DATASET.COLUMNS.length)).toBe(true);
    // Ages appear only as the totals' minimum, maximum, mean and SD.
    expect(text(e, DATASET.SCORES)).not.toMatch(/\b(29|47|52)\b/);
  });

  it("does not depend on the order of the input rows", () => {
    const a = run(persons);
    const b = run(persons, { reverse: true });
    for (const name of Object.keys(a.files)) {
      if (name === DATASET.GATE_RECORD) continue;
      expect(String(b.files[name]), name).toBe(String(a.files[name]));
    }
    const strip = (e: Extraction) => {
      const r = parsed(e, DATASET.GATE_RECORD);
      delete r.inputs;
      return r;
    };
    expect(strip(b)).toEqual(strip(a));
  });
});

describe("the command line (main)", () => {
  let dir: string;
  let outputDir: URL;
  let out: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "mr-extract-"));
    out = join(dir, "out");
    mkdirSync(out);
    outputDir = pathToFileURL(`${out}/`);
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    rmSync(dir, { recursive: true, force: true });
  });

  /** Writes the synthetic source files and returns the environment `main` runs in. */
  function setup(persons: readonly Person[]) {
    const files = build(persons);
    const inputs = inputsOf(files);
    const pins = pinsOf(inputs);
    const source = join(dir, "source");
    mkdirSync(source);
    writeFileSync(join(source, pins.codebook.NAME), files.codebook);
    writeFileSync(join(source, pins.processed.NAME), files.processed);
    writeFileSync(join(source, pins.men.NAME), files.men);
    writeFileSync(join(source, pins.women.NAME), files.women);
    return { source, env: { pins, targets: targetsFor(persons), outputDir } };
  }

  it("writes every file, then --check passes, and fails when a committed file differs", async () => {
    const { source, env } = setup(BASE);
    expect(await main([source], env)).toBe(0);
    expect(readdirSync(out).sort()).toEqual(
      [DATASET.CODEBOOK, DATASET.SCORES, DATASET.FIGURE_CELLS, DATASET.DESIGN_SUMMARY, DATASET.SAMPLE_TOTALS, DATASET.LINKAGE_GATE, DATASET.GATE_RECORD].sort(),
    );
    expect(await main([source, "--check"], env)).toBe(0);
    writeFileSync(join(out, DATASET.SCORES), `${readFileSync(join(out, DATASET.SCORES), "utf8")}0,0,0,0,0\n`);
    expect(await main([source, "--check"], env)).toBe(1);
    expect(console.error).toHaveBeenCalledWith(`${DATASET.SCORES} differs from the extraction`);
  });

  it("with a failing gate writes the gate record only, and --check compares only that and still fails", async () => {
    const { source, env } = setup([...BASE, { id: "id4", processedSex: "female" }]);
    expect(await main([source], env)).toBe(1);
    expect(readdirSync(out)).toEqual([DATASET.GATE_RECORD]);
    expect(await main([source, "--check"], env)).toBe(1);
    expect(console.log).toHaveBeenCalledWith("every file matches the extraction");
    expect(existsSync(join(out, DATASET.SCORES))).toBe(false);
  });

  it("returns 2 on a wrong command line, and writes nothing", async () => {
    const { env } = setup(BASE);
    expect(await main([], env)).toBe(2);
    expect(await main([dir, "--write"], env)).toBe(2);
    expect(readdirSync(out)).toEqual([]);
  });
});
