import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  bandOf,
  bytesSource,
  codeFiles,
  codeHash,
  derivedCounts,
  evaluate,
  extract,
  g4Version,
  main,
  matchableShare,
  parseDf,
  parseNorms,
  ParseError,
  readLines,
  runtimeSpecifiers,
  shareWithin,
  singlesWithin,
  v1Remainders,
  type Gate,
  type NormsRowOut,
  type Person,
  type Source,
  type Sources,
} from "./extract.ts";
import { bandCells, defaultV1, defaultV2, fixture, persons, pinsOf, sourcesOf, targetsOf, type Cells } from "./fixture.ts";
import { DATASET } from "./rule.ts";

const gate = (gates: readonly Gate[], id: string) => gates.find((g) => g.id === id) as Gate;

async function lines(source: Source, max = 100): Promise<string[]> {
  const out: string[] = [];
  for await (const l of readLines(source, "test", max)) out.push(l);
  return out;
}

/** A source that yields the text in chunks of `size` bytes. */
function chunked(text: string, size: number): Source {
  const b = Buffer.from(text, "utf8");
  return async function* () {
    for (let i = 0; i < b.length; i += size) yield b.subarray(i, i + size);
  };
}

describe("reading", () => {
  it("splits lines across chunk boundaries, multi-byte characters included", async () => {
    const text = "a,b\nüü,c\nlast\n";
    for (const size of [1, 2, 3, 5, 100]) expect(await lines(chunked(text, size))).toEqual(["a,b", "üü,c", "last"]);
  });

  it("refuses a carriage return, a missing final line break, bytes that are not UTF-8 and too many lines", async () => {
    await expect(lines(bytesSource("a\r\nb\n"))).rejects.toThrow(/carriage return/);
    await expect(lines(bytesSource("a\nb"))).rejects.toThrow(/line break/);
    await expect(lines(bytesSource(new Uint8Array([0x61, 0xff, 0x0a])))).rejects.toThrow(/UTF-8/);
    await expect(lines(bytesSource("a\nb\nc\n"), 2)).rejects.toThrow(/more than 2/);
  });
});

describe("parsing a *_df.csv", () => {
  const header = "user_id,age,gender,education_level,country,test_run_id,battery_id,specific_subtest_id,raw_score,time_of_day,grand_index";
  const row = "29,69.0,m,4.0,US,100605,50,45,28.0,22,87.4136960054302";
  const parse = (body: string) => parseDf(bytesSource(`${header}\n${body}\n`), "v2", "df");

  it("reads `28.0` and `69.0` as whole numbers and keeps only the version's subtest", async () => {
    const r = await parse(`${row}\n29,69.0,m,4.0,US,100605,50,29,14.0,22,87.4`);
    expect(r.persons).toEqual([{ user: 29, age: 69, gender: "m", education: 4, country: "US", score: 28 }]);
    expect(r.rows).toBe(2);
    expect(r.perSubtest["29"]).toBe(1);
  });

  it("reads missing gender, education and grand index", async () => {
    const r = await parse("30,40.0,,,CA,1,50,45,40.0,0,");
    expect(r.persons[0]).toMatchObject({ gender: "", education: null });
  });

  it("refuses another header, a wrong field count and every value outside the schema", async () => {
    await expect(parseDf(bytesSource(`${header},x\n${row}\n`), "v2", "df")).rejects.toThrow(/header/);
    const bad = [
      `${row},1`,
      row.replace(",m,", ",x,"),
      row.replace(",4.0,", ",9.0,"),
      row.replace(",US,", ",GB,"),
      row.replace(",50,45,", ",39,45,"),
      row.replace(",50,45,", ",50,38,"),
      row.replace(",28.0,", ",-1.0,"),
      row.replace(",28.0,", ",abc,"),
      row.replace(",22,", ",24,"),
      row.replace("29,69.0", "x,69.0"),
    ];
    for (const b of bad) await expect(parse(b), b).rejects.toThrow(/df line 2/);
  });

  it("refuses an empty file, and reads a file with the header only as no rows (G2 then fails on the count)", async () => {
    await expect(parseDf(bytesSource(""), "v2", "df")).rejects.toThrow(ParseError);
    await expect(parseDf(bytesSource(""), "v2", "df")).rejects.toThrow(/df: the file is empty/);
    expect(await parseDf(bytesSource(`${header}\n`), "v2", "df")).toEqual({ persons: [], rows: 0, perSubtest: expect.any(Object) });
  });
});

describe("parsing a norms file", () => {
  const header = "subtest_name,specific_subtest_id,age,education_level,gender,N,mean,SD,10th_perc,25th_perc,50th_perc,75th_perc,90th_perc";
  const row = "Digit symbol coding,45,18-29,HS/Some HS,Male,120,40.5,8.1,30,35,40,45,50";
  const parse = (body: string) => parseNorms(bytesSource(`${header}\n${body}\n`), "norms");

  it("reads a row of the authors' layout, the Grand Index row included", async () => {
    expect(await parse(`${row}\nGrand Index,NA,70-99,Professional deg./Ph.D./Master's,Female,500,100.5,14.9,81,90,100,110,120`)).toEqual([
      { subtest: "45", age: "18-29", education: "HS/Some HS", gender: "Male", n: 120, mean: 40.5, sd: 8.1, percentiles: [30, 35, 40, 45, 50] },
      { subtest: "NA", age: "70-99", education: "Professional deg./Ph.D./Master's", gender: "Female", n: 500, mean: 100.5, sd: 14.9, percentiles: [81, 90, 100, 110, 120] },
    ]);
  });

  it("refuses another header and an empty file", async () => {
    await expect(parseNorms(bytesSource(`${header},x\n${row}\n`), "norms")).rejects.toThrow(/norms: header/);
    await expect(parseNorms(bytesSource(`${header.replace(",N,", ",n,")}\n${row}\n`), "norms")).rejects.toThrow(/norms: header/);
    await expect(parseNorms(bytesSource(""), "norms")).rejects.toThrow(/norms: the file is empty/);
  });

  it("refuses a wrong field count and every value outside the schema, naming the line", async () => {
    const bad: [string, string][] = [
      ["too many fields", `${row},1`],
      ["too few fields", row.replace(",50", "")],
      ["unknown age", row.replace(",18-29,", ",18-30,")],
      ["the data's top age instead of the files' label", row.replace(",18-29,", ",70-90,")],
      ["unknown education", row.replace(",HS/Some HS,", ",Other,")],
      ["unknown gender", row.replace(",Male,", ",male,")],
      ["missing gender", row.replace(",Male,", ",,")],
      ["N not whole", row.replace(",120,", ",120.5,")],
      ["N negative", row.replace(",120,", ",-120,")],
      ["mean not a number", row.replace(",40.5,", ",abc,")],
      ["SD empty", row.replace(",8.1,", ",,")],
      ["percentile not a number", row.replace(",50", ",NaN")],
      ["subtest id not a number", row.replace(",45,", ",4x,")],
      ["subtest name with a digit", row.replace("Digit symbol coding", "Digit symbol 2")],
    ];
    for (const [what, b] of bad) {
      const run = parse(b);
      await expect(run, what).rejects.toThrow(ParseError);
      await expect(parse(b), what).rejects.toThrow(/^norms line 2: /);
    }
    // A bad row after a good one names its own line.
    await expect(parse(`${row}\n${row.replace(",Male,", ",x,")}`)).rejects.toThrow(/^norms line 3: /);
  });
});

describe("age bands", () => {
  it("puts 29/30, 69/70 and 90 at the band edges and leaves 17 and 91 outside", () => {
    expect([18, 29, 30, 39, 40, 49, 50, 59, 60, 69, 70, 90].map(bandOf)).toEqual([1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6]);
    expect(bandOf(17)).toBeNull();
    expect(bandOf(91)).toBeNull();
  });
});

describe("the matchable share", () => {
  it("counts committed rows whose pair one person of the population holds", () => {
    // a: once; b: twice; c: one committed row plus one person outside the committed rows.
    const m = matchableShare(["a", "b", "b", "c"], ["a", "b", "b", "c", "c", "d"]);
    expect(m).toEqual({ unique: 1, rows: 4, persons: 6, share: 0.25 });
  });

  it("divides by the committed rows, not by the population", () => {
    expect(matchableShare(["a"], ["a", "x", "y", "z"]).share).toBe(1);
    expect(matchableShare([], ["a"]).share).toBe(0);
  });

  it("G7: a share equal to the cap passes, one row above fails, an unset cap fails", () => {
    expect(shareWithin({ unique: 1, rows: 4 }, 0.25)).toBe(true);
    expect(shareWithin({ unique: 2, rows: 4 }, 0.25)).toBe(false);
    expect(shareWithin({ unique: 0, rows: 4 }, 0)).toBe(true);
    expect(shareWithin({ unique: 0, rows: 4 }, null)).toBe(false);
  });
});

describe("the derived counts", () => {
  it("subtracts the rows of the bands that are open at each score", () => {
    // Pooled ends 0 and 6. Band 1 is open on 1..5; band 2 is coded at and below 3.
    const pooled = new Map([[1, 5], [2, 6], [3, 13], [4, 20], [5, 10]]);
    const rows = new Map([["1,1", 5], ["2,1", 5], ["3,1", 10], ["4,1", 10], ["5,1", 10], ["3,2", 20], ["4,2", 10]]);
    const d = derivedCounts(
      { floor: 0, ceiling: 6, at: (x) => pooled.get(x) ?? 0 },
      [{ band: 1, floor: 0, ceiling: 6 }, { band: 2, floor: 3, ceiling: 6 }],
      (b, x) => rows.get(`${x},${b}`) ?? 0,
      10,
    );
    expect(d.counts).toEqual([[1, 0], [2, 1], [3, 3], [4, 0], [5, 0]]);
    expect(d.smallestNonZero).toBe(1);
    expect(d.singles).toBe(1);
    expect(d.smallScores).toBe(2);
    expect(d.smallPeople).toBe(4);
  });

  it("v1: subtracts the band quantile cells placed at a score from the pooled v1 counts", () => {
    // Pooled v1: 1 ×10, 2 ×20, 3 ×31, 4 ×20, 5 ×10. Band 1 places 3 (below 20, at 20) and 4; band 2 places 3 (below 10, at 10) only.
    const pooled: [number, number][] = [[1, 10], [2, 20], [3, 31], [4, 20], [5, 10]];
    const d = v1Remainders(
      pooled,
      [
        { id: 1, n: 60, low: { x: 3, below: 20, at: 20 }, high: { x: 4, below: 40, at: 12 } },
        { id: 2, n: 31, low: { x: 3, below: 10, at: 10 }, high: { x: 5, below: 30, at: 1 } },
      ],
      10,
    );
    // At 3: 31 − 20 − 10 = 1 and 30 − 20 − 10 = 0. At 4: 20 − 12 = 8 and 61 − 40 = 21. Score 5 is the last pooled cell and skipped.
    expect(d.counts).toEqual([[3, 1], [3, 0], [4, 8], [4, 21]]);
    expect(d.singles).toBe(1);
    expect(d.smallestNonZero).toBe(1);
    expect(d.smallPeople).toBe(9);
  });

  it("G9: the limit is inclusive; one person above it fails; an unset limit fails", () => {
    expect(singlesWithin(2, 2)).toBe(true);
    expect(singlesWithin(3, 2)).toBe(false);
    expect(singlesWithin(0, null)).toBe(false);
  });
});

describe("G4", () => {
  // One bin (18-29, college group, Female) by hand: scores 1, 2, 2, 4 → mean 2.25, SD (N) 1.0897 → 1.09, SD (N − 1) 1.2583 → 1.26.
  const p = (score: number, education: number | null, gender: Person["gender"] = "f"): Person => ({ user: score * 100 + (education ?? 0), age: 20, gender, education, country: "US", score });
  const inBin = [p(1, 3), p(2, 4), p(2, 8), p(4, 3)];
  const outside = [p(50, 99), p(50, null), p(50, 3, ""), p(50, 1)];
  const row = (n: number, mean: number, sd: number): NormsRowOut => ({
    subtest: "45",
    age: "18-29",
    education: "College/Some college/Associate's",
    gender: "Female",
    n,
    mean,
    sd,
    percentiles: [1.3, 1.75, 2, 2.5, 3.4],
  });

  it("matches N, the mean and the SD with denominator N, and counts other conventions for the report", () => {
    const r = g4Version(inBin, [row(4, 2.25, 1.09)], 45);
    expect(r.matched).toBe(1);
    expect(r.matchedWithSampleSd).toBe(0);
    expect(r.percentilesMatched).toBe(5);
    // Codes 99 and missing, a missing gender and another education group are in no bin of this row; code 1 makes a bin the authors' file lacks.
    const all = g4Version([...inBin, ...outside], [row(4, 2.25, 1.09)], 45);
    expect(all.matched).toBe(1);
    expect(all.mismatches).toEqual([{ bin: "18-29|HS/Some HS|Female", ours: { n: 1 }, authors: null }]);
  });

  it("fails on the SD with denominator N − 1, on another N, and on a wrong grouping", () => {
    expect(g4Version(inBin, [row(4, 2.25, 1.26)], 45).matched).toBe(0);
    expect(g4Version(inBin, [row(5, 2.25, 1.09)], 45).matched).toBe(0);
    // Code 8 in the HS group instead would leave 3 people in this bin.
    expect(g4Version(inBin.filter((x) => x.education !== 8), [row(4, 2.25, 1.09)], 45).matched).toBe(0);
  });

  it("passes only with all 36 bins", () => {
    expect(g4Version(inBin, [row(4, 2.25, 1.09)], 45).passed).toBe(false);
  });
});

describe("evaluate", () => {
  const f = fixture();
  const norms = async (text: string) => {
    const { parseNorms } = await import("./extract.ts");
    return parseNorms(bytesSource(text), "norms");
  };

  it("passes every gate on the default fixture and singles out the one planted person", async () => {
    const ev = evaluate(f.v2, f.v1, { v2: await norms(f.texts.norms50), v1: await norms(f.texts.norms39) }, targetsOf(f));
    expect(ev.gates.map((g) => [g.id, g.passed])).toEqual(["G2", "G3", "G4", "G5", "G6", "G7", "G8", "G9"].map((id) => [id, true]));
    expect(ev.derived?.singles).toBe(1);
    expect(gate(ev.gates, "G9").value).toMatchObject({ smallestNonZero: 1, singles: 1 });
    expect(gate(ev.gates, "G7").value).toMatchObject({ unique: 0, share: 0 });
    // One person above the limit fails G9.
    const strict = evaluate(f.v2, f.v1, { v2: await norms(f.texts.norms50), v1: await norms(f.texts.norms39) }, targetsOf(f, { maxResidualSingles: 0 }));
    expect(gate(strict.gates, "G9").passed).toBe(false);
  });

  it("fails G2 on a duplicate user and G3 on an age of 17 or a score of 0, leaving the rest unevaluated", async () => {
    const n = { v2: await norms(f.texts.norms50), v1: await norms(f.texts.norms39) };
    const dup = [...f.v2.slice(1), { ...(f.v2[1] as Person) }];
    expect(gate(evaluate(dup, f.v1, n, targetsOf(f)).gates, "G2").passed).toBe(false);
    for (const change of [{ age: 17 }, { score: 0 }, { score: 12.5 }]) {
      const ev = evaluate([{ ...(f.v2[0] as Person), ...change }, ...f.v2.slice(1)], f.v1, n, targetsOf(f));
      expect(gate(ev.gates, "G3").passed).toBe(false);
      expect(gate(ev.gates, "G8").value).toEqual({ notEvaluated: "G3 failed" });
      expect(ev.outputs).toBeNull();
    }
  });

  it("fails G5 on an aggregate cell under 10 and reports it", async () => {
    const tweaked = (await norms(f.texts.norms50)).map((r, i) => (i === 3 ? { ...r, n: 5 } : r));
    const ev = evaluate(f.v2, f.v1, { v2: tweaked, v1: await norms(f.texts.norms39) }, targetsOf(f));
    expect(gate(ev.gates, "G5")).toMatchObject({ passed: false, value: { smallestCell: 5 } });
  });

  it("fails G8 for a group with no floor, and for an end bound inside 2.5", async () => {
    const n = { v2: [], v1: [] };
    // Band 1 with a big lowest cell: no score has a mid-rank share at or below Φ(−3).
    const noFloor: Cells[] = defaultV2().map((c, i) => (i === 0 ? [[5, 400], ...bandCells(12).slice(2)] : c));
    const a = evaluate(persons(noFloor, 1), f.v1, n, targetsOf(f));
    expect(gate(a.gates, "G8").value.band1).toMatchObject({ floor: null, passed: false });
    expect(gate(a.gates, "G5").value).toEqual({ notEvaluated: "a group has no end" });
    // Band 1 whose widened floor holds 2% of the band: the end bound is about −2.05.
    const shallow: Cells[] = defaultV2().map((c, i) => (i === 0 ? [[4, 1], [5, 9], [6, 70], [7, 5], ...bandCells(12).slice(2)] : c));
    const b = evaluate(persons(shallow, 1), f.v1, n, targetsOf(f));
    const band1 = gate(b.gates, "G8").value.band1 as { zLow: number; passed: boolean };
    expect(band1.passed).toBe(false);
    expect(band1.zLow).toBeGreaterThan(-2.5);
  });

  it("pools v1 tails and fails G6 when a tail holds more than Φ(−3) of the group", async () => {
    const n = { v2: [], v1: [] };
    const small: Cells[] = defaultV1().map((c, i) => (i === 0 ? [[1, 1], [2, 3], ...c] : c));
    const g6 = gate(evaluate(f.v2, persons(small, 1), n, targetsOf(f, {})).gates, "G6");
    expect(g6.value).toMatchObject({ low: 30, lowCount: 154, high: null });
    expect(g6.passed).toBe(false);
  });

  it("pools a v1 high tail the mirror way and fails G6 on it", async () => {
    const n = { v2: [], v1: [] };
    // Small cells above the median (60 ×3, 61 ×1): the ceiling comes down to 49, where 4 + 6 × 25 people are at or above it.
    const small: Cells[] = defaultV1().map((c, i) => (i === 0 ? [...c, [60, 3], [61, 1]] : c));
    const g6 = gate(evaluate(f.v2, persons(small, 1), n, targetsOf(f, {})).gates, "G6");
    expect(g6.value).toMatchObject({ low: null, lowCount: 0, high: 49, highCount: 154, emptyBands: [] });
    expect(g6.passed).toBe(false);
  });

  it("fails G6 when a v1 age band has nobody, and still evaluates the other gates", async () => {
    const n = { v2: await norms(f.texts.norms50), v1: [] };
    const v1Cells: Cells[] = defaultV1().map((c, i) => (i === 5 ? [] : c));
    const v1 = persons(v1Cells, 1);
    const ev = evaluate(f.v2, v1, n, { ...targetsOf(f), v1Rows: v1.length });
    const g6 = gate(ev.gates, "G6");
    expect(g6.passed).toBe(false);
    expect(g6.value).toMatchObject({ emptyBands: [6], low: null, high: null });
    expect(gate(ev.gates, "G2").passed).toBe(true);
    expect(gate(ev.gates, "G8").passed).toBe(true);
    expect(ev.passed).toBe(false);
  });

  it("fails G8 when a v2 age band has nobody, without crashing, and leaves G5, G7 and G9 unevaluated", async () => {
    const n = { v2: [], v1: [] };
    const v2Cells: Cells[] = defaultV2().map((c, i) => (i === 5 ? [] : c));
    const v2 = persons(v2Cells, 1);
    const ev = evaluate(v2, f.v1, n, { ...targetsOf(f), v2Rows: v2.length });
    const g8 = gate(ev.gates, "G8");
    expect(g8.passed).toBe(false);
    expect(g8.value.band6).toEqual({ empty: true, passed: false });
    expect((g8.value.band5 as { passed: boolean }).passed).toBe(true);
    for (const id of ["G5", "G7", "G9"]) expect(gate(ev.gates, id).value).toEqual({ notEvaluated: "a group has no end" });
    expect(ev.outputs).toBeNull();
  });

  it("fails G2 on a duplicate v1 user and on a v1 count other than the target", async () => {
    const n = { v2: await norms(f.texts.norms50), v1: await norms(f.texts.norms39) };
    const dup = [...f.v1.slice(1), { ...(f.v1[1] as Person) }];
    const g2 = gate(evaluate(f.v2, dup, n, targetsOf(f)).gates, "G2");
    expect(g2.passed).toBe(false);
    expect(g2.value.v1).toEqual({ rows: f.v1.length, users: f.v1.length - 1, expected: f.v1.length });
    expect(gate(evaluate(f.v2, f.v1.slice(1), n, targetsOf(f)).gates, "G2").passed).toBe(false);
  });
});

describe("the extraction", () => {
  const f = fixture();
  const pins = pinsOf(f.texts);
  const targets = targetsOf(f);

  it("writes the two columns, sorted by band then score, and keeps no person attribute", async () => {
    const r = await extract(sourcesOf(f.texts), pins, targets);
    expect(r.passed).toBe(true);
    const csv = r.files[DATASET.SCORES] as string;
    const rows = csv.trim().split("\n");
    expect(rows[0]).toBe("score,ageBand");
    expect(rows.length - 1).toBe(f.v2.length);
    const parsed = rows.slice(1).map((l) => l.split(",").map(Number) as [number, number]);
    expect(parsed.every((x) => x.length === 2)).toBe(true);
    for (let i = 1; i < parsed.length; i++) {
      const [s0, b0] = parsed[i - 1] as [number, number];
      const [s1, b1] = parsed[i] as [number, number];
      expect(b1 > b0 || (b1 === b0 && s1 >= s0)).toBe(true);
    }
    // Band 6's person below the floor is written as the floor (22), and its ceiling cell holds the 10 above.
    expect(parsed.filter(([s, b]) => b === 6 && s === 22).length).toBe(10);
    const everything = Object.values(r.files).map((c) => (typeof c === "string" ? c : Buffer.from(c).toString("utf8"))).join("\n");
    for (const id of ["9000001", "9023160", "500000", "101.25", "8000001"]) expect(everything).not.toContain(id);
  });

  it("places for each v1 age band only its size and its two quantile cells, and counts their remainders in G9", async () => {
    // Band 1 of v1 shifted down by 5 points: its quantile cells differ from the other bands', so remainders exist.
    const v1Cells: Cells[] = defaultV1().map((c, i) => (i === 0 ? c.map(([x, n]) => [x - 5, n] as const) : c));
    const g = fixture(defaultV2(), v1Cells);
    const r = await extract(sourcesOf(g.texts), pinsOf(g.texts), targetsOf(g, { maxResidualSingles: 1 }));
    const counts = JSON.parse(r.files[DATASET.SCORE_COUNTS] as string) as { v1: { n: number; bands: Record<string, unknown>[] } };
    expect(counts.v1.bands).toHaveLength(6);
    // 500 people per band on 20 points of 25: p·N = 79.35 → the 4th cell; 420.65 → the 17th.
    expect(counts.v1.bands[0]).toEqual({ id: 1, n: 500, low: { x: 28, below: 75, at: 25 }, high: { x: 41, below: 400, at: 25 } });
    expect(counts.v1.bands[1]).toEqual({ id: 2, n: 500, low: { x: 33, below: 75, at: 25 }, high: { x: 46, below: 400, at: 25 } });
    for (const b of counts.v1.bands) expect(Object.keys(b)).toEqual(["id", "n", "low", "high"]);
    const g9 = gate(r.gates, "G9").value as { v1: { singles: number; smallestNonZero: number } };
    expect(g9.v1.singles).toBe(0);
    expect(g9.v1.smallestNonZero).toBeGreaterThanOrEqual(25);
  });

  it("does not depend on the order of the input rows", async () => {
    const a = await extract(sourcesOf(f.texts), pins, targets);
    const [header, ...body] = f.texts.df50.trim().split("\n");
    const df50 = `${[header, ...body.reverse()].join("\n")}\n`;
    const texts = { ...f.texts, df50 };
    const b = await extract(sourcesOf(texts), pinsOf(texts), targets);
    for (const name of [DATASET.SCORES, DATASET.SCORE_COUNTS, DATASET.SAMPLE_TOTALS, DATASET.LINKAGE_GATE]) {
      expect(b.files[name], name).toEqual(a.files[name]);
    }
  });

  it("stops on any pin mismatch before parsing", async () => {
    for (const change of [{ BYTES: 1 }, { MD5: "0".repeat(32) }, { SHA256: "0".repeat(64) }]) {
      await expect(extract(sourcesOf(f.texts), { ...pins, norms39: { ...pins.norms39, ...change } }, targets)).rejects.toThrow(/battery39_norms/);
    }
  });

  it("writes only the gate record when a gate fails", async () => {
    const r = await extract(sourcesOf(f.texts), pins, { ...targets, maxResidualSingles: 0 });
    expect(r.passed).toBe(false);
    expect(Object.keys(r.files)).toEqual([DATASET.GATE_RECORD]);
  });

  it("lists the outputs with their hashes in the gate record", async () => {
    const r = await extract(sourcesOf(f.texts), pins, targets);
    const record = JSON.parse(r.files[DATASET.GATE_RECORD] as string) as { outputs: Record<string, string>; gates: Gate[] };
    expect(Object.keys(record.outputs).sort()).toEqual(
      [DATASET.SCORES, DATASET.SCORE_COUNTS, DATASET.SAMPLE_TOTALS, DATASET.LINKAGE_GATE, ...DATASET.NORMS].sort(),
    );
    expect(record.gates.map((g) => g.id)).toEqual(["G1", "G2", "G3", "G4", "G5", "G6", "G7", "G8", "G9"]);
  });
});

describe("the extract code (codeHash)", () => {
  it("covers the files the extraction loads, and not the glyph module that rule.ts imports for a type only", () => {
    expect(codeFiles()).toEqual([
      "src/core/symbol-coding/acceptance.ts",
      "src/core/symbol-coding/normal.ts",
      "tools/symbol-coding/ends.ts",
      "tools/symbol-coding/extract.ts",
      "tools/symbol-coding/rule.ts",
    ]);
  });

  it("skips import type and export type, and follows imports and re-exports that load code", () => {
    const source = [
      'import { a, type B } from "./a.ts";',
      'import type { C } from "./c.ts";',
      "import type {",
      "  D,",
      '} from "./d.ts";',
      "export {",
      "  e,",
      '} from "./e.ts";',
      'export type { F } from "./f.ts";',
      'import * as v from "valibot";',
      '  // a comment that mentions from "./g.ts"',
    ].join("\n");
    expect(runtimeSpecifiers(source)).toEqual(["./a.ts", "./e.ts"]);
  });

  it("does not change when a file reached only by a type import changes", () => {
    const dir = mkdtempSync(join(tmpdir(), "scode-code-"));
    try {
      const root = pathToFileURL(`${dir}/`);
      writeFileSync(join(dir, "entry.ts"), 'import { x } from "./used.ts";\nimport type { T } from "./typed.ts";\n');
      writeFileSync(join(dir, "used.ts"), "export const x = 1;\n");
      writeFileSync(join(dir, "typed.ts"), "export type T = number;\n");
      const entry = new URL("entry.ts", root);
      expect(codeFiles(entry, root)).toEqual(["entry.ts", "used.ts"]);
      const before = codeHash(entry, root);
      writeFileSync(join(dir, "typed.ts"), "// changed\nexport type T = string;\n");
      expect(codeHash(entry, root)).toBe(before);
      writeFileSync(join(dir, "used.ts"), "export const x = 2;\n");
      expect(codeHash(entry, root)).not.toBe(before);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("the command line", () => {
  const f = fixture();
  const pins = pinsOf(f.texts);
  const sources = (): Sources => sourcesOf(f.texts);
  let dir: string;
  let out: URL;
  const log: string[] = [];
  const env = (limits: Parameters<typeof targetsOf>[1] = {}) => ({
    pins,
    targets: targetsOf(f, limits),
    outputDir: out,
    sources,
    log: (l: string) => log.push(l),
  });

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "scode-extract-"));
    out = pathToFileURL(`${dir}/`);
    log.length = 0;
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
    vi.restoreAllMocks();
  });

  it("--measure prints the gates and writes nothing, even with the limits unset", async () => {
    const code = await main(["folder", "--measure"], env({ maxMatchableShare: null, maxResidualSingles: null }));
    expect(code).toBe(0);
    expect(readdirSync(dir)).toEqual([]);
    expect(log.some((l) => l.startsWith("G7 FAILED"))).toBe(true);
    expect(log.at(-1)).toMatch(/nothing was written/);
  });

  it("refuses to write or check while an owner limit is unset", async () => {
    for (const args of [["folder"], ["folder", "--check"]]) {
      expect(await main(args, env({ maxMatchableShare: null }))).toBe(1);
      expect(await main(args, env({ maxResidualSingles: null }))).toBe(1);
    }
    expect(readdirSync(dir)).toEqual([]);
  });

  it("writes the files, --check matches them, and finds a changed file", async () => {
    expect(await main(["folder"], env())).toBe(0);
    expect(readdirSync(dir).sort()).toEqual(
      [DATASET.SCORES, DATASET.SCORE_COUNTS, DATASET.SAMPLE_TOTALS, DATASET.GATE_RECORD, DATASET.LINKAGE_GATE, ...DATASET.NORMS].sort(),
    );
    expect(readFileSync(join(dir, DATASET.NORMS[0] as string), "utf8")).toBe(f.texts.norms50);
    expect(await main(["folder", "--check"], env())).toBe(0);
    writeFileSync(join(dir, DATASET.SCORES), "score,ageBand\n");
    expect(await main(["folder", "--check"], env())).toBe(1);
  });

  it("with a failing gate writes only the gate record and returns 1", async () => {
    expect(await main(["folder"], env({ maxResidualSingles: 0 }))).toBe(1);
    expect(readdirSync(dir)).toEqual([DATASET.GATE_RECORD]);
    const record = JSON.parse(readFileSync(join(dir, DATASET.GATE_RECORD), "utf8")) as { passed: boolean; outputs: object; gates: Gate[] };
    expect(record.passed).toBe(false);
    expect(record.outputs).toEqual({});
    expect(gate(record.gates, "G9").passed).toBe(false);
  });

  it("--measure with a failing gate and the limits set returns 0 and writes nothing", async () => {
    expect(await main(["folder", "--measure"], env({ maxResidualSingles: 0 }))).toBe(0);
    expect(readdirSync(dir)).toEqual([]);
    expect(log.some((l) => l.startsWith("G9 FAILED"))).toBe(true);
  });

  it("--check reports every file that is not committed and returns 1", async () => {
    const errors: string[] = [];
    vi.spyOn(console, "error").mockImplementation((line: string) => void errors.push(line));
    expect(await main(["folder", "--check"], env())).toBe(1);
    expect(errors).toContain(`${DATASET.SCORES} is not committed`);
    expect(errors).toContain(`${DATASET.GATE_RECORD} is not committed`);
    expect(readdirSync(dir)).toEqual([]);
  });

  it("--check returns 1 when a gate fails even if the committed gate record matches", async () => {
    expect(await main(["folder"], env({ maxResidualSingles: 0 }))).toBe(1);
    expect(await main(["folder", "--check"], env({ maxResidualSingles: 0 }))).toBe(1);
    expect(log).toContain("every file matches the extraction");
  });

  it("removes the temporary files when a write fails, and leaves no output", async () => {
    // A folder where the last temporary file would go makes that write fail after the others are written.
    mkdirSync(join(dir, `${DATASET.GATE_RECORD}.tmp`));
    await expect(main(["folder"], env())).rejects.toThrow();
    expect(readdirSync(dir)).toEqual([`${DATASET.GATE_RECORD}.tmp`]);
  });

  it("restores the files already replaced when a rename fails partway, so the set stays whole", async () => {
    // Old contents that differ from the extraction, so a replaced file would show; a directory at a later file's place makes its rename fail.
    const names = [DATASET.SCORES, DATASET.SCORE_COUNTS, DATASET.GATE_RECORD];
    for (const name of names) writeFileSync(join(dir, name), `old ${name}
`);
    mkdirSync(join(dir, DATASET.SAMPLE_TOTALS));
    const errors: string[] = [];
    vi.spyOn(console, "error").mockImplementation((line: string) => void errors.push(line));
    await expect(main(["folder"], env())).rejects.toThrow();
    expect(errors.some((e) => /restored/.test(e))).toBe(true);
    for (const name of names) expect(readFileSync(join(dir, name), "utf8"), name).toBe(`old ${name}
`);
    expect(readdirSync(dir).filter((n) => n.endsWith(".tmp"))).toEqual([]);
    expect(readdirSync(dir).includes(DATASET.LINKAGE_GATE)).toBe(false);
  });

  it("rejects unknown flags, both modes at once and a missing folder", async () => {
    for (const args of [[], ["folder", "--x"], ["folder", "--measure", "--check"], ["a", "b", "--measure"]]) {
      expect(await main(args, env())).toBe(2);
    }
  });
});
