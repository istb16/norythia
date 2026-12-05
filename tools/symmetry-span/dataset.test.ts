import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  checkH1,
  checkTrials,
  DATA_URL,
  DESIGN_JUDGMENTS,
  HardStop,
  isDesignComplete,
  parseTrials,
  passesAccuracy,
  pinnedCounts,
  readCalibrationSample,
  sha256,
  type Counts,
  type Session,
  type Trial,
} from "./dataset.ts";
import { DATASET, PROCEDURE, SELECTION } from "./rule.ts";

// Structure only (H1) and the selection rule. No test here computes a score
// frequency, sum or mean.

const text = readFileSync(DATA_URL, "utf8");

function stopOf(run: () => unknown): string {
  try {
    run();
  } catch (e) {
    if (e instanceof HardStop) return `${e.id} ${e.message}`;
    throw e;
  }
  throw new Error("no hard stop");
}

/** A synthetic design-complete person: the fixed order, score = k, `correct` judgments spread over the trials. */
function person(session: Session, subjectid: string, correct: number = DESIGN_JUDGMENTS): Trial[] {
  let left = correct;
  return PROCEDURE.FIXED_ORDER.map((k, i) => {
    const judgmentsCorrect = Math.min(k, left);
    left -= judgmentsCorrect;
    return {
      session,
      subjectid,
      trial: i + 1,
      setSize: k,
      scoreCumulative: k,
      scoreEvents: k,
      judgmentsCorrect,
      judgmentsLate: 0,
      deadlineMs: 2500,
    };
  });
}

/** Counts of a synthetic set: every row, id and selected id in session `online`. */
function countsOf(rows: number, ids: number, designIds: number, selectedIds: number): Counts {
  const one = (online: number) => ({ online, L1: 0, L2: 0 });
  return { rows: one(rows), ids: one(ids), designIds: one(designIds), selectedIds: one(selectedIds) };
}

describe("H1 on ds-009", () => {
  it("the file is the pinned extract, with LF line ends", () => {
    expect(sha256(text)).toBe(DATASET.SHA256);
    expect(text.includes("\r")).toBe(false);
  });

  it("the file passes H1 with the pinned counts", () => {
    const { counts, design, selected } = checkH1();
    expect(counts).toEqual({
      rows: { online: 6793, L1: 2496, L2: 2484 },
      ids: { online: 565, L1: 208, L2: 207 },
      designIds: { online: 563, L1: 208, L2: 207 },
      selectedIds: { online: 534, L1: 199, L2: 190 },
    });
    expect(counts).toEqual(pinnedCounts());
    // The processing-accuracy rule removes 29, 9 and 17 design-complete ids.
    const removed = Object.fromEntries(DATASET.SESSIONS.map((s) => [s, counts.designIds[s] - counts.selectedIds[s]]));
    expect(removed).toEqual({ online: 29, L1: 9, L2: 17 });
    expect(selected.every((p) => design.includes(p))).toBe(true);
    expect(readCalibrationSample()).toHaveLength(DATASET.SELECTED_IDS.online);
  });

  it("the two odd online ids are excluded by the design rule only", () => {
    const { persons, design } = checkH1();
    const odd = persons.filter((p) => !design.includes(p)).map((p) => `${p.session} ${p.subjectid} ${p.trials.length}`);
    expect(odd).toEqual(["online #N/A 13", "online 553 24"]);
  });

  it("every design-complete id has the fixed order of set sizes", () => {
    for (const p of checkH1().design) expect(p.trials.map((t) => t.setSize)).toEqual([...PROCEDURE.FIXED_ORDER]);
  });

  it("the two score columns agree on every design-complete row", () => {
    for (const p of checkH1().design) for (const t of p.trials) expect(t.scoreCumulative).toBe(t.scoreEvents);
  });

  it("the NOTICE records the pin and the counts", () => {
    const notice = readFileSync(new URL("NOTICE.md", DATA_URL), "utf8");
    for (const s of [DATASET.SHA256, DATASET.FILE, "565", "563", "534", "208", "199", "207", "190", "11,773"]) {
      expect(notice).toContain(s);
    }
  });
});

describe("the selection rule", () => {
  it("excludes a 13-trial and a 24-trial id by their trial counts", () => {
    const thirteen = [...person("online", "1"), { ...person("online", "1")[11]!, trial: 13 }];
    const twentyFour = [...person("online", "2"), ...person("online", "2").map((t) => ({ ...t, trial: t.trial + 12 }))];
    expect(isDesignComplete(thirteen)).toBe(false);
    expect(isDesignComplete(twentyFour)).toBe(false);
    expect(isDesignComplete(person("online", "3"))).toBe(true);
    const { design } = checkTrials([...thirteen, ...twentyFour, ...person("online", "3")], countsOf(49, 3, 1, 1));
    expect(design.map((p) => p.subjectid)).toEqual(["3"]);
  });

  it("excludes 12 trials that are not three of each set size", () => {
    const skewed = person("online", "1").map((t, i) => (i === 0 ? { ...t, setSize: 3, scoreCumulative: 3, scoreEvents: 3 } : t));
    expect(isDesignComplete(skewed)).toBe(false);
  });

  it("keeps 36 of 42 correct judgments and excludes 35", () => {
    expect(SELECTION.MIN_CORRECT).toBe(36);
    expect(DESIGN_JUDGMENTS).toBe(42);
    expect(passesAccuracy(person("online", "1", 36))).toBe(true);
    expect(passesAccuracy(person("online", "1", 35))).toBe(false);
    const { selected } = checkTrials([...person("online", "a", 36), ...person("online", "b", 35)], countsOf(24, 2, 2, 1));
    expect(selected.map((p) => p.subjectid)).toEqual(["a"]);
  });

  it("counts a late judgment as wrong", () => {
    const late = person("online", "1", 36).map((t, i) => (i === 11 ? { ...t, judgmentsCorrect: t.judgmentsCorrect - 1, judgmentsLate: 1 } : t));
    expect(late.reduce((s, t) => s + t.judgmentsCorrect, 0)).toBe(35);
    expect(passesAccuracy(late)).toBe(false);
  });

  it("applies per session, so an id can be selected in one session and not in another", () => {
    const rows = [...person("L1", "7", 40), ...person("L2", "7", 30)];
    const expected: Counts = {
      rows: { online: 0, L1: 12, L2: 12 },
      ids: { online: 0, L1: 1, L2: 1 },
      designIds: { online: 0, L1: 1, L2: 1 },
      selectedIds: { online: 0, L1: 1, L2: 0 },
    };
    expect(checkTrials(rows, expected).selected.map((p) => p.session)).toEqual(["L1"]);
  });
});

describe("H1 rejects", () => {
  const ok = person("online", "1");
  const counts = countsOf(12, 1, 1, 1);
  const edit = (i: number, change: Partial<Trial>) => ok.map((t, j) => (j === i ? { ...t, ...change } : t));

  it("a file whose SHA-256 differs from the pin", () => {
    expect(stopOf(() => checkH1(DATA_URL, "0".repeat(64)))).toMatch(/^H1 H1: SHA-256/);
  });

  it("a score mismatch on a design-complete row", () => {
    expect(stopOf(() => checkTrials(edit(4, { scoreEvents: 2 }), counts))).toMatch(/^H1 .*scoreCumulative 3 differs from scoreEvents 2/);
  });

  it("a cumulative score outside 0..k on a design-complete row", () => {
    expect(stopOf(() => checkTrials(edit(0, { scoreCumulative: 3, scoreEvents: 3 }), counts))).toMatch(/not in 0\.\.2/);
    expect(stopOf(() => checkTrials(edit(0, { scoreCumulative: -1 }), counts))).toMatch(/not in 0\.\.2/);
  });

  it("a gap or a repeat in `trial`", () => {
    expect(stopOf(() => checkTrials(edit(5, { trial: 7 }), counts))).toMatch(/^H1 .*trial 7 follows trial 5/);
    expect(stopOf(() => checkTrials(edit(5, { trial: 5 }), counts))).toMatch(/trial 5 follows trial 5/);
  });

  it("other counts", () => {
    expect(stopOf(() => checkTrials(ok, countsOf(12, 1, 1, 0)))).toMatch(/^H1 .*selectedIds\.online = 1, not 0/);
    expect(stopOf(() => checkTrials(ok, countsOf(11, 1, 1, 1)))).toMatch(/rows\.online = 12, not 11/);
  });

  const header = DATASET.COLUMNS.join(",");
  const line = "online,1,1,2,2,2,2,0,2500.5";

  it("a changed header, a missing final line break or a wrong field count", () => {
    expect(parseTrials(`${header}\n${line}\n`)).toHaveLength(1);
    expect(stopOf(() => parseTrials(`${header.replace("trial", "Trial")}\n${line}\n`))).toMatch(/^H1 .*header/);
    expect(stopOf(() => parseTrials(`${header}\n${line}`))).toMatch(/line break/);
    expect(stopOf(() => parseTrials(`${header}\n${line},1\n`))).toMatch(/10 fields/);
  });

  it("fields out of form or range on any row", () => {
    const bad = (from: string, to: string) => stopOf(() => parseTrials(`${header}\n${line.replace(from, to)}\n`));
    expect(bad("online", "lab")).toMatch(/session "lab"/);
    expect(bad("online,1,", "online,x1,")).toMatch(/subjectid "x1"/);
    expect(bad(",1,2,2,", ",1,6,2,")).toMatch(/setSize 6 is not in 2\.\.5/);
    expect(bad(line, "online,1,1,2,2,3,2,0,2500.5")).toMatch(/scoreEvents 3 is not in 0\.\.2/);
    expect(bad(line, "online,1,1,2,2,2,2,3,2500.5")).toMatch(/judgmentsLate 3 is not in 0\.\.2/);
    expect(bad(",2,2,0,2500.5", ",2,2,1,2500.5")).toMatch(/judgmentsCorrect \+ judgmentsLate is above 2/);
    expect(bad("2500.5", "-1")).toMatch(/deadlineMs/);
    expect(bad(",1,2,2,2,", ",1,2,2.5,2,")).toMatch(/scoreCumulative "2\.5" is not an integer/);
  });
});
