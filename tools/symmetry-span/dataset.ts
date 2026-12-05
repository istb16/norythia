import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { DATASET, DESIGN, SELECTION } from "./rule.ts";

/**
 * Reader of the symmetry span extract (ds-009), the pre-registered selection
 * rule and the input check H1. Nothing here sums or averages score values:
 * H1 checks bytes, structure, ranges, the agreement of the two score columns
 * row by row, and the id counts of the selection rule. The processing-accuracy
 * rule counts each person's correct judgments, as the rule requires.
 */

/** A hard stop of the pre-registered method (H1–H7). The message starts with the id. */
export class HardStop extends Error {
  readonly id: string;

  constructor(id: string, detail: string) {
    super(`${id}: ${detail}`);
    this.name = "HardStop";
    this.id = id;
  }
}

export const DATA_URL = new URL(`../../docs/reference/datasets/${DATASET.ID}/${DATASET.FILE}`, import.meta.url);

export type Session = (typeof DATASET.SESSIONS)[number];

export type Trial = {
  readonly session: Session;
  readonly subjectid: string;
  readonly trial: number;
  readonly setSize: number;
  readonly scoreCumulative: number;
  readonly scoreEvents: number;
  readonly judgmentsCorrect: number;
  readonly judgmentsLate: number;
  readonly deadlineMs: number;
};

/** The trials of one id in one session, in `trial` order. */
export type Person = { readonly session: Session; readonly subjectid: string; readonly trials: readonly Trial[] };

/** Per session: rows, distinct ids, design-complete ids and selected ids. */
export type Counts = Readonly<Record<"rows" | "ids" | "designIds" | "selectedIds", Readonly<Record<Session, number>>>>;

export type Checked = {
  readonly trials: readonly Trial[];
  readonly persons: readonly Person[];
  /** Ids that pass the design rule, per session. */
  readonly design: readonly Person[];
  /** Ids that pass the design and the processing-accuracy rule, per session. */
  readonly selected: readonly Person[];
  readonly counts: Counts;
};

/** The source's id column: a whole number, or the spreadsheet error value of rows that lost their id. */
const ID = /^(?:[0-9]+|#N\/A)$/;
const WHOLE = /^-?[0-9]+$/;
const DECIMAL = /^[0-9]+(?:\.[0-9]+)?$/;

export function sha256(bytes: Uint8Array | string): string {
  return createHash("sha256").update(bytes).digest("hex");
}

/** The scripted set sizes of the 12 trials, as a multiset key ("2:3,3:3,4:3,5:3"). */
const DESIGN_KEY = DESIGN.SET_SIZES.map((k) => `${k}:${DESIGN.TRIALS_PER_SET_SIZE}`).join(",");

/** Judgments of a design-complete person (Σ k over the design). */
export const DESIGN_JUDGMENTS = DESIGN.SET_SIZES.reduce((s, k) => s + k, 0) * DESIGN.TRIALS_PER_SET_SIZE;

/** Design rule: exactly the scripted trials, three of each set size 2–5. */
export function isDesignComplete(trials: readonly Trial[]): boolean {
  if (trials.length !== DESIGN.SET_SIZES.length * DESIGN.TRIALS_PER_SET_SIZE) return false;
  const n = new Map<number, number>();
  for (const t of trials) n.set(t.setSize, (n.get(t.setSize) ?? 0) + 1);
  return [...n].sort((a, b) => a[0] - b[0]).map(([k, c]) => `${k}:${c}`).join(",") === DESIGN_KEY;
}

/** Processing-accuracy rule: at least `SELECTION.MIN_CORRECT` correct judgments (late ones count as wrong). */
export function passesAccuracy(trials: readonly Trial[]): boolean {
  return trials.reduce((s, t) => s + t.judgmentsCorrect, 0) >= SELECTION.MIN_CORRECT;
}

/** Parses the CSV: exact header, field forms and ranges that hold on every row. */
export function parseTrials(text: string): Trial[] {
  const lines = text.split("\n");
  if (lines.at(-1) !== "") throw new HardStop("H1", "the file does not end with a line break");
  lines.pop();
  const header = lines.shift();
  if (header !== DATASET.COLUMNS.join(",")) throw new HardStop("H1", `header ${JSON.stringify(header)}`);
  return lines.map((line, i) => {
    const at = `line ${i + 2}`;
    const f = line.split(",");
    if (f.length !== DATASET.COLUMNS.length) throw new HardStop("H1", `${at}: ${f.length} fields`);
    const [session, subjectid, ...rest] = f as [string, string, ...string[]];
    if (!(DATASET.SESSIONS as readonly string[]).includes(session)) throw new HardStop("H1", `${at}: session ${JSON.stringify(session)}`);
    if (!ID.test(subjectid)) throw new HardStop("H1", `${at}: subjectid ${JSON.stringify(subjectid)}`);
    const [trial, setSize, scoreCumulative, scoreEvents, judgmentsCorrect, judgmentsLate] = rest
      .slice(0, 6)
      .map((v, j) => {
        if (!WHOLE.test(v)) throw new HardStop("H1", `${at}: ${DATASET.COLUMNS[j + 2]} ${JSON.stringify(v)} is not an integer`);
        return Number(v);
      }) as [number, number, number, number, number, number];
    const deadlineText = rest[6] ?? "";
    if (!DECIMAL.test(deadlineText) || !(Number(deadlineText) > 0)) {
      throw new HardStop("H1", `${at}: deadlineMs ${JSON.stringify(deadlineText)}`);
    }
    if (!DESIGN.SET_SIZES.includes(setSize)) throw new HardStop("H1", `${at}: setSize ${setSize} is not in 2..5`);
    const inRange = (name: string, v: number) => {
      if (v < 0 || v > setSize) throw new HardStop("H1", `${at}: ${name} ${v} is not in 0..${setSize}`);
    };
    inRange("scoreEvents", scoreEvents);
    inRange("judgmentsCorrect", judgmentsCorrect);
    inRange("judgmentsLate", judgmentsLate);
    if (judgmentsCorrect + judgmentsLate > setSize) {
      throw new HardStop("H1", `${at}: judgmentsCorrect + judgmentsLate is above ${setSize}`);
    }
    return {
      session: session as Session,
      subjectid,
      trial,
      setSize,
      scoreCumulative,
      scoreEvents,
      judgmentsCorrect,
      judgmentsLate,
      deadlineMs: Number(deadlineText),
    };
  });
}

function zeroCounts(): Record<Session, number> {
  return Object.fromEntries(DATASET.SESSIONS.map((s) => [s, 0])) as Record<Session, number>;
}

/** The counts pinned in `rule.ts`. */
export function pinnedCounts(): Counts {
  return { rows: DATASET.ROWS, ids: DATASET.IDS, designIds: DATASET.DESIGN_IDS, selectedIds: DATASET.SELECTED_IDS };
}

/**
 * Groups the rows by (session, id), checks that `trial` runs 1..n without gaps
 * in file order, applies the design and accuracy rules, checks on every
 * design-complete row that `scoreCumulative` lies in 0..k and equals
 * `scoreEvents`, and compares the counts with `expected`.
 */
export function checkTrials(trials: readonly Trial[], expected: Counts = pinnedCounts()): Checked {
  const groups = new Map<string, Trial[]>();
  for (const t of trials) {
    const key = `${t.session} ${t.subjectid}`;
    const list = groups.get(key) ?? [];
    if (t.trial !== list.length + 1) throw new HardStop("H1", `${key}: trial ${t.trial} follows trial ${list.length}`);
    list.push(t);
    groups.set(key, list);
  }
  const persons: Person[] = [...groups.values()].map((list) => ({
    session: list[0]?.session as Session,
    subjectid: list[0]?.subjectid ?? "",
    trials: list,
  }));
  const design = persons.filter((p) => isDesignComplete(p.trials));
  for (const p of design) {
    for (const t of p.trials) {
      const at = `${p.session} ${p.subjectid} trial ${t.trial}`;
      if (t.scoreCumulative < 0 || t.scoreCumulative > t.setSize) {
        throw new HardStop("H1", `${at}: scoreCumulative ${t.scoreCumulative} is not in 0..${t.setSize}`);
      }
      if (t.scoreCumulative !== t.scoreEvents) {
        throw new HardStop("H1", `${at}: scoreCumulative ${t.scoreCumulative} differs from scoreEvents ${t.scoreEvents}`);
      }
    }
  }
  const selected = design.filter((p) => passesAccuracy(p.trials));
  const counts = { rows: zeroCounts(), ids: zeroCounts(), designIds: zeroCounts(), selectedIds: zeroCounts() };
  for (const t of trials) counts.rows[t.session]++;
  for (const p of persons) counts.ids[p.session]++;
  for (const p of design) counts.designIds[p.session]++;
  for (const p of selected) counts.selectedIds[p.session]++;
  for (const key of ["rows", "ids", "designIds", "selectedIds"] as const) {
    for (const s of DATASET.SESSIONS) {
      if (counts[key][s] !== expected[key][s]) {
        throw new HardStop("H1", `${key}.${s} = ${counts[key][s]}, not ${expected[key][s]}`);
      }
    }
  }
  return { trials, persons, design, selected, counts };
}

/** H1 on a file: the SHA-256 pin first, then the rows and their structure. */
export function checkH1(path: string | URL = DATA_URL, expectedSha: string = DATASET.SHA256): Checked {
  const bytes = readFileSync(path);
  const actual = sha256(bytes);
  if (actual !== expectedSha) throw new HardStop("H1", `SHA-256 ${actual} is not the pinned ${expectedSha}`);
  return checkTrials(parseTrials(bytes.toString("utf8")));
}

/** The selected ids of the calibration session, after H1. */
export function readCalibrationSample(): readonly Person[] {
  return checkH1().selected.filter((p) => p.session === SELECTION.CALIBRATION_SESSION);
}
