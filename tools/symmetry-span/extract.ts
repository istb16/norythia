import { createHash } from "node:crypto";
import { readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { Readable } from "node:stream";
import { fileURLToPath } from "node:url";
import { createInflateRaw } from "node:zlib";
import { forEachCell, sharedStrings, sheetPath, zipEntries, zipEntryRaw, readZipEntry } from "../norms/xlsx.ts";
import { DATASET, PRACTICE, PROCEDURE, SOURCE } from "./rule.ts";

/**
 * The one-off extraction of ds-009 (`symspan-trials.csv`) from the RODBUK
 * archive `Data_raw_Online-Lab.zip`, which is kept locally only.
 *
 *   node tools/symmetry-span/extract.ts <path to Data_raw_Online-Lab.zip> [--check]
 *
 * It checks the archive's size, MD5 and SHA-256 and each used member's size
 * and SHA-256 against `SOURCE` (rule.ts), reads the three SymSPAN raw files
 * straight from the archive (each sheet scanned row by row from a streamed
 * inflate, so no whole-sheet string is built), checks the pinned header of
 * each file, and writes one row per test trial. With `--check` it rebuilds
 * the file and compares it byte for byte with the committed one. It computes
 * no statistic: only per-trial values are written, and the deadline of every
 * run with the full practice is checked against the pre-registered formula.
 */

export type Session = "online" | "L1" | "L2";

/** The exact header of each source file. The lab files name the id column `subject` and add the n-back columns. */
export const ONLINE_HEADER: readonly string[] = Object.freeze([
  "build",
  "computer.platform",
  "date",
  "time",
  "subjectid",
  "group",
  "session",
  "blockcode",
  "blocknum",
  "trialcode",
  "trialnum",
  "response",
  "correct",
  "latency",
  "currentsetsize",
  "list.TestSquareList.nextvalue",
  "symmetryproblemcount",
  "picture.SymmetryProblem.currentitem",
  "symmetryaccuracy",
  "symmetrytotalerrors",
  "symmetryaccerrors",
  "symmetryspeederrors",
  "symmetrytimeout",
  "totalcorrectsquares",
  "totalrecalledsets",
  "sspan",
  "trialCount",
  "recalledSquares_perTrial",
  "recalledSquaresACC_perTrial",
  "correctSymmetry_perTrial",
  "symmetryACC_perTrial",
]);

export const LAB_HEADER: readonly string[] = Object.freeze([
  "build",
  "computer.platform",
  "date",
  "time",
  "subject",
  "N-BACK condition",
  "general_well_being_after_N-back",
  "physical_tiredness_after_N-back",
  "mental_tiredness_after_N-back",
  "task_evaluation_after_N-back",
  "N-back_elapsedtime",
  ...ONLINE_HEADER.slice(5),
]);

/** Where the source files differ: the id column. */
const ID_COLUMN: Readonly<Record<Session, string>> = { online: "subjectid", L1: "subject", L2: "subject" };
const HEADER: Readonly<Record<Session, readonly string[]>> = { online: ONLINE_HEADER, L1: LAB_HEADER, L2: LAB_HEADER };

/** The test block, its event codes, and the practice events that set the deadline. */
const TEST_BLOCK = "TestBoth";
const PRACTICE_BLOCK = "PracSymmetry";
const PRACTICE_EVENT = "prac_show_symmetry";
const TEST_EVENTS = new Set(["show_symmetry", "solve_symmetry", "show_square", "recall_square", "square_feedback"]);
/** A judgment not made before the deadline: the pattern event ends without a response. */
const LATE_RESPONSE = "0";
/** Recall responses other than a cell: a skipped position, clearing the grid, ending recall. */
const SKIP = "_";
const CLEAR = "clear";
const EXIT = "exit";
const CELL = /^R[1-4]C[1-4]$/;
/** The deadline formula must reproduce the source's value within this many ms. */
export const DEADLINE_TOL = 1e-6;

/** The source text of the columns that are read. */
type Event = {
  readonly id: string;
  readonly group: string;
  readonly block: string;
  readonly code: string;
  readonly response: string;
  readonly correct: string;
  readonly latency: string;
  readonly setSize: string;
  readonly cell: string;
  readonly timeout: string;
  readonly total: string;
};

export type TrialRow = {
  readonly session: Session;
  readonly subjectid: string;
  readonly trial: number;
  readonly setSize: number;
  readonly scoreCumulative: number;
  readonly scoreEvents: number;
  readonly judgmentsCorrect: number;
  readonly judgmentsLate: number;
  readonly deadlineMs: string;
};

/** Structure counts printed by the tool and recorded in the NOTICE. No score enters them. */
export type SessionSummary = {
  readonly events: number;
  readonly runs: number;
  readonly runsWithTest: number;
  /** Runs with a test block whose practice has exactly `PRACTICE.JUDGMENTS` latencies; the deadline was checked. */
  readonly deadlineChecked: number;
  /** Runs with a test block and another number of practice latencies; listed as `id (n)`. */
  readonly deadlineUnchecked: readonly string[];
  /** Test events after the last feedback row of a run (an interrupted trial); not written. */
  readonly trailingEvents: number;
  readonly rows: number;
};

/** The archive pins of `SOURCE`, widened so that a test can pass other values. */
export type Pins = {
  readonly ZIP_BYTES: number;
  readonly ZIP_MD5: string;
  readonly ZIP_SHA256: string;
  readonly SHEET: string;
  readonly MEMBERS: Readonly<Record<Session, { readonly NAME: string; readonly BYTES: number; readonly SHA256: string }>>;
};

function hash(algorithm: "md5" | "sha256", bytes: Uint8Array): string {
  return createHash(algorithm).update(bytes).digest("hex");
}

function integer(text: string, what: string): number {
  if (!/^-?[0-9]+$/.test(text)) throw new Error(`${what}: ${JSON.stringify(text)} is not an integer`);
  return Number(text);
}

function decimal(text: string, what: string): number {
  if (!/^[0-9]+(?:\.[0-9]+)?$/.test(text)) throw new Error(`${what}: ${JSON.stringify(text)} is not a decimal number`);
  return Number(text);
}

/** Column letters of a cell reference as a 0-based index ("A1" → 0, "AE1" → 30). */
function columnIndex(ref: string): number {
  const letters = /^([A-Z]+)[0-9]+$/.exec(ref)?.[1];
  if (!letters) throw new Error(`bad cell reference ${JSON.stringify(ref)}`);
  return [...letters].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
}

const ROW_END = Buffer.from("</row>");

/** Each `<row>` element of a sheet, in order, from its stored bytes. Only whole rows are decoded. */
async function* sheetRows(raw: Buffer, method: number): AsyncGenerator<string> {
  if (method !== 0 && method !== 8) throw new Error(`unsupported compression ${method}`);
  const source = method === 0 ? Readable.from([raw]) : Readable.from([raw]).pipe(createInflateRaw());
  let pending: Buffer = Buffer.alloc(0);
  const rows = (text: string) => [...text.matchAll(/<row\b[^>]*?(?:\/>|>[\s\S]*?<\/row>)/g)].map((m) => m[0]);
  for await (const chunk of source as AsyncIterable<Buffer>) {
    pending = pending.length === 0 ? chunk : Buffer.concat([pending, chunk]);
    const end = pending.lastIndexOf(ROW_END);
    if (end < 0) continue;
    const whole = pending.subarray(0, end + ROW_END.length).toString("utf8");
    pending = Buffer.from(pending.subarray(end + ROW_END.length));
    yield* rows(whole);
  }
  yield* rows(pending.toString("utf8"));
}

/** The cells of each sheet row as text by column index; the first row must equal `header` exactly. */
async function* sheetEvents(xlsx: Buffer, session: Session, sheet: string): AsyncGenerator<Event> {
  const entries = zipEntries(xlsx);
  const strings = sharedStrings(xlsx, entries);
  const { entry, raw } = zipEntryRaw(xlsx, entries, sheetPath(xlsx, entries, sheet));
  const header = HEADER[session];
  const at = (name: string) => {
    const i = header.indexOf(name);
    if (i < 0) throw new Error(`no column ${name}`);
    return i;
  };
  const col = {
    id: at(ID_COLUMN[session]),
    group: at("group"),
    block: at("blockcode"),
    code: at("trialcode"),
    response: at("response"),
    correct: at("correct"),
    latency: at("latency"),
    setSize: at("currentsetsize"),
    cell: at("list.TestSquareList.nextvalue"),
    timeout: at("symmetrytimeout"),
    total: at("totalcorrectsquares"),
  };
  let first = true;
  for await (const xml of sheetRows(raw, entry.method)) {
    const cells: string[] = [];
    forEachCell(xml, strings, (ref, value) => {
      cells[columnIndex(ref)] = value;
    });
    if (!first && cells.length > header.length) throw new Error(`${session}: a cell lies outside the pinned header`);
    if (first) {
      first = false;
      const found = Array.from({ length: Math.max(cells.length, header.length) }, (_, i) => cells[i] ?? "");
      if (found.length !== header.length || found.some((h, i) => h !== header[i])) {
        throw new Error(`${session}: header is ${JSON.stringify(found)}, not the pinned ${header.length} names`);
      }
      continue;
    }
    if (cells.length === 0) continue;
    const get = (i: number) => cells[i] ?? "";
    yield {
      id: get(col.id),
      group: get(col.group),
      block: get(col.block),
      code: get(col.code),
      response: get(col.response),
      correct: get(col.correct),
      latency: get(col.latency),
      setSize: get(col.setSize),
      cell: get(col.cell),
      timeout: get(col.timeout),
      total: get(col.total),
    };
  }
  if (first) throw new Error(`${session}: the sheet is empty`);
}

/** The squares recalled at each position: events after the last `clear`, up to `exit`. */
function recalled(events: readonly Event[], where: string): string[] {
  let list: string[] = [];
  for (const e of events) {
    if (e.code !== "recall_square") continue;
    if (e.response === EXIT) break;
    if (e.response === CLEAR) list = [];
    else if (e.response === SKIP || CELL.test(e.response)) list.push(e.response);
    else throw new Error(`${where}: unknown recall response ${JSON.stringify(e.response)}`);
  }
  return list;
}

/** The serial-position score: positions 1..k where the recalled cell is the cell shown there. */
export function serialScore(shown: readonly string[], recall: readonly string[], k: number): number {
  let score = 0;
  for (let i = 0; i < k; i++) if (recall[i] !== undefined && recall[i] !== SKIP && recall[i] === shown[i]) score++;
  return score;
}

/** mean + SD_MULTIPLIER × SD of the practice latencies (SD with n − 1, as pre-registered). */
export function deadline(latencies: readonly number[]): number {
  const n = latencies.length;
  const mean = latencies.reduce((s, x) => s + x, 0) / n;
  const ss = latencies.reduce((s, x) => s + (x - mean) ** 2, 0);
  const divisor = PROCEDURE.PROCESSING_LIMIT.SD === "sample" ? n - 1 : n;
  return mean + PROCEDURE.PROCESSING_LIMIT.SD_MULTIPLIER * Math.sqrt(ss / divisor);
}

/**
 * One session's trial rows from its event rows in file order. A run is a
 * stretch of consecutive rows with the same id and `group`; the cumulative
 * score restarts at each run, trial numbers run on across the runs of an id.
 */
export async function sessionRows(
  session: Session,
  events: AsyncIterable<Event> | Iterable<Event>,
): Promise<{ rows: TrialRow[]; summary: SessionSummary }> {
  const byId = new Map<string, TrialRow[]>();
  let runs = 0;
  let runsWithTest = 0;
  let deadlineChecked = 0;
  const deadlineUnchecked: string[] = [];
  let trailingEvents = 0;
  let eventCount = 0;

  type Run = { id: string; group: string; practice: number[]; timeout?: string; total: number; trial: Event[]; tested: boolean };
  let run: Run | undefined;

  const closeRun = () => {
    if (!run) return;
    trailingEvents += run.trial.length;
    if (run.tested) {
      runsWithTest++;
      const where = `${session} ${run.id} (run ${run.group})`;
      if (run.practice.length === PRACTICE.JUDGMENTS) {
        const computed = deadline(run.practice);
        const stored = decimal(run.timeout ?? "", `${where} symmetrytimeout`);
        if (!(Math.abs(computed - stored) <= DEADLINE_TOL)) {
          throw new Error(`${where}: the deadline ${stored} is not mean + ${PROCEDURE.PROCESSING_LIMIT.SD_MULTIPLIER} SD (${computed})`);
        }
        deadlineChecked++;
      } else {
        deadlineUnchecked.push(`${run.id} (${run.practice.length})`);
      }
    }
  };

  for await (const e of events) {
    eventCount++;
    if (!run || run.id !== e.id || run.group !== e.group) {
      closeRun();
      runs++;
      run = { id: e.id, group: e.group, practice: [], total: 0, trial: [], tested: false };
    }
    if (e.block === PRACTICE_BLOCK && e.code === PRACTICE_EVENT) {
      run.practice.push(decimal(e.latency, `${session} ${e.id} practice latency`));
      continue;
    }
    if (e.block !== TEST_BLOCK) continue;
    if (!TEST_EVENTS.has(e.code)) throw new Error(`${session} ${e.id}: unknown test event ${JSON.stringify(e.code)}`);
    run.tested = true;
    if (run.timeout === undefined) run.timeout = e.timeout;
    else if (run.timeout !== e.timeout) throw new Error(`${session} ${e.id}: the deadline changes within the test block`);
    if (e.code !== "square_feedback") {
      run.trial.push(e);
      continue;
    }
    const rows = byId.get(e.id) ?? [];
    byId.set(e.id, rows);
    const where = `${session} ${e.id} trial ${rows.length + 1}`;
    const k = integer(e.setSize, `${where} currentsetsize`);
    const total = integer(e.total, `${where} totalcorrectsquares`);
    const shown = run.trial.filter((t) => t.code === "show_square").map((t) => t.cell);
    let judgmentsCorrect = 0;
    let judgmentsLate = 0;
    for (const t of run.trial) {
      if (t.code === "solve_symmetry") {
        if (t.correct !== "0" && t.correct !== "1") throw new Error(`${where}: correct is ${JSON.stringify(t.correct)}`);
        if (t.correct === "1") judgmentsCorrect++;
      } else if (t.code === "show_symmetry" && t.response === LATE_RESPONSE) {
        judgmentsLate++;
      }
    }
    decimal(e.timeout, `${where} symmetrytimeout`);
    rows.push({
      session,
      subjectid: e.id,
      trial: rows.length + 1,
      setSize: k,
      scoreCumulative: total - run.total,
      scoreEvents: serialScore(shown, recalled(run.trial, where), k),
      judgmentsCorrect,
      judgmentsLate,
      deadlineMs: e.timeout,
    });
    run.total = total;
    run.trial = [];
  }
  closeRun();
  const rows = [...byId.values()].flat();
  return {
    rows,
    summary: { events: eventCount, runs, runsWithTest, deadlineChecked, deadlineUnchecked, trailingEvents, rows: rows.length },
  };
}

/** RFC 4180 is not needed: no field holds a comma, a quote or a line break (checked). */
export function toCsv(rows: readonly TrialRow[]): string {
  const lines = [DATASET.COLUMNS.join(",")];
  for (const r of rows) {
    const fields = DATASET.COLUMNS.map((c) => String(r[c as keyof TrialRow]));
    if (fields.some((f) => /[",\r\n]/.test(f))) throw new Error(`a field needs quoting: ${fields.join("|")}`);
    lines.push(fields.join(","));
  }
  return `${lines.join("\n")}\n`;
}

/** Checks the archive and member pins, then extracts all three sessions. */
export async function extract(
  zip: Buffer,
  pins: Pins = SOURCE,
): Promise<{ csv: string; summaries: Record<Session, SessionSummary> }> {
  if (zip.length !== pins.ZIP_BYTES) throw new Error(`the archive has ${zip.length} bytes, not ${pins.ZIP_BYTES}`);
  const md5 = hash("md5", zip);
  if (md5 !== pins.ZIP_MD5) throw new Error(`the archive's MD5 ${md5} is not the pinned ${pins.ZIP_MD5}`);
  const sha = hash("sha256", zip);
  if (sha !== pins.ZIP_SHA256) throw new Error(`the archive's SHA-256 ${sha} is not the pinned ${pins.ZIP_SHA256}`);
  const entries = zipEntries(zip);
  const rows: TrialRow[] = [];
  const summaries = {} as Record<Session, SessionSummary>;
  for (const session of DATASET.SESSIONS as readonly Session[]) {
    const member = pins.MEMBERS[session];
    const bytes = readZipEntry(zip, entries, member.NAME);
    if (bytes.length !== member.BYTES) throw new Error(`${member.NAME} has ${bytes.length} bytes, not ${member.BYTES}`);
    const memberSha = hash("sha256", bytes);
    if (memberSha !== member.SHA256) throw new Error(`${member.NAME}: SHA-256 ${memberSha} is not the pinned ${member.SHA256}`);
    const result = await sessionRows(session, sheetEvents(bytes, session, pins.SHEET));
    rows.push(...result.rows);
    summaries[session] = result.summary;
  }
  return { csv: toCsv(rows), summaries };
}

export const OUTPUT_URL = new URL(`../../docs/reference/datasets/${DATASET.ID}/${DATASET.FILE}`, import.meta.url);

async function main(args: readonly string[]): Promise<number> {
  const check = args.includes("--check");
  const input = args.find((a) => !a.startsWith("--"));
  if (input === undefined || args.some((a) => a.startsWith("--") && a !== "--check")) {
    console.error("usage: node tools/symmetry-span/extract.ts <path to Data_raw_Online-Lab.zip> [--check]");
    return 2;
  }
  const { csv, summaries } = await extract(readFileSync(input));
  for (const [session, s] of Object.entries(summaries)) console.log(session, JSON.stringify(s));
  console.log(`${DATASET.FILE}: SHA-256 ${hash("sha256", Buffer.from(csv, "utf8"))}`);
  if (check) {
    const committed = readFileSync(OUTPUT_URL, "utf8");
    if (committed !== csv) {
      console.error(`${DATASET.FILE} differs from the extraction of ${input}`);
      return 1;
    }
    console.log(`${DATASET.FILE} matches the extraction`);
    return 0;
  }
  const temp = fileURLToPath(new URL(`${DATASET.FILE}.tmp`, OUTPUT_URL));
  try {
    writeFileSync(temp, csv);
    renameSync(temp, OUTPUT_URL);
  } finally {
    rmSync(temp, { force: true });
  }
  console.log(`wrote ${fileURLToPath(OUTPUT_URL)}`);
  return 0;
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
