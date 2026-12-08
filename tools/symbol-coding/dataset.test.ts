import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { checkH1, parseScores, readCommitted, sha256, type Expected, type Reader } from "./dataset.ts";
import { codeHash, extract } from "./extract.ts";
import { fixture, pinsOf, sourcesOf, targetsOf } from "./fixture.ts";
import { DATASET } from "./rule.ts";

// H1 on the committed ds-011 files (CI has no source files), and on files the
// extract tool wrote from the synthetic fixture, with planted faults.

describe("ds-011 line endings", () => {
  it("is kept as LF by .gitattributes, since the H1 hashes are over raw bytes", () => {
    const lines = readFileSync(new URL("../../.gitattributes", import.meta.url), "utf8").split(/\r?\n/);
    const general = lines.indexOf("docs/reference/datasets/ds-*/** -text");
    const own = lines.indexOf("docs/reference/datasets/ds-011/* text eol=lf");
    expect(own).toBeGreaterThan(-1);
    // The last matching line wins, so the rule must come after the byte-for-byte rule for all datasets.
    expect(own).toBeGreaterThan(general);
  });

  it("has no CR in the committed files", () => {
    for (const name of [DATASET.SCORES, DATASET.SCORE_COUNTS, DATASET.SAMPLE_TOTALS, DATASET.GATE_RECORD, DATASET.LINKAGE_GATE]) {
      expect(readCommitted(name).includes(13), name).toBe(false);
    }
  });
});

describe("H1 on the committed ds-011 files", () => {
  it("passes with rule.ts's counts and limits, the pinned inputs and the current extract code", () => {
    const c = checkH1();
    expect(c.rows.length).toBe(311175);
    expect(c.sampleTotals.v2.bands.map((b) => b.n)).toEqual([63588, 45847, 48085, 68366, 59710, 25579]);
    expect(c.scoreCounts.v1.bands.map((b) => b.n).reduce((s, n) => s + n, 0)).toBe(228022);
    expect(c.smallestCell).toBe(10);
    expect(c.singles).toBe(2);
    expect(c.linkageGate).toEqual({ matchableShare: 0, maxMatchableShare: 0, minCellSize: 10, smallestCell: 10 });
  });

  it("keeps the two columns only, and no id, exact age or other attribute in any file", () => {
    const csv = readCommitted(DATASET.SCORES).toString("utf8");
    expect(csv.slice(0, csv.indexOf("\n"))).toBe("score,ageBand");
    for (const name of [DATASET.SCORE_COUNTS, DATASET.SAMPLE_TOTALS, DATASET.GATE_RECORD, DATASET.LINKAGE_GATE]) {
      const text = readCommitted(name).toString("utf8");
      for (const word of ["user_id", "test_run_id", "time_of_day", "grand_index", "education_level"]) expect(text, name).not.toContain(`"${word}"`);
    }
  });
});

const f = fixture();
const pins = pinsOf(f.texts);
const targets = targetsOf(f);
const written = await extract(sourcesOf(f.texts), pins, targets);
const files = new Map(Object.entries(written.files).map(([k, c]) => [k, Buffer.from(c)]));

const expected: Expected = {
  v2Rows: targets.v2Rows,
  v1Rows: targets.v1Rows,
  minCell: 10,
  maxMatchableShare: targets.maxMatchableShare,
  maxResidualSingles: targets.maxResidualSingles,
  pins,
  codeHash: () => codeHash(),
};

/** A reader over the written files with some replaced. */
function reader(changes: Record<string, string | ((text: string) => string)> = {}): Reader {
  return (name) => {
    const change = changes[name];
    const base = files.get(name);
    if (base === undefined) throw new Error(`no file ${name}`);
    if (change === undefined) return base;
    return Buffer.from(typeof change === "string" ? change : change(base.toString("utf8")));
  };
}

const json = (edit: (x: Record<string, unknown>) => void) => (text: string) => {
  const x = JSON.parse(text) as Record<string, unknown>;
  edit(x);
  return `${JSON.stringify(x, null, 2)}\n`;
};

describe("H1 on the extract's files", () => {
  it("passes the files as written", () => {
    expect(written.passed).toBe(true);
    const c = checkH1(reader(), expected);
    expect(c.rows.length).toBe(f.v2.length);
    expect(c.smallestCell).toBe(10);
    expect(c.singles).toBe(1);
  });

  it("stops while an owner limit is unset", () => {
    expect(() => checkH1(reader(), { ...expected, maxMatchableShare: null })).toThrow(/limits are not set/);
    expect(() => checkH1(reader(), { ...expected, maxResidualSingles: null })).toThrow(/limits are not set/);
  });

  it("stops on a row count other than rule.ts's", () => {
    expect(() => checkH1(reader(), { ...expected, v2Rows: expected.v2Rows + 1 })).toThrow(/score rows/);
  });

  it("stops on a score beyond its band's ends", () => {
    // The first row is band 1's floor (12); 11 is below it and keeps the order.
    const edit = (t: string) => t.replace("score,ageBand\n12,1\n", "score,ageBand\n11,1\n");
    expect(() => checkH1(reader({ [DATASET.SCORES]: edit }), expected)).toThrow(/beyond the band's ends/);
  });

  it("stops on a pair under the minimum cell, and on another minimum cell", () => {
    // Band 1's ceiling cell (34) holds 10 rows; moving one to 33 keeps the order and leaves 9.
    const edit = (t: string) => t.replace("\n34,1\n", "\n33,1\n");
    expect(() => checkH1(reader({ [DATASET.SCORES]: edit }), expected)).toThrow(/\(34,1\) holds 9 rows/);
    expect(() => checkH1(reader(), { ...expected, minCell: 25 })).toThrow(/another minimum cell/);
  });

  it("stops when the pooled counts disagree with the rows where no band is coded", () => {
    const edit = json((x) => {
      const v2 = x.v2 as { counts: [number, number][] };
      for (const cell of v2.counts) {
        if (cell[0] === 25) cell[1] -= 1;
        if (cell[0] === 26) cell[1] += 1;
      }
    });
    expect(() => checkH1(reader({ [DATASET.SCORE_COUNTS]: edit }), expected)).toThrow(/at score 25/);
  });

  it("stops on a smallest cell or a share the linkage gate misstates, and on a changed limit", () => {
    const cell = json((x) => (x.smallestCell = 11));
    expect(() => checkH1(reader({ [DATASET.LINKAGE_GATE]: cell }), expected)).toThrow(/smallest cell/);
    const share = json((x) => (x.matchableShare = 0.1));
    expect(() => checkH1(reader({ [DATASET.LINKAGE_GATE]: share }), expected)).toThrow(/matchable share/);
    expect(() => checkH1(reader(), { ...expected, maxMatchableShare: 0.5 })).toThrow(/limits are not rule.ts's/);
  });

  it("stops when the derived counts single out more people than the limit", () => {
    expect(() => checkH1(reader(), { ...expected, maxResidualSingles: 0 })).toThrow(/singled out/);
  });

  it("stops on an output, an input pin or the code that the gate record does not name", () => {
    const totals = json(() => undefined);
    const spaced = (t: string) => `${totals(t).trimEnd()} \n`;
    expect(() => checkH1(reader({ [DATASET.SAMPLE_TOTALS]: spaced }), expected)).toThrow(/is not the file the gate record names/);
    expect(() => checkH1(reader(), { ...expected, pins: { ...pins, df50: { ...pins.df50, MD5: "0".repeat(32) } } })).toThrow(/input df50/);
    expect(() => checkH1(reader(), { ...expected, codeHash: () => "0".repeat(64) })).toThrow(/codeHash/);
  });

  it("stops when the gender or the country counts do not sum to n, in either version", () => {
    for (const version of ["v2", "v1"] as const) {
      const women = json((x) => ((x[version] as { women: number }).women += 1));
      expect(() => checkH1(reader({ [DATASET.SAMPLE_TOTALS]: women }), expected), version).toThrow(/the gender counts do not sum to n/);
      const us = json((x) => ((x[version] as { countries: { US: number } }).countries.US += 1));
      expect(() => checkH1(reader({ [DATASET.SAMPLE_TOTALS]: us }), expected), version).toThrow(/the country counts do not sum to n/);
    }
  });

  it("stops when a v2 band's size is not its rows, and when the v1 band sizes do not sum to n", () => {
    const v2Band = json((x) => ((x.v2 as { bands: { n: number }[] }).bands[2] as { n: number }).n += 1);
    expect(() => checkH1(reader({ [DATASET.SAMPLE_TOTALS]: v2Band }), expected)).toThrow(/band 3 has \d+ rows, not \d+/);
    const v1Band = json((x) => ((x.v1 as { bands: { n: number }[] }).bands[0] as { n: number }).n += 1);
    expect(() => checkH1(reader({ [DATASET.SCORE_COUNTS]: v1Band }), expected)).toThrow(/the v1 band sizes do not sum to n/);
  });

  it("stops when the pooled ends differ between the score counts and the totals", () => {
    const edit = json((x) => ((x.v2 as { pooled: { floor: number } }).pooled.floor -= 1));
    expect(() => checkH1(reader({ [DATASET.SAMPLE_TOTALS]: edit }), expected)).toThrow(/the pooled ends differ/);
  });

  it("stops on v2 or v1 counts that are not contiguous", () => {
    // Moving one cell's score keeps the sums, so only the run of scores breaks.
    const v2 = json((x) => (((x.v2 as { counts: [number, number][] }).counts[3] as [number, number])[0] += 100));
    expect(() => checkH1(reader({ [DATASET.SCORE_COUNTS]: v2 }), expected)).toThrow(/the pooled v2 counts are not floor\.\.ceiling/);
    const v1 = json((x) => (((x.v1 as { counts: [number, number][] }).counts[5] as [number, number])[0] += 100));
    expect(() => checkH1(reader({ [DATASET.SCORE_COUNTS]: v1 }), expected)).toThrow(/the v1 counts are not contiguous/);
  });

  it("stops when a v1 band does not hold its quantile cells", () => {
    type Cell = { x: number; below: number; at: number };
    const bands = (x: Record<string, unknown>) => (x.v1 as { bands: { low: Cell; high: Cell }[] }).bands;
    // Band 2 of v1 holds 500 people: p·n is 79.35 for the low cell (below 75, at 25) and 420.65 for the high one (below 400, at 25).
    const edits: ((b: { low: Cell; high: Cell }) => void)[] = [
      (b) => (b.low.below = 80),
      (b) => (b.low.at = 4),
      (b) => (b.low.at = 0),
      (b) => (b.high.at = 20),
      (b) => (b.high.below = 421),
      (b) => (b.high.at = 101),
    ];
    for (const change of edits) {
      const edit = json((x) => change(bands(x)[1] as { low: Cell; high: Cell }));
      expect(() => checkH1(reader({ [DATASET.SCORE_COUNTS]: edit }), expected), String(change)).toThrow(/the v1 band 2 does not hold its quantile cells/);
    }
  });

  it("stops on a committed norms file that is not a pinned norms file, holds a cell under the minimum, or is not the pinned bytes", () => {
    const name = DATASET.NORMS[0] as string;
    const header = (t: string) => t.replace("subtest_name,", "subtest,");
    expect(() => checkH1(reader({ [name]: header }), expected)).toThrow(new RegExp(`${name.replace(".", "\\.")} is not a pinned norms file`));
    const unended = (t: string) => t.trimEnd();
    expect(() => checkH1(reader({ [name]: unended }), expected)).toThrow(/is not a pinned norms file/);
    // The N of the first bin set to 5.
    const small = (t: string) => {
      const lines = t.split("\n");
      const f = (lines[1] as string).split(",");
      f[5] = "5";
      lines[1] = f.join(",");
      return lines.join("\n");
    };
    expect(() => checkH1(reader({ [name]: small }), expected)).toThrow(/a placed cell holds 5 people/);
    // A changed mean, with the gate record naming the changed file, is caught by the pin.
    const changed = (t: string) => t.replace("\nDigit symbol coding,", "\nDigit symbol coding ,");
    const changedText = changed((files.get(name) as Buffer).toString("utf8"));
    expect(changedText).not.toBe((files.get(name) as Buffer).toString("utf8"));
    const named = json((x) => ((x.outputs as Record<string, string>)[name] = sha256(changedText)));
    expect(() => checkH1(reader({ [name]: changed }), expected)).toThrow(/is not the file the gate record names/);
    expect(() => checkH1(reader({ [name]: changed, [DATASET.GATE_RECORD]: named }), expected)).toThrow(new RegExp(`${name.replace(".", "\\.")} is not the pinned file`));
  });

  it("stops when the gate record's G5, G7 or G9 differs from the values recomputed from the files", () => {
    const at = (id: string, edit: (value: Record<string, unknown>) => void) =>
      json((x) => edit(((x.gates as { id: string; value: Record<string, unknown> }[]).find((g) => g.id === id) as { value: Record<string, unknown> }).value));
    const cases: [string, (value: Record<string, unknown>) => void, RegExp][] = [
      ["G5", (v) => (v.smallestCell = 11), /the gate record's G5 differs/],
      ["G5", (v) => (v.minCellSize = 9), /the gate record's G5 differs/],
      ["G7", (v) => (v.share = 0.5), /the gate record's G7 differs from the linkage gate/],
      ["G7", (v) => (v.maxMatchableShare = 0.5), /the gate record's G7 differs from the linkage gate/],
      ["G9", (v) => (v.singles = 0), /the gate record's G9 differs/],
      ["G9", (v) => (v.maxResidualSingles = 5), /the gate record's G9 differs/],
    ];
    for (const [id, edit, message] of cases) {
      expect(() => checkH1(reader({ [DATASET.GATE_RECORD]: at(id, edit) }), expected), `${id} ${String(edit)}`).toThrow(message);
    }
  });

  it("stops on a gate record with a failed gate", () => {
    const edit = json((x) => ((x.gates as { passed: boolean }[])[3] as { passed: boolean }).passed = false);
    expect(() => checkH1(reader({ [DATASET.GATE_RECORD]: edit }), expected)).toThrow(/gate G4 did not pass/);
  });
});

describe("parseScores", () => {
  it("accepts two whole-number columns sorted by band, then score", () => {
    expect(parseScores("score,ageBand\n10,1\n12,1\n9,2\n")).toEqual([
      { score: 10, band: 1 },
      { score: 12, band: 1 },
      { score: 9, band: 2 },
    ]);
  });

  it("refuses a carriage return, another header, a third column, a band outside 1..6 and a wrong order", () => {
    for (const t of [
      "score,ageBand\r\n10,1\r\n",
      "score,band\n10,1\n",
      "score,ageBand\n10,1,5\n",
      "score,ageBand\n10,7\n",
      "score,ageBand\n10.0,1\n",
      "score,ageBand\n0,1\n",
      "score,ageBand\n12,1\n10,1\n",
      "score,ageBand\n10,2\n10,1\n",
      "score,ageBand\n10,1",
    ]) {
      expect(() => parseScores(t), JSON.stringify(t)).toThrow(/^H1/);
    }
  });
});
