import { createHash } from "node:crypto";
import { readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as v from "valibot";
import { DATASET, DESIGN, GATES, LINK, MAX_MATCHABLE_SHARE, MIN_CELL, PROCEDURE, SELECTION, SOURCE } from "./rule.ts";

/**
 * The one-off extraction of ds-010 from the PsychArchives record of Jost
 * (2022), whose raw and processed files are kept locally only.
 *
 *   node tools/mental-rotation/extract.ts <folder with the four files> [--check]
 *
 * It checks each file's bytes, MD5 and SHA-256 against `SOURCE` (rule.ts) and
 * the exact headers, parses every row strictly (a failure stops the tool and
 * nothing is written), links each processed id to one raw record, and writes
 * the per-person block scores of the non-outliers, the figure cells, the
 * design summary, the sample totals, the gate record and the linkage gate.
 * It fits nothing: the only computed values are counts, sums of trial
 * scores, the sample totals, the gates and the uniquely matchable share. If a
 * gate fails it writes the gate record only. With `--check` it rebuilds every
 * file and compares it byte for byte with the committed one.
 */

export type FileKey = "codebook" | "processed" | "men" | "women";
export type Condition = (typeof DESIGN.CONDITIONS)[number];
type Block = (typeof DESIGN.BLOCKS)[number];

/** The bytes of the four source files. */
export type Inputs = Readonly<Record<FileKey, Uint8Array>>;

/** The pins of `SOURCE.FILES`, widened so that a test can pass other values. */
export type Pins = Readonly<
  Record<FileKey, { readonly NAME: string; readonly BYTES: number; readonly MD5: string; readonly SHA256: string }>
>;

/** The values the gates compare with, from rule.ts unless a test passes others. */
export type Targets = {
  readonly ids: number;
  readonly nonOutliers: number;
  readonly selected: number;
  readonly women: number;
  readonly men: number;
  readonly ageMean: number;
  readonly ageSd: number;
  readonly ageMin: number;
  readonly minCell: number;
  readonly maxMatchableShare: number;
  readonly maxBoundShare: number;
  readonly maxUnmatchedRecords: number;
};

export const TARGETS: Targets = Object.freeze({
  ids: DATASET.IDS,
  nonOutliers: DATASET.NON_OUTLIERS,
  selected: DATASET.SELECTED,
  women: GATES.WOMEN,
  men: GATES.MEN,
  ageMean: GATES.AGE_MEAN,
  ageSd: GATES.AGE_SD,
  ageMin: GATES.AGE_MIN,
  minCell: MIN_CELL,
  maxMatchableShare: MAX_MATCHABLE_SHARE,
  maxBoundShare: GATES.MAX_BOUND_SHARE,
  maxUnmatchedRecords: LINK.MAX_UNMATCHED_RECORDS,
});

/** The exact header of each raw file (the women file ends with one more empty column) and of the processed file. */
export const RAW_HEADER =
  "aaBlock;age;angle;anglesArray;answers;;correctAnswers;correctStimuli;education;experience;experienceAcute;experienceChronic;itemNumber;model;nStimuli;orientation;;reactionTime;sex;;sumCorrect";
export const RAW_HEADERS: Readonly<Record<"men" | "women", string>> = Object.freeze({
  men: RAW_HEADER,
  women: `${RAW_HEADER};`,
});
export const PROCESSED_HEADER = [
  "ID",
  "block",
  "nStimuli",
  "reactionTime",
  "attemptedItems",
  "typeOfAlternatives",
  "deg",
  "type",
  "modelNumber",
  "trialNumber",
  "education",
  "sex",
  "experience",
  "experienceAcute",
  "experienceChronic",
  "outlier",
  "outlier1",
  "outlier2",
  "outlier3",
  "outlier4",
]
  .map((name) => `"${name}"`)
  .join(";");

/** Parsing limits: the longest field, and the most lines a file may have. */
export const MAX_FIELD_LENGTH = 64;
export const MAX_RAW_LINES = 100_000;
export const MAX_PROCESSED_LINES = 200_000;

/** The source's education values (German school and university degrees). */
const EDUCATION = [
  "Kein Schulabschluss",
  "Hauptschulabschluss",
  "Mittlere Reife",
  "Abitur",
  "Studium",
  "Bachelor",
  "Master/Diplom",
  "Promotion",
] as const;
const SEXES = ["male", "female"] as const;
const YES_NO = ["yes", "no"] as const;
const RAW_BLOCKS = ["practice", ...DESIGN.BLOCKS] as const;
const TARGET_SETS = [
  [0, 90, 180, 270],
  [45, 135, 225, 315],
] as const;

export class ParseError extends Error {
  constructor(where: string, detail: string) {
    super(`${where}: ${detail}`);
    this.name = "ParseError";
  }
}

function hash(algorithm: "md5" | "sha256", bytes: Uint8Array | string): string {
  return createHash(algorithm).update(bytes).digest("hex");
}

function issues(result: { issues?: readonly { message: string; path?: readonly { key: unknown }[] }[] }): string {
  return (result.issues ?? []).map((i) => `${(i.path ?? []).map((p) => String(p.key)).join(".")} ${i.message}`).join("; ");
}

// ---------------------------------------------------------------------------
// Row schemas

const text = v.pipe(v.string(), v.maxLength(MAX_FIELD_LENGTH));
const empty = v.literal("");
const integer = (min: number, max: number) =>
  v.pipe(text, v.regex(/^-?[0-9]+$/), v.transform(Number), v.integer(), v.minValue(min), v.maxValue(max));
const oneOf = (values: readonly number[]) =>
  v.pipe(
    integer(Math.min(...values), Math.max(...values)),
    v.check((x) => values.includes(x), `not one of ${values.join(", ")}`),
  );
const listOf = (element: RegExp, check: (x: number) => boolean, what: string) =>
  v.pipe(
    text,
    v.regex(new RegExp(`^\\[${element.source}(?:, ${element.source})*\\]$`), `not a list of ${what}`),
    v.transform((s) => s.slice(1, -1).split(", ").map(Number)),
    v.check((a) => a.length === 2 || a.length === 8, "not 2 or 8 values"),
    v.check((a) => a.every(check), `a value is not ${what}`),
  );
const bits = listOf(/[0-9]/, (x) => x === 0 || x === 1, "0 or 1");
const angles = listOf(/[0-9]{1,3}/, (x) => (DESIGN.ANGLES as readonly number[]).includes(x), "an angle");

const RAW_FIELDS = [
  "aaBlock",
  "age",
  "angle",
  "anglesArray",
  "answers",
  "correctAnswers",
  "correctStimuli",
  "education",
  "experience",
  "experienceAcute",
  "experienceChronic",
  "itemNumber",
  "model",
  "nStimuli",
  "orientation",
  "reactionTime",
  "sex",
  "sumCorrect",
] as const;
type RawFields = Record<(typeof RAW_FIELDS)[number], string> & { unnamed: string[] };

const unnamed = v.array(empty);
const emptyFields = (names: readonly (typeof RAW_FIELDS)[number][]) =>
  Object.fromEntries(RAW_FIELDS.filter((n) => !names.includes(n)).map((n) => [n, empty]));

const DemographicRow = v.strictObject({
  ...emptyFields(["age", "education", "sex"]),
  age: integer(0, 120),
  education: v.picklist(EDUCATION),
  sex: v.picklist(SEXES),
  unnamed,
});

const ExperienceRow = v.strictObject({
  ...emptyFields(["experience", "experienceAcute", "experienceChronic"]),
  experience: v.picklist(YES_NO),
  experienceAcute: v.picklist(["", ...YES_NO]),
  experienceChronic: v.picklist(["", ...YES_NO]),
  unnamed,
});

const TrialRow = v.pipe(
  v.strictObject({
    ...emptyFields([
      "aaBlock",
      "angle",
      "anglesArray",
      "answers",
      "correctAnswers",
      "correctStimuli",
      "itemNumber",
      "model",
      "nStimuli",
      "orientation",
      "reactionTime",
      "sumCorrect",
    ]),
    aaBlock: v.picklist(RAW_BLOCKS),
    angle: oneOf(DESIGN.ANGLES),
    anglesArray: angles,
    answers: bits,
    correctAnswers: bits,
    correctStimuli: bits,
    itemNumber: integer(1, 24),
    model: oneOf(DESIGN.FIGURES),
    nStimuli: v.pipe(oneOf(DESIGN.ALTERNATIVES), v.transform((n) => n as 2 | 8)),
    orientation: v.picklist(["a", "b"]),
    reactionTime: integer(-1e9, 1e9),
    sumCorrect: integer(0, 8),
    unnamed,
  }),
  v.check(
    (r) => [r.anglesArray, r.answers, r.correctAnswers, r.correctStimuli].every((a) => a.length === r.nStimuli),
    "an array's length is not nStimuli",
  ),
  v.check(
    (r) => r.correctStimuli.reduce((s, x) => s + x, 0) === DESIGN.CORRECT[String(r.nStimuli) as "2" | "8"],
    "the number of correct alternatives is not 1 or 4",
  ),
);

const PROCESSED_FIELDS = PROCESSED_HEADER.split(";").map((s) => s.slice(1, -1));
const quoted = <T extends readonly [string, ...string[]]>(values: T) =>
  v.pipe(text, v.regex(/^"[^"]*"$/), v.transform((s) => s.slice(1, -1)), v.picklist(values));
const bool = v.picklist(["TRUE", "FALSE"]);
const ProcessedRow = v.strictObject({
  ID: v.pipe(text, v.regex(/^"id[0-9]{1,5}"$/), v.transform((s) => s.slice(1, -1))),
  block: quoted(DESIGN.BLOCKS),
  nStimuli: v.pipe(oneOf(DESIGN.ALTERNATIVES), v.transform((n) => n as 2 | 8)),
  reactionTime: v.union([v.literal("NA"), integer(-1e9, 1e9)]),
  attemptedItems: v.union([v.literal("NA"), integer(0, 8)]),
  typeOfAlternatives: quoted(["mixed", "paired"]),
  deg: v.pipe(text, v.regex(/^[0-9]+(?:\.[0-9]+)?$/)),
  type: quoted(["hit", "incorrect", "miss"]),
  modelNumber: v.pipe(
    text,
    v.regex(/^"m[0-9]{1,2}"$/),
    v.transform((s) => Number(s.slice(2, -1))),
    v.check((m) => (DESIGN.FIGURES as readonly number[]).includes(m), "not a model of the source"),
  ),
  trialNumber: v.pipe(text, v.regex(/^[0-9]+(?:\.[0-9]+)?$/)),
  education: quoted(EDUCATION),
  sex: quoted(SEXES),
  experience: quoted(YES_NO),
  experienceAcute: v.union([v.literal("NA"), quoted(YES_NO)]),
  experienceChronic: v.union([v.literal("NA"), quoted(YES_NO)]),
  outlier: bool,
  outlier1: bool,
  outlier2: bool,
  outlier3: bool,
  outlier4: bool,
});

// ---------------------------------------------------------------------------
// Parsing

export type RawTrial = {
  readonly block: Block | "practice";
  readonly angle: number;
  readonly angles: readonly number[];
  readonly answers: readonly number[];
  readonly correct: readonly number[];
  readonly model: number;
  readonly n: 2 | 8;
  readonly reactionTime: number;
};

export type RawRecord = {
  readonly file: "men" | "women";
  readonly age: number;
  readonly education: string;
  readonly sex: string;
  readonly experience: string;
  readonly trials: readonly RawTrial[];
};

export type RawCounts = {
  readonly lines: number;
  readonly blank: number;
  readonly demographic: number;
  readonly trial: number;
  readonly experience: number;
  readonly complete: number;
  readonly incomplete: number;
};

function lines(bytes: Uint8Array, where: string, max: number): string[] {
  const all = Buffer.from(bytes).toString("utf8").split(/\r?\n/);
  if (all.at(-1) !== "") throw new ParseError(where, "the file does not end with a line break");
  all.pop();
  if (all.length > max) throw new ParseError(where, `${all.length} lines, more than ${max}`);
  return all;
}

/** The raw records of one file: a demographic row opens a record, the next experience row closes it. */
export function parseRaw(bytes: Uint8Array, file: "men" | "women"): { records: RawRecord[]; counts: RawCounts } {
  const all = lines(bytes, file, MAX_RAW_LINES);
  const header = all.shift();
  if (header !== RAW_HEADERS[file]) throw new ParseError(file, `header ${JSON.stringify(header)} is not the pinned one`);
  const width = header.split(";").length;
  const records: RawRecord[] = [];
  const counts = { lines: all.length, blank: 0, demographic: 0, trial: 0, experience: 0, complete: 0, incomplete: 0 };
  let open: { age: number; education: string; sex: string; trials: RawTrial[] } | undefined;
  all.forEach((line, i) => {
    const where = `${file} line ${i + 2}`;
    const f = line.split(";");
    if (f.length !== width) throw new ParseError(where, `${f.length} fields, not ${width}`);
    const named = Object.fromEntries(RAW_FIELDS.map((n) => [n, ""])) as unknown as RawFields;
    named.unnamed = [];
    header.split(";").forEach((name, j) => {
      const value = f[j] ?? "";
      if (name === "") named.unnamed.push(value);
      else named[name as (typeof RAW_FIELDS)[number]] = value;
    });
    if (f.every((x) => x === "")) {
      counts.blank++;
      return;
    }
    if (named.aaBlock !== "") {
      const r = v.safeParse(TrialRow, named);
      if (!r.success) throw new ParseError(where, `trial row: ${issues(r)}`);
      if (!open) throw new ParseError(where, "a trial row outside a record");
      counts.trial++;
      open.trials.push({
        block: r.output.aaBlock,
        angle: r.output.angle,
        angles: r.output.anglesArray,
        answers: r.output.answers,
        correct: r.output.correctStimuli,
        model: r.output.model,
        n: r.output.nStimuli,
        reactionTime: r.output.reactionTime,
      });
      return;
    }
    if (named.age !== "") {
      const r = v.safeParse(DemographicRow, named);
      if (!r.success) throw new ParseError(where, `demographic row: ${issues(r)}`);
      counts.demographic++;
      if (open) counts.incomplete++;
      open = { age: r.output.age, education: r.output.education, sex: r.output.sex, trials: [] };
      return;
    }
    if (named.experience !== "") {
      const r = v.safeParse(ExperienceRow, named);
      if (!r.success) throw new ParseError(where, `experience row: ${issues(r)}`);
      if (!open) throw new ParseError(where, "an experience row outside a record");
      counts.experience++;
      counts.complete++;
      records.push({ file, ...open, experience: r.output.experience });
      open = undefined;
      return;
    }
    throw new ParseError(where, "a row of no known kind");
  });
  if (open) counts.incomplete++;
  return { records, counts };
}

export type ProcessedPerson = {
  readonly id: string;
  readonly education: string;
  readonly sex: string;
  readonly experience: string;
  readonly experienceAcute: string;
  readonly experienceChronic: string;
  readonly outlier: string;
  /** The condition of each block. */
  readonly conditions: Readonly<Record<Block, Condition>>;
  /** Per block: the (model, reaction time) keys of rows with a finite reaction time, and the hit count per key. */
  readonly keys: Readonly<Record<Block, ReadonlySet<string>>>;
  readonly hits: ReadonlyMap<string, number>;
};

const trialKey = (block: string, model: number, rt: number | "NA") => `${block}|${model}:${rt}`;

/** The persons of the processed file, with their block conditions checked. */
export function parseProcessed(bytes: Uint8Array): { persons: ProcessedPerson[]; rows: number } {
  const all = lines(bytes, "processed", MAX_PROCESSED_LINES);
  const header = all.shift();
  if (header !== PROCESSED_HEADER) throw new ParseError("processed", `header ${JSON.stringify(header)} is not the pinned one`);
  type Open = {
    id: string;
    person: Record<string, string>;
    conditions: Partial<Record<Block, Condition>>;
    rowsPerBlock: Partial<Record<Block, number>>;
    keys: Record<Block, Set<string>>;
    hits: Map<string, number>;
  };
  const byId = new Map<string, Open>();
  const PERSON_FIELDS = ["education", "sex", "experience", "experienceAcute", "experienceChronic", "outlier"] as const;
  all.forEach((line, i) => {
    const where = `processed line ${i + 2}`;
    const f = line.split(";");
    if (f.length !== PROCESSED_FIELDS.length) throw new ParseError(where, `${f.length} fields, not ${PROCESSED_FIELDS.length}`);
    const r = v.safeParse(ProcessedRow, Object.fromEntries(PROCESSED_FIELDS.map((n, j) => [n, f[j] ?? ""])));
    if (!r.success) throw new ParseError(where, issues(r));
    const row = r.output;
    let p = byId.get(row.ID);
    if (!p) {
      p = {
        id: row.ID,
        person: Object.fromEntries(PERSON_FIELDS.map((k) => [k, row[k]])),
        conditions: {},
        rowsPerBlock: {},
        keys: Object.fromEntries(DESIGN.BLOCKS.map((b) => [b, new Set<string>()])) as Record<Block, Set<string>>,
        hits: new Map(),
      };
      byId.set(row.ID, p);
    }
    for (const k of PERSON_FIELDS) {
      if (p.person[k] !== row[k]) throw new ParseError(where, `${k} differs within ${row.ID}`);
    }
    const condition = `${row.nStimuli}-${row.typeOfAlternatives}` as Condition;
    const seen = p.conditions[row.block];
    if (seen !== undefined && seen !== condition) throw new ParseError(where, `${row.ID} ${row.block} has two conditions`);
    p.conditions[row.block] = condition;
    p.rowsPerBlock[row.block] = (p.rowsPerBlock[row.block] ?? 0) + 1;
    if (row.reactionTime !== "NA") p.keys[row.block].add(trialKey(row.block, row.modelNumber, row.reactionTime));
    if (row.type === "hit") {
      const key = trialKey(row.block, row.modelNumber, row.reactionTime);
      p.hits.set(key, (p.hits.get(key) ?? 0) + 1);
    }
  });
  const persons = [...byId.values()].map((p): ProcessedPerson => {
    const conditions = DESIGN.BLOCKS.map((b) => p.conditions[b]);
    if (conditions.some((c) => c === undefined) || new Set(conditions).size !== DESIGN.CONDITIONS.length) {
      throw new ParseError("processed", `${p.id} does not have one block of each condition`);
    }
    for (const b of DESIGN.BLOCKS) {
      if (p.rowsPerBlock[b] !== DESIGN.BLOCK_MAX) {
        throw new ParseError("processed", `${p.id} ${b} has ${p.rowsPerBlock[b]} rows, not ${DESIGN.BLOCK_MAX}`);
      }
    }
    const { education, sex, experience, experienceAcute, experienceChronic, outlier } = p.person as Record<
      (typeof PERSON_FIELDS)[number],
      string
    >;
    return {
      id: p.id,
      education,
      sex,
      experience,
      experienceAcute,
      experienceChronic,
      outlier,
      conditions: p.conditions as Record<Block, Condition>,
      keys: p.keys,
      hits: p.hits,
    };
  });
  return { persons, rows: all.length };
}

// ---------------------------------------------------------------------------
// Link, scores and selection

function blockKeys(record: RawRecord): string {
  return DESIGN.BLOCKS.map((b) =>
    [...new Set(record.trials.filter((t) => t.block === b).map((t) => trialKey(b, t.model, t.reactionTime)))].sort().join(","),
  ).join("|");
}

function personKeys(p: ProcessedPerson): string {
  return DESIGN.BLOCKS.map((b) => [...p.keys[b]].sort().join(",")).join("|");
}

export type Linked = { readonly person: ProcessedPerson; readonly record: RawRecord };

export type LinkResult = {
  readonly linked: readonly Linked[];
  readonly idsWithoutRecord: number;
  readonly idsWithSeveralRecords: number;
  readonly recordsWithSeveralIds: number;
  readonly unmatchedRecords: number;
  readonly blockSizeMismatches: number;
};

/** The link rule of `LINK`: equal per-block key sets, equal `LINK.AGREE` values, one record per id and one id per record. */
export function link(persons: readonly ProcessedPerson[], records: readonly RawRecord[]): LinkResult {
  const index = new Map<string, RawRecord[]>();
  for (const r of records) {
    const key = blockKeys(r);
    index.set(key, [...(index.get(key) ?? []), r]);
  }
  const uses = new Map<RawRecord, number>();
  const linked: Linked[] = [];
  let idsWithoutRecord = 0;
  let idsWithSeveralRecords = 0;
  for (const p of persons) {
    const candidates = (index.get(personKeys(p)) ?? []).filter((r) => LINK.AGREE.every((k) => r[k] === p[k]));
    if (candidates.length === 0) idsWithoutRecord++;
    else if (candidates.length > 1) idsWithSeveralRecords++;
    for (const r of candidates) uses.set(r, (uses.get(r) ?? 0) + 1);
    if (candidates.length === 1) linked.push({ person: p, record: candidates[0] as RawRecord });
  }
  const recordsWithSeveralIds = [...uses.values()].filter((n) => n > 1).length;
  let blockSizeMismatches = 0;
  for (const { person, record } of linked) {
    for (const b of DESIGN.BLOCKS) {
      const n = Number(person.conditions[b].split("-")[0]);
      if (record.trials.some((t) => t.block === b && t.n !== n)) blockSizeMismatches++;
    }
  }
  return {
    linked: linked.filter(({ record }) => uses.get(record) === 1),
    idsWithoutRecord,
    idsWithSeveralRecords,
    recordsWithSeveralIds,
    unmatchedRecords: records.filter((r) => !uses.has(r)).length,
    blockSizeMismatches,
  };
}

const correctOf = (n: 2 | 8) => DESIGN.CORRECT[String(n) as "2" | "8"];
const selections = (t: RawTrial) => t.answers.reduce((s, x) => s + x, 0);

/** The trial score (Q7): correct selections, 0 when more alternatives are selected than are correct. */
export function trialScore(t: RawTrial): number {
  if (selections(t) > correctOf(t.n)) return 0;
  return t.answers.reduce((s, x, i) => s + (x === 1 && t.correct[i] === 1 ? 1 : 0), 0);
}

/** `COMPLETED`: as many selections as correct alternatives. */
export function isCompleted(t: RawTrial): boolean {
  return selections(t) === correctOf(t.n);
}

/** The norm group: not an outlier, and neither experience flag "yes". */
export function isSelected(p: ProcessedPerson): boolean {
  return (
    p.outlier === SELECTION.NON_OUTLIER &&
    p.experienceAcute !== SELECTION.EXCLUDED_EXPERIENCE &&
    p.experienceChronic !== SELECTION.EXCLUDED_EXPERIENCE
  );
}

/** The four block scores of a linked person, in `DESIGN.CONDITIONS` order. */
export function blockScores({ person, record }: Linked): number[] {
  return DESIGN.CONDITIONS.map((c) => {
    const block = DESIGN.BLOCKS.find((b) => person.conditions[b] === c);
    return record.trials.filter((t) => t.block === block).reduce((s, t) => s + trialScore(t), 0);
  });
}

/** G4: per (block, model, reaction time) of a linked person, the raw scores sum to the processed hit rows. */
export function scoreMismatches({ person, record }: Linked): number {
  const raw = new Map<string, number>();
  for (const t of record.trials) {
    if (t.block === "practice") continue;
    const key = trialKey(t.block, t.model, t.reactionTime);
    raw.set(key, (raw.get(key) ?? 0) + trialScore(t));
  }
  let bad = 0;
  for (const key of new Set([...raw.keys(), ...person.hits.keys()])) {
    if ((raw.get(key) ?? 0) !== (person.hits.get(key) ?? 0)) bad++;
  }
  return bad;
}

// ---------------------------------------------------------------------------
// Aggregates

export type Cell = { readonly key: string; readonly count: number; readonly persons: number };
export type Group = {
  readonly cells: readonly Cell[];
  readonly other: { readonly cells: number; readonly count: number; readonly persons: number } | null;
};

class Tally {
  private readonly map = new Map<string, { count: number; persons: Set<string> }>();

  add(key: string, person: string, count = 1): void {
    const cell = this.map.get(key) ?? { count: 0, persons: new Set<string>() };
    cell.count += count;
    cell.persons.add(person);
    this.map.set(key, cell);
  }

  /**
   * Cells with fewer than `minCell` persons go into `other`; while `other`
   * holds 1..minCell − 1 persons, the listed cell with the fewest persons
   * (the last in key order on a tie) joins it.
   */
  pool(minCell: number): Group {
    const entries = [...this.map.entries()].sort(([a], [b]) => a.localeCompare(b, "en", { numeric: true }));
    let listed = entries.filter(([, c]) => c.persons.size >= minCell);
    const pooled = entries.filter(([, c]) => c.persons.size < minCell);
    const personsOf = (list: typeof entries) => new Set(list.flatMap(([, c]) => [...c.persons])).size;
    while (pooled.length > 0 && personsOf(pooled) < minCell && listed.length > 0) {
      let at = 0;
      listed.forEach(([, c], i) => {
        if (c.persons.size <= (listed[at]?.[1].persons.size ?? Infinity)) at = i;
      });
      pooled.push(listed[at] as (typeof entries)[number]);
      listed = listed.filter((_, i) => i !== at);
    }
    return {
      cells: listed.map(([key, c]) => ({ key, count: c.count, persons: c.persons.size })),
      other:
        pooled.length === 0
          ? null
          : { cells: pooled.length, count: pooled.reduce((s, [, c]) => s + c.count, 0), persons: personsOf(pooled) },
    };
  }
}

/** The person counts of a group's cells after pooling, `other` included. */
function groupSizes(g: Group): number[] {
  return [...g.cells.map((c) => c.persons), ...(g.other ? [g.other.persons] : [])];
}

const round = (x: number, decimals: number) => Number(x.toFixed(decimals));

function targetSetKey(angles: readonly number[]): string {
  const set = TARGET_SETS.find((s) => angles.every((a) => (s as readonly number[]).includes(a)));
  return set ? set.join(",") : "both";
}

function figureUseKey(trials: readonly RawTrial[], n: 2 | 8): string {
  const scheme = PROCEDURE.FIGURE_SCHEME[String(n) as "2" | "8"];
  const uses = new Map<number, number>();
  for (const t of trials) uses.set(t.model, (uses.get(t.model) ?? 0) + 1);
  const times = scheme === "each-twice" ? 2 : 1;
  const ok =
    [...uses.values()].every((u) => u === times) &&
    (scheme === "distinct" || uses.size === DESIGN.FIGURES.length);
  return ok ? scheme : "other";
}

export type Outputs = {
  readonly scores: string;
  readonly figureCells: unknown;
  readonly designSummary: unknown;
  readonly sampleTotals: unknown;
  readonly smallestCell: number;
  readonly matchable: { readonly unique: number; readonly rows: number; readonly persons: number; readonly share: number };
  readonly bounds: Readonly<Record<Condition, { n: number; atMin: number; atMax: number; shareAtMin: number; shareAtMax: number }>>;
  readonly selected: readonly Linked[];
  readonly ages: { readonly min: number; readonly max: number; readonly mean: number; readonly sd: number };
  readonly women: number;
  readonly men: number;
};

/** Every committed aggregate from the linked persons. */
export function aggregates(linked: readonly Linked[], targets: Targets): Outputs {
  const nonOutliers = linked.filter(({ person }) => person.outlier === SELECTION.NON_OUTLIER);
  const selected = nonOutliers.filter(({ person }) => isSelected(person));

  // mr-scores.csv and the uniquely matchable share.
  const rows = nonOutliers.map((l) => [...blockScores(l), isSelected(l.person) ? 1 : 0]);
  rows.sort((a, b) => {
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return (a[i] as number) - (b[i] as number);
    return 0;
  });
  const scores = `${[DATASET.COLUMNS.join(","), ...rows.map((r) => r.join(","))].join("\n")}\n`;
  // The tuple is counted over every linked person, outliers included (the
  // rule of docs/reference/datasets/README.md); the denominator is the committed rows.
  const tuples = new Map<string, number>();
  for (const l of linked) {
    const key = [...blockScores(l), isSelected(l.person) ? 1 : 0].join(",");
    tuples.set(key, (tuples.get(key) ?? 0) + 1);
  }
  const unique = rows.filter((r) => tuples.get(r.join(",")) === 1).length;
  const matchable = {
    unique,
    rows: rows.length,
    persons: linked.length,
    share: rows.length === 0 ? 0 : round(unique / rows.length, 4),
  };

  // Figure cells: completed trials of the selected persons.
  const cells = new Map<string, { units: number; successes: number; persons: Set<string> }>();
  for (const c of DESIGN.CONDITIONS) for (const m of DESIGN.FIGURES) cells.set(`${c}|${m}`, { units: 0, successes: 0, persons: new Set() });
  for (const { person, record } of selected) {
    for (const t of record.trials) {
      if (t.block === "practice" || !isCompleted(t)) continue;
      const cell = cells.get(`${person.conditions[t.block]}|${t.model}`);
      if (!cell) throw new Error(`no figure cell for ${person.conditions[t.block]} ${t.model}`);
      cell.units += correctOf(t.n);
      cell.successes += trialScore(t);
      cell.persons.add(person.id);
    }
  }
  const figureCells = {
    schemaVersion: 1,
    dataset: DATASET.ID,
    population: "selected",
    cells: [...cells.entries()].map(([key, c]) => {
      const [condition, figure] = key.split("|");
      return { condition, figure: Number(figure), units: c.units, successes: c.successes, persons: c.persons.size };
    }),
  };

  // Design summary.
  const orders = new Tally();
  const tallies = () => ({
    targetAngleSets: new Tally(),
    alternativeAngles: new Tally(),
    pairs: new Tally(),
    pairSets: new Tally(),
    figureUse: new Tally(),
    nonFinalSelections: new Tally(),
    overSelected: new Tally(),
  });
  const perCondition = new Map<Condition, ReturnType<typeof tallies>>(DESIGN.CONDITIONS.map((c) => [c, tallies()]));
  const talliesOf = (c: Condition) => {
    const t = perCondition.get(c);
    if (!t) throw new Error(`unknown condition ${c}`);
    return t;
  };
  for (const { person, record } of selected) {
    const id = person.id;
    orders.add(DESIGN.BLOCKS.map((b) => person.conditions[b]).join(","), id);
    for (const b of DESIGN.BLOCKS) {
      const c = person.conditions[b];
      const t = talliesOf(c);
      const trials = record.trials.filter((x) => x.block === b);
      const first = trials[0];
      if (first === undefined) continue;
      const n = first.n;
      t.targetAngleSets.add(targetSetKey(trials.map((x) => x.angle)), id);
      if (trials.length === DESIGN.TRIALS[String(n) as "2" | "8"]) t.figureUse.add(figureUseKey(trials, n), id);
      trials.forEach((x, i) => {
        x.angles.forEach((a, j) => {
          t.alternativeAngles.add(`${x.correct[j] === 1 ? "rotated" : "mirrored"}:${(a - x.angle + 360) % 360}`, id);
        });
        if (c.endsWith("paired")) {
          const lefts: number[] = [];
          for (let j = 0; j < x.angles.length; j += 2) {
            t.pairs.add(`${x.angles[j]}/${x.angles[j + 1]}:${x.correct[j]}${x.correct[j + 1]}`, id);
            lefts.push(x.angles[j] as number);
          }
          t.pairSets.add(lefts.sort((p, q) => p - q).join(","), id);
        }
        if (i < trials.length - 1) t.nonFinalSelections.add(String(selections(x)), id);
        t.overSelected.add(selections(x) > correctOf(n) ? "over" : "within", id);
      });
    }
  }
  const sizes: number[] = [];
  const pooled = (tally: Tally): Group => {
    const g = tally.pool(targets.minCell);
    sizes.push(...groupSizes(g));
    return g;
  };
  const bounds = {} as Record<Condition, { n: number; atMin: number; atMax: number; shareAtMin: number; shareAtMax: number }>;
  const selectedScores = selected.map(blockScores);
  DESIGN.CONDITIONS.forEach((c, i) => {
    const n = selectedScores.length;
    const atMin = selectedScores.filter((s) => s[i] === 0).length;
    const atMax = selectedScores.filter((s) => s[i] === DESIGN.BLOCK_MAX).length;
    bounds[c] = { n, atMin, atMax, shareAtMin: n === 0 ? 0 : round(atMin / n, 4), shareAtMax: n === 0 ? 0 : round(atMax / n, 4) };
  });
  const designSummary = {
    schemaVersion: 1,
    dataset: DATASET.ID,
    population: "selected",
    minCell: targets.minCell,
    orders: pooled(orders),
    conditions: Object.fromEntries(
      DESIGN.CONDITIONS.map((c) => {
        const t = talliesOf(c);
        const paired = c.endsWith("paired");
        return [
          c,
          {
            targetAngleSets: pooled(t.targetAngleSets),
            alternativeAngles: pooled(t.alternativeAngles),
            pairs: paired ? pooled(t.pairs) : null,
            pairSets: paired ? pooled(t.pairSets) : null,
            figureUse: pooled(t.figureUse),
            nonFinalSelections: pooled(t.nonFinalSelections),
            overSelected: pooled(t.overSelected),
          },
        ];
      }),
    ),
    scoreBounds: bounds,
  };
  for (const cell of figureCells.cells) sizes.push(cell.persons);

  // Sample totals.
  const ages = selected.map(({ record }) => record.age);
  const n = ages.length;
  const mean = n === 0 ? 0 : ages.reduce((s, a) => s + a, 0) / n;
  const sd = n < 2 ? 0 : Math.sqrt(ages.reduce((s, a) => s + (a - mean) ** 2, 0) / (n - 1));
  const women = selected.filter(({ record }) => record.sex === "female").length;
  const men = selected.filter(({ record }) => record.sex === "male").length;
  const experienceYes = nonOutliers.filter(({ person }) => person.experience === "yes").length;
  const totals = {
    ids: linked.length,
    nonOutliers: nonOutliers.length,
    experienceYes,
    experienceNo: nonOutliers.length - experienceYes,
    excludedForExperience: nonOutliers.length - selected.length,
  };
  const sampleTotals = {
    schemaVersion: 1,
    dataset: DATASET.ID,
    ...totals,
    selected: {
      n,
      women,
      men,
      ageMin: n === 0 ? 0 : Math.min(...ages),
      ageMax: n === 0 ? 0 : Math.max(...ages),
      ageMean: round(mean, GATES.SAMPLE_DECIMALS),
      ageSd: round(sd, GATES.SAMPLE_DECIMALS),
    },
  };
  sizes.push(...Object.values(totals), n, women, men);
  const nonzero = sizes.filter((s) => s > 0);
  return {
    scores,
    figureCells,
    designSummary,
    sampleTotals,
    smallestCell: nonzero.length === 0 ? 0 : Math.min(...nonzero),
    matchable,
    bounds,
    selected,
    ages: { min: sampleTotals.selected.ageMin, max: sampleTotals.selected.ageMax, mean, sd },
    women,
    men,
  };
}

// ---------------------------------------------------------------------------
// Gates and the whole extraction

export type Gate = { readonly id: string; readonly passed: boolean; readonly value: Readonly<Record<string, unknown>> };

export const OUTPUT_DIR = new URL(`../../docs/reference/datasets/${DATASET.ID}/`, import.meta.url);
const TOOL_URL = new URL(import.meta.url);
const ROOT_URL = new URL("../../", import.meta.url);

/** The hash of this file and every file it imports by a relative path, recursively; text with CRLF turned into LF. */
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
  return hash("sha256", parts.map((p) => `${p.name}\n${p.text}\n`).join(""));
}

const json = (x: unknown) => `${JSON.stringify(x, null, 2)}\n`;

export type Extraction = {
  readonly passed: boolean;
  readonly gates: readonly Gate[];
  /** File name → contents to write; only the gate record when a gate fails. */
  readonly files: Readonly<Record<string, string | Uint8Array>>;
};

/** Checks the pins, parses, links, aggregates and judges the gates. Throws on a pin or parse failure. */
export function extract(inputs: Inputs, pins: Pins = SOURCE.FILES, targets: Targets = TARGETS): Extraction {
  const inputRecord: Record<string, unknown> = {};
  for (const key of ["codebook", "processed", "men", "women"] as const) {
    const bytes = inputs[key];
    const pin = pins[key];
    if (bytes.length !== pin.BYTES) throw new ParseError(pin.NAME, `${bytes.length} bytes, not ${pin.BYTES}`);
    const md5 = hash("md5", bytes);
    if (md5 !== pin.MD5) throw new ParseError(pin.NAME, `MD5 ${md5} is not the pinned ${pin.MD5}`);
    const sha = hash("sha256", bytes);
    if (sha !== pin.SHA256) throw new ParseError(pin.NAME, `SHA-256 ${sha} is not the pinned ${pin.SHA256}`);
    inputRecord[key] = { name: pin.NAME, bytes: pin.BYTES, md5, sha256: sha };
  }
  const men = parseRaw(inputs.men, "men");
  const women = parseRaw(inputs.women, "women");
  const processed = parseProcessed(inputs.processed);
  const records = [...men.records, ...women.records];
  const linkResult = link(processed.persons, records);
  // A stable order that does not depend on the order of the input rows.
  const linked = [...linkResult.linked].sort((a, b) => a.person.id.localeCompare(b.person.id, "en", { numeric: true }));
  const out = aggregates(linked, targets);
  const nonOutlierIds = processed.persons.filter((p) => p.outlier === SELECTION.NON_OUTLIER).length;
  const selectedIds = processed.persons.filter(isSelected).length;
  const g4 = linked.reduce((s, l) => s + scoreMismatches(l), 0);
  const fixed = (x: number) => round(x, GATES.SAMPLE_DECIMALS);
  const boundShares = Object.values(out.bounds).flatMap((b) => [b.shareAtMin, b.shareAtMax]);
  const exactBound = Object.values(out.bounds).flatMap((b) => (b.n === 0 ? [0] : [b.atMin / b.n, b.atMax / b.n]));

  const gates: Gate[] = [
    {
      id: "G1",
      passed:
        linkResult.idsWithoutRecord === 0 &&
        linkResult.idsWithSeveralRecords === 0 &&
        linkResult.recordsWithSeveralIds === 0 &&
        linkResult.blockSizeMismatches === 0 &&
        linkResult.unmatchedRecords <= targets.maxUnmatchedRecords &&
        linked.length === processed.persons.length,
      value: {
        ids: processed.persons.length,
        completeRecords: records.length,
        linked: linked.length,
        idsWithoutRecord: linkResult.idsWithoutRecord,
        idsWithSeveralRecords: linkResult.idsWithSeveralRecords,
        recordsWithSeveralIds: linkResult.recordsWithSeveralIds,
        blockSizeMismatches: linkResult.blockSizeMismatches,
        unmatchedRecords: linkResult.unmatchedRecords,
        maxUnmatchedRecords: targets.maxUnmatchedRecords,
      },
    },
    {
      id: "G2",
      passed:
        processed.persons.length === targets.ids && nonOutlierIds === targets.nonOutliers && selectedIds === targets.selected,
      value: { ids: processed.persons.length, nonOutliers: nonOutlierIds, selected: selectedIds },
    },
    {
      id: "G3",
      passed:
        out.women === targets.women &&
        out.men === targets.men &&
        fixed(out.ages.mean) === targets.ageMean &&
        fixed(out.ages.sd) === targets.ageSd,
      value: { women: out.women, men: out.men, ageMean: fixed(out.ages.mean), ageSd: fixed(out.ages.sd) },
    },
    {
      id: "G4",
      passed: g4 === 0,
      value: { mismatchedTrialKeys: g4 },
    },
    {
      id: "G5",
      passed: out.selected.length > 0 && out.ages.min >= targets.ageMin,
      value: { ageMin: out.ages.min, minimum: targets.ageMin },
    },
    {
      id: "G6",
      passed: out.matchable.rows > 0 && out.matchable.unique / out.matchable.rows <= targets.maxMatchableShare,
      value: { ...out.matchable, maxMatchableShare: targets.maxMatchableShare },
    },
    {
      id: "G7",
      passed: out.smallestCell >= targets.minCell,
      value: { smallestCell: out.smallestCell, minCellSize: targets.minCell },
    },
    {
      id: "G8",
      passed: exactBound.every((s) => s <= targets.maxBoundShare),
      value: { largestShare: Math.max(...boundShares), maxBoundShare: targets.maxBoundShare },
    },
  ];
  const passed = gates.every((g) => g.passed);

  const files: Record<string, string | Uint8Array> = {};
  const outputs: Record<string, string> = {};
  if (passed) {
    files[DATASET.CODEBOOK] = inputs.codebook;
    files[DATASET.SCORES] = out.scores;
    files[DATASET.FIGURE_CELLS] = json(out.figureCells);
    files[DATASET.DESIGN_SUMMARY] = json(out.designSummary);
    files[DATASET.SAMPLE_TOTALS] = json(out.sampleTotals);
    files[DATASET.LINKAGE_GATE] = json({
      matchableShare: out.matchable.share,
      maxMatchableShare: targets.maxMatchableShare,
      minCellSize: targets.minCell,
      smallestCell: out.smallestCell,
    });
    for (const [name, content] of Object.entries(files)) outputs[name] = hash("sha256", content);
  }
  const rawCounts = (c: RawCounts) => ({ ...c });
  files[DATASET.GATE_RECORD] = json({
    schemaVersion: 1,
    dataset: DATASET.ID,
    inputs: inputRecord,
    structure: {
      men: rawCounts(men.counts),
      women: rawCounts(women.counts),
      processedRows: processed.rows,
    },
    gates,
    passed,
    outputs,
    codeHash: codeHash(),
  });
  return { passed, gates, files };
}

/** What `main` reads and writes; a test passes its own pins, targets and output folder. */
export type MainEnvironment = { readonly pins?: Pins; readonly targets?: Targets; readonly outputDir?: URL };

/** The command line: returns the exit code (0 only when every gate passed and, with `--check`, every file matches). */
export async function main(args: readonly string[], env: MainEnvironment = {}): Promise<number> {
  const pins = env.pins ?? SOURCE.FILES;
  const outputDir = env.outputDir ?? OUTPUT_DIR;
  const check = args.includes("--check");
  const folder = args.find((a) => !a.startsWith("--"));
  if (folder === undefined || args.some((a) => a.startsWith("--") && a !== "--check")) {
    console.error("usage: node tools/mental-rotation/extract.ts <folder with the four source files> [--check]");
    return 2;
  }
  const read = (key: FileKey) => readFileSync(join(folder, pins[key].NAME));
  const result = extract({ codebook: read("codebook"), processed: read("processed"), men: read("men"), women: read("women") }, pins, env.targets);
  for (const g of result.gates) console.log(g.id, g.passed ? "passed" : "FAILED", JSON.stringify(g.value));
  if (check) {
    let same = true;
    for (const [name, content] of Object.entries(result.files)) {
      const committed = readFileSync(new URL(name, outputDir));
      if (!committed.equals(Buffer.from(content))) {
        console.error(`${name} differs from the extraction`);
        same = false;
      }
    }
    if (same) console.log("every file matches the extraction");
    return same && result.passed ? 0 : 1;
  }
  const temps: string[] = [];
  try {
    for (const [name, content] of Object.entries(result.files)) {
      const temp = fileURLToPath(new URL(`${name}.tmp`, outputDir));
      writeFileSync(temp, content);
      temps.push(temp);
    }
    for (const temp of temps) renameSync(temp, temp.slice(0, -".tmp".length));
  } finally {
    for (const temp of temps) rmSync(temp, { force: true });
  }
  for (const name of Object.keys(result.files)) console.log(`wrote ${fileURLToPath(new URL(name, outputDir))}`);
  return result.passed ? 0 : 1;
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (e: unknown) => {
      console.error(e instanceof Error ? e.message : e);
      process.exit(1);
    },
  );
}
