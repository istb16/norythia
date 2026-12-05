import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildXlsx, buildZip } from "../zip-fixture.ts";
import {
  deadline,
  extract,
  LAB_HEADER,
  ONLINE_HEADER,
  OUTPUT_URL,
  serialScore,
  type Pins,
  type Session,
} from "./extract.ts";
import { DATASET, PRACTICE, SOURCE } from "./rule.ts";

// A small synthetic archive with the source's shape: three members, one sheet
// each, the pinned headers, and Inquisit-like event rows. No real data.

type Judgment = "right" | "wrong" | "late";
type TrialSpec = {
  readonly shown: readonly string[];
  readonly recall: readonly string[];
  readonly judgments?: readonly Judgment[];
  /** The script's per-trial increment of `totalcorrectsquares` (defaults to the serial-position score). */
  readonly credit?: number;
};
type RunSpec = { readonly id: string; readonly group: string; readonly trials: readonly TrialSpec[]; readonly practice?: readonly number[] };

/** The script's credit, written out independently: after the last `clear`, position by position up to k. */
function expectedScore(t: TrialSpec): number {
  const after = t.recall.slice(t.recall.lastIndexOf("clear") + 1);
  return t.shown.filter((cell, i) => after[i] === cell).length;
}

const PRACTICE_RTS =[1200, 1500, 900, 2100, 1750, 1300, 1100, 1650, 1400, 980, 2500, 1250, 1320, 1800, 1010];

function header(session: Session): readonly string[] {
  return session === "online" ? ONLINE_HEADER : LAB_HEADER;
}

/** Event rows of one run, in the source's order. */
function runRows(session: Session, spec: RunSpec, timeoutOverride?: string): string[][] {
  const names = header(session);
  const idName = session === "online" ? "subjectid" : "subject";
  const practice = spec.practice ?? PRACTICE_RTS;
  const timeout = timeoutOverride ?? String(deadline(practice));
  const row = (fields: Record<string, string>) => names.map((n) => fields[n] ?? (n === idName ? spec.id : n === "group" ? spec.group : ""));
  const rows: string[][] = [];
  rows.push(row({ blockcode: "InstrPracSquare", trialcode: "instructions" }));
  rows.push(row({ blockcode: "PracSquare", trialcode: "show_square", "list.TestSquareList.nextvalue": "R1C1", latency: "650" }));
  rows.push(row({ blockcode: "PracSquare", trialcode: "recall_square", response: "R2C2" }));
  rows.push(row({ blockcode: "PracSquare", trialcode: "square_feedback", totalcorrectsquares: "7", currentsetsize: "2" }));
  for (const rt of practice) {
    rows.push(row({ blockcode: "PracSymmetry", trialcode: "prac_show_symmetry", response: "lbuttondown", latency: String(rt) }));
    rows.push(row({ blockcode: "PracSymmetry", trialcode: "prac_solve_symmetry", response: "TRUE", correct: "1" }));
  }
  rows.push(row({ blockcode: "PracBoth", trialcode: "show_symmetry", response: "0", symmetrytimeout: timeout }));
  rows.push(row({ blockcode: "PracBoth", trialcode: "square_feedback", totalcorrectsquares: "9", currentsetsize: "2", symmetrytimeout: timeout }));
  let total = 0;
  for (const t of spec.trials) {
    const k = String(t.shown.length);
    const base = { blockcode: "TestBoth", currentsetsize: k, symmetrytimeout: timeout };
    t.shown.forEach((cell, i) => {
      const j = t.judgments?.[i] ?? "right";
      rows.push(row({ ...base, trialcode: "show_symmetry", response: j === "late" ? "0" : "lbuttondown" }));
      if (j !== "late") rows.push(row({ ...base, trialcode: "solve_symmetry", response: "TRUE", correct: j === "right" ? "1" : "0" }));
      rows.push(row({ ...base, trialcode: "show_square", "list.TestSquareList.nextvalue": cell, latency: "650" }));
    });
    for (const r of t.recall) rows.push(row({ ...base, trialcode: "recall_square", response: r }));
    rows.push(row({ ...base, trialcode: "recall_square", response: "exit" }));
    total += t.credit ?? expectedScore(t);
    rows.push(row({ ...base, trialcode: "square_feedback", totalcorrectsquares: String(total), latency: "2500" }));
  }
  return rows;
}

const md5 = (b: Uint8Array) => createHash("md5").update(b).digest("hex");
const sha = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");

type Archive = { zip: Buffer; pins: Pins };

/** An archive whose members hold the given runs; `edit` may change a member's rows before it is written. */
function archive(
  runs: Partial<Record<Session, readonly RunSpec[]>>,
  edit: (session: Session, rows: string[][]) => string[][] = (_, r) => r,
): Archive {
  const members = {} as Record<Session, { NAME: string; BYTES: number; SHA256: string }>;
  const files = (["online", "L1", "L2"] as const).map((session) => {
    const rows = [[...header(session)], ...(runs[session] ?? []).flatMap((r) => runRows(session, r))];
    const data = buildXlsx(SOURCE.SHEET, edit(session, rows));
    const name = `raw/${session}.xlsx`;
    members[session] = { NAME: name, BYTES: data.length, SHA256: sha(data) };
    return { name, data };
  });
  const zip = buildZip([{ name: "raw/readme.txt", data: "not read", deflate: true }, ...files]);
  return {
    zip,
    pins: { ...SOURCE, ZIP_BYTES: zip.length, ZIP_MD5: md5(zip), ZIP_SHA256: sha(zip), MEMBERS: members } as Pins,
  };
}

/** The CSV rows (header removed) of an extraction. */
async function rowsOf(a: Archive): Promise<string[][]> {
  const { csv } = await extract(a.zip, a.pins);
  const lines = csv.trimEnd().split("\n");
  expect(lines[0]).toBe(DATASET.COLUMNS.join(","));
  return lines.slice(1).map((l) => l.split(","));
}

const TWO: TrialSpec = { shown: ["R1C1", "R2C2"], recall: ["R1C1", "R2C2"] };
const THREE: TrialSpec = { shown: ["R1C1", "R3C4", "R4C2"], recall: ["R1C1", "R3C4", "R1C2"] };

describe("the extraction on a synthetic archive", () => {
  it("writes one row per test trial, with the cumulative difference from the first trial on", async () => {
    const rows = await rowsOf(archive({ online: [{ id: "7", group: "100", trials: [TWO, THREE, TWO] }] }));
    expect(rows.map((r) => r.slice(0, 6))).toEqual([
      ["online", "7", "1", "2", "2", "2"],
      ["online", "7", "2", "3", "2", "2"],
      ["online", "7", "3", "2", "2", "2"],
    ]);
    expect(new Set(rows.map((r) => r[8]))).toEqual(new Set([String(deadline(PRACTICE_RTS))]));
  });

  it("rebuilds the score from the events by serial position", async () => {
    const swapped: TrialSpec = { shown: ["R1C1", "R2C2", "R3C3"], recall: ["R2C2", "R1C1", "R3C3"] };
    const skipped: TrialSpec = { shown: ["R1C1", "R2C2", "R3C3"], recall: ["_", "R2C2", "R3C3"] };
    const cleared: TrialSpec = { shown: ["R1C1", "R2C2"], recall: ["R4C4", "clear", "R1C1", "R2C2"] };
    const short: TrialSpec = { shown: ["R1C1", "R2C2", "R3C3", "R4C4"], recall: ["R1C1"] };
    const long: TrialSpec = { shown: ["R1C1", "R2C2"], recall: ["R1C1", "R3C3", "R2C2"] };
    const rows = await rowsOf(archive({ L1: [{ id: "3", group: "5", trials: [swapped, skipped, cleared, short, long] }] }));
    // A swapped pair earns nothing for the two positions; a skip holds its position; `clear` restarts recall;
    // a short recall leaves later positions empty; entries after position k are ignored.
    expect(rows.map((r) => r[5])).toEqual(["1", "2", "2", "1", "1"]);
    expect(rows.map((r) => r[4])).toEqual(rows.map((r) => r[5]));
  });

  it("keeps the script's cumulative score even where the events disagree (H1 compares them later)", async () => {
    const rows = await rowsOf(archive({ L2: [{ id: "9", group: "1", trials: [{ ...TWO, credit: 1 }, TWO] }] }));
    expect(rows.map((r) => [r[4], r[5]])).toEqual([
      ["1", "2"],
      ["2", "2"],
    ]);
  });

  it("counts a late judgment in judgmentsLate and not in judgmentsCorrect", async () => {
    const judged: TrialSpec = { ...THREE, judgments: ["right", "late", "wrong"] };
    const rows = await rowsOf(archive({ online: [{ id: "4", group: "2", trials: [judged] }] }));
    expect(rows[0]?.slice(6, 8)).toEqual(["1", "1"]);
  });

  it("ignores practice and instruction rows", async () => {
    const rows = await rowsOf(archive({ online: [{ id: "4", group: "2", trials: [TWO] }] }));
    // The practice feedback rows carry totals 7 and 9; the test row's score is still its own.
    expect(rows).toHaveLength(1);
    expect(rows[0]?.[4]).toBe("2");
  });

  it("writes a duplicated run as 24 rows under one id, restarting the cumulative score", async () => {
    const twelve = Array.from({ length: 12 }, (_, i) => (i % 2 === 0 ? TWO : THREE));
    const rows = await rowsOf(
      archive({
        online: [
          { id: "553", group: "1", trials: twelve },
          { id: "553", group: "2", trials: twelve, practice: PRACTICE_RTS.map((x) => x + 100) },
        ],
      }),
    );
    expect(rows).toHaveLength(24);
    expect(rows.map((r) => r[2])).toEqual(Array.from({ length: 24 }, (_, i) => String(i + 1)));
    expect(rows[12]?.slice(4, 6)).toEqual(["2", "2"]);
    expect(new Set(rows.map((r) => r[8])).size).toBe(2);
  });

  it("keeps an id written as the error value #N/A", async () => {
    const rows = await rowsOf(archive({ online: [{ id: "#N/A", group: "8", trials: [TWO] }] }));
    expect(rows[0]?.slice(0, 2)).toEqual(["online", "#N/A"]);
  });

  it("orders the rows by session, then by each id's first test trial", async () => {
    const rows = await rowsOf(
      archive({
        online: [
          { id: "2", group: "a", trials: [TWO] },
          { id: "1", group: "b", trials: [TWO] },
        ],
        L1: [{ id: "1", group: "c", trials: [TWO] }],
      }),
    );
    expect(rows.map((r) => `${r[0]} ${r[1]}`)).toEqual(["online 2", "online 1", "L1 1"]);
  });

  it("reports structure counts only", async () => {
    const a = archive({ online: [{ id: "1", group: "a", trials: [TWO] }, { id: "2", group: "b", trials: [TWO], practice: [1000, 1400] }] });
    const { summaries } = await extract(a.zip, a.pins);
    expect(summaries.online).toEqual({
      events: summaries.online.events,
      runs: 2,
      runsWithTest: 2,
      deadlineChecked: 1,
      deadlineUnchecked: ["2 (2)"],
      trailingEvents: 0,
      rows: 2,
    });
    expect(PRACTICE.JUDGMENTS).toBe(PRACTICE_RTS.length);
  });
});

describe("the extraction stops on", () => {
  const ok = { online: [{ id: "1", group: "a", trials: [TWO] }] };

  it("a changed header name", async () => {
    const a = archive(ok, (s, rows) => (s === "L1" ? [rows[0]?.map((h) => (h === "subject" ? "subjectid" : h)) ?? []] : rows));
    await expect(extract(a.zip, a.pins)).rejects.toThrow(/L1: header/);
    const b = archive(ok, (s, rows) => (s === "online" ? [[...(rows[0] ?? []), "extra"], ...rows.slice(1)] : rows));
    await expect(extract(b.zip, b.pins)).rejects.toThrow(/online: header/);
  });

  it("a wrong member hash or size", async () => {
    const a = archive(ok);
    const members = { ...a.pins.MEMBERS, L2: { ...a.pins.MEMBERS.L2, SHA256: "0".repeat(64) } };
    await expect(extract(a.zip, { ...a.pins, MEMBERS: members } as Pins)).rejects.toThrow(/L2\.xlsx: SHA-256/);
    const sized = { ...a.pins.MEMBERS, online: { ...a.pins.MEMBERS.online, BYTES: 1 } };
    await expect(extract(a.zip, { ...a.pins, MEMBERS: sized } as Pins)).rejects.toThrow(/bytes, not 1/);
  });

  it("a wrong archive size, MD5 or SHA-256", async () => {
    const a = archive(ok);
    await expect(extract(a.zip, { ...a.pins, ZIP_BYTES: 3 })).rejects.toThrow(/bytes, not 3/);
    await expect(extract(a.zip, { ...a.pins, ZIP_MD5: "0".repeat(32) })).rejects.toThrow(/MD5/);
    await expect(extract(a.zip, { ...a.pins, ZIP_SHA256: "0".repeat(64) })).rejects.toThrow(/SHA-256/);
    await expect(extract(a.zip)).rejects.toThrow(/bytes, not 104064821/);
  });

  it("a deadline that the formula does not reproduce", async () => {
    const a = archive(ok, (s, rows) =>
      s === "online"
        ? rows.map((r, n) => r.map((v, i) => (n > 0 && ONLINE_HEADER[i] === "symmetrytimeout" && v !== "" ? "3000" : v)))
        : rows,
    );
    await expect(extract(a.zip, a.pins)).rejects.toThrow(/deadline 3000 is not mean \+ 2\.5 SD/);
  });

  it("an unknown recall response or test event", async () => {
    const a = archive({ online: [{ id: "1", group: "a", trials: [{ shown: ["R1C1", "R2C2"], recall: ["R1C1", "R9C9"] }] }] });
    await expect(extract(a.zip, a.pins)).rejects.toThrow(/unknown recall response "R9C9"/);
    const b = archive(ok, (s, rows) =>
      s === "online" ? rows.map((r) => r.map((v) => (v === "show_square" ? "show_dot" : v))) : rows,
    );
    await expect(extract(b.zip, b.pins)).rejects.toThrow(/unknown test event "show_dot"/);
  });
});

describe("the pins", () => {
  it("are the ones written in the NOTICE", () => {
    const notice = readFileSync(new URL("NOTICE.md", OUTPUT_URL), "utf8");
    for (const s of [SOURCE.ZIP_MD5, SOURCE.ZIP_SHA256, SOURCE.ZIP, SOURCE.DOI, DATASET.SHA256]) expect(notice).toContain(s);
    expect(notice).toContain(SOURCE.ZIP_BYTES.toLocaleString("en-US"));
    for (const m of Object.values(SOURCE.MEMBERS)) {
      expect(notice).toContain(m.SHA256);
      expect(notice).toContain(m.NAME);
      expect(notice).toContain(m.BYTES.toLocaleString("en-US"));
    }
  });

  it("the headers have 31 and 37 names, and the lab header adds the n-back columns", () => {
    expect(ONLINE_HEADER).toHaveLength(31);
    expect(LAB_HEADER).toHaveLength(37);
    expect(LAB_HEADER.slice(11)).toEqual(ONLINE_HEADER.slice(5));
  });

  it("the serial-position score credits positions, not set membership", () => {
    expect(serialScore(["R1C1", "R2C2"], ["R2C2", "R1C1"], 2)).toBe(0);
    expect(serialScore(["R1C1", "R2C2"], ["_", "R2C2"], 2)).toBe(1);
    expect(serialScore(["R1C1", "R2C2"], ["R1C1", "R2C2", "R3C3"], 2)).toBe(2);
    expect(serialScore(["R1C1", "R2C2", "R3C3"], [], 3)).toBe(0);
  });

  it("the deadline formula uses the SD with n − 1", () => {
    // mean 2, SD (n − 1) = 1: 2 + 2.5.
    expect(deadline([1, 2, 3])).toBeCloseTo(4.5, 12);
  });
});
