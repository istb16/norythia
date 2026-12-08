import { createHash } from "node:crypto";
import { createReadStream, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as v from "valibot";
import { normalCdf } from "../../src/core/symbol-coding/normal.ts";
import { codeScore, g8Group, groupEnds, Histogram, quantileCells, widen, type G8Group, type QuantileCell } from "./ends.ts";
import {
  AGE_BANDS,
  DATASET,
  ENDS,
  G4,
  MAX_MATCHABLE_SHARE,
  MAX_RESIDUAL_SINGLES,
  MIN_CELL,
  RANGES,
  SOURCE,
  VERSIONS,
} from "./rule.ts";

/**
 * The one-off extraction of ds-011 from the Zenodo record of Jaffe et al.
 * (2022), whose two `*_df.csv` files are kept locally only.
 *
 *   node tools/symbol-coding/extract.ts <folder with the four files> [--measure | --check]
 *
 * It checks each file's bytes, MD5 and SHA-256 against `SOURCE` (rule.ts) and
 * the exact headers, streams the CSVs line by line and parses every row with
 * a strict schema (a failure stops the tool and nothing is written), and
 * computes counts, the coded ends of each group, the gates G1–G9, the
 * matchable share and the derived counts. It fits nothing.
 *
 * - `--measure` prints every number and writes nothing; it runs while the
 *   owner's limits in rule.ts are still unset.
 * - With no flag it writes the ds-011 files (only the gate record when a gate
 *   fails); with `--check` it rebuilds them and compares them byte for byte
 *   with the committed ones. Both refuse to run while an owner limit is null.
 */

export type FileKey = "df50" | "df39" | "norms50" | "norms39";
const FILE_KEYS: readonly FileKey[] = ["df50", "df39", "norms50", "norms39"];

/** A file's bytes as a stream of chunks; called once per pass. */
export type Source = () => AsyncIterable<Uint8Array>;
export type Sources = Readonly<Record<FileKey, Source>>;

/** The pins of `SOURCE.FILES`, widened so that a test can pass other values. */
export type Pins = Readonly<
  Record<FileKey, { readonly NAME: string; readonly BYTES: number; readonly MD5: string; readonly SHA256: string }>
>;

/** The values the gates compare with, from rule.ts unless a test passes others. */
export type Targets = {
  readonly v2Rows: number;
  readonly v1Rows: number;
  readonly minCell: number;
  readonly maxMatchableShare: number | null;
  readonly maxResidualSingles: number | null;
};

export const TARGETS: Targets = Object.freeze({
  v2Rows: VERSIONS.v2.ROWS,
  v1Rows: VERSIONS.v1.ROWS,
  minCell: MIN_CELL,
  maxMatchableShare: MAX_MATCHABLE_SHARE,
  maxResidualSingles: MAX_RESIDUAL_SINGLES,
});

export const DF_HEADER =
  "user_id,age,gender,education_level,country,test_run_id,battery_id,specific_subtest_id,raw_score,time_of_day,grand_index";
export const NORMS_HEADER =
  "subtest_name,specific_subtest_id,age,education_level,gender,N,mean,SD,10th_perc,25th_perc,50th_perc,75th_perc,90th_perc";

/** Parsing limits: the longest field, and the most lines a file may have. */
export const MAX_FIELD_LENGTH = 64;
export const MAX_DF_LINES = 5_000_000;
export const MAX_NORMS_LINES = 1_000;

export class ParseError extends Error {
  constructor(where: string, detail: string) {
    super(`${where}: ${detail}`);
    this.name = "ParseError";
  }
}

function issues(result: { issues?: readonly { message: string; path?: readonly { key: unknown }[] }[] }): string {
  return (result.issues ?? []).map((i) => `${(i.path ?? []).map((p) => String(p.key)).join(".")} ${i.message}`).join("; ");
}

// ---------------------------------------------------------------------------
// Reading

/** A source over bytes held in memory (tests). */
export function bytesSource(bytes: Uint8Array | string): Source {
  const data = typeof bytes === "string" ? Buffer.from(bytes, "utf8") : bytes;
  return async function* () {
    yield data;
  };
}

/** A source over a local file, read in chunks. */
export function fileSource(path: string): Source {
  return () => createReadStream(path, { highWaterMark: 1 << 20 });
}

export type FilePin = { readonly name: string; readonly bytes: number; readonly md5: string; readonly sha256: string };

async function hashSource(source: Source): Promise<{ bytes: number; md5: string; sha256: string }> {
  const md5 = createHash("md5");
  const sha = createHash("sha256");
  let bytes = 0;
  for await (const chunk of source()) {
    bytes += chunk.length;
    md5.update(chunk);
    sha.update(chunk);
  }
  return { bytes, md5: md5.digest("hex"), sha256: sha.digest("hex") };
}

/** The lines of a source: UTF-8, LF only (a carriage return is refused), the last line ended by a line break. */
export async function* readLines(source: Source, where: string, max: number): AsyncGenerator<string> {
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let rest = "";
  let n = 0;
  const emit = function* (text: string, final: boolean) {
    const parts = (rest + text).split("\n");
    rest = parts.pop() as string;
    if (final && rest !== "") throw new ParseError(where, "the file does not end with a line break");
    for (const line of parts) {
      if (line.includes("\r")) throw new ParseError(where, `line ${n + 1} has a carriage return`);
      if (++n > max) throw new ParseError(where, `more than ${max} lines`);
      yield line;
    }
  };
  try {
    for await (const chunk of source()) yield* emit(decoder.decode(chunk, { stream: true }), false);
    yield* emit(decoder.decode(), true);
  } catch (e) {
    if (e instanceof TypeError) throw new ParseError(where, "the file is not UTF-8");
    throw e;
  }
}

// ---------------------------------------------------------------------------
// Row schemas

const text = v.pipe(v.string(), v.maxLength(MAX_FIELD_LENGTH));
const digits = v.pipe(text, v.regex(/^[0-9]{1,10}$/), v.transform(Number));
/** A non-negative decimal as the source writes it (`28.0`); G3 checks that the value is whole. */
const decimal = v.pipe(text, v.regex(/^[0-9]{1,6}(?:\.[0-9]{1,17})?$/), v.transform(Number));
const signedDecimal = v.pipe(text, v.regex(/^-?[0-9]{1,6}(?:\.[0-9]{1,17})?(?:e-?[0-9]{1,3})?$/));
const EDUCATION_CODES = ["1.0", "2.0", "3.0", "4.0", "5.0", "6.0", "7.0", "8.0", "99.0"] as const;

const dfRow = (battery: number, subtests: readonly number[]) =>
  v.strictObject({
    user_id: digits,
    age: decimal,
    gender: v.picklist(["m", "f", ""]),
    education_level: v.picklist([...EDUCATION_CODES, ""]),
    country: v.picklist(DATASET.COUNTRIES),
    test_run_id: digits,
    battery_id: v.literal(String(battery)),
    specific_subtest_id: v.picklist(subtests.map(String) as [string, ...string[]]),
    raw_score: decimal,
    time_of_day: v.pipe(text, v.regex(/^(?:[0-9]|1[0-9]|2[0-3])$/)),
    grand_index: v.union([v.literal(""), signedDecimal]),
  });

const NORMS_AGES = AGE_BANDS.map((b) => b.NORMS_LABEL) as [string, ...string[]];
const NORMS_EDUCATION = Object.keys(G4.EDUCATION_GROUPS) as [string, ...string[]];
const NORMS_GENDERS = Object.values(G4.GENDERS) as [string, ...string[]];
const NormsRow = v.strictObject({
  subtest_name: v.pipe(text, v.regex(/^[A-Za-z /]{1,40}$/)),
  specific_subtest_id: v.union([v.literal("NA"), digits]),
  age: v.picklist(NORMS_AGES),
  education_level: v.picklist(NORMS_EDUCATION),
  gender: v.picklist(NORMS_GENDERS),
  N: digits,
  mean: v.pipe(signedDecimal, v.transform(Number)),
  SD: v.pipe(signedDecimal, v.transform(Number)),
  "10th_perc": v.pipe(signedDecimal, v.transform(Number)),
  "25th_perc": v.pipe(signedDecimal, v.transform(Number)),
  "50th_perc": v.pipe(signedDecimal, v.transform(Number)),
  "75th_perc": v.pipe(signedDecimal, v.transform(Number)),
  "90th_perc": v.pipe(signedDecimal, v.transform(Number)),
});

// ---------------------------------------------------------------------------
// Parsing

/** One digit symbol row of a `*_df.csv`: the person's values that the gates and totals read. */
export type Person = {
  readonly user: number;
  readonly age: number;
  readonly gender: "m" | "f" | "";
  readonly education: number | null;
  readonly country: string;
  readonly score: number;
};

export type DfParsed = { readonly persons: Person[]; readonly rows: number; readonly perSubtest: Record<string, number> };

/** Streams one `*_df.csv`, validates every row, and keeps the rows of the version's digit symbol subtest. */
export async function parseDf(source: Source, version: "v2" | "v1", name: string): Promise<DfParsed> {
  const { BATTERY, SUBTEST, SUBTESTS } = VERSIONS[version];
  const schema = dfRow(BATTERY, SUBTESTS);
  const fields = DF_HEADER.split(",");
  const persons: Person[] = [];
  const perSubtest: Record<string, number> = Object.fromEntries(SUBTESTS.map((s) => [String(s), 0]));
  let line = 0;
  for await (const row of readLines(source, name, MAX_DF_LINES)) {
    line++;
    if (line === 1) {
      if (row !== DF_HEADER) throw new ParseError(name, `header ${JSON.stringify(row.slice(0, 200))} is not the pinned one`);
      continue;
    }
    const f = row.split(",");
    if (f.length !== fields.length) throw new ParseError(`${name} line ${line}`, `${f.length} fields, not ${fields.length}`);
    const r = v.safeParse(schema, Object.fromEntries(fields.map((k, i) => [k, f[i]])));
    if (!r.success) throw new ParseError(`${name} line ${line}`, issues(r));
    const o = r.output;
    perSubtest[o.specific_subtest_id] = (perSubtest[o.specific_subtest_id] ?? 0) + 1;
    if (o.specific_subtest_id !== String(SUBTEST)) continue;
    persons.push({
      user: o.user_id,
      age: o.age,
      gender: o.gender,
      education: o.education_level === "" ? null : Number(o.education_level),
      country: o.country,
      score: o.raw_score,
    });
  }
  if (line === 0) throw new ParseError(name, "the file is empty");
  return { persons, rows: line - 1, perSubtest };
}

export type NormsRowOut = {
  readonly subtest: string;
  readonly age: string;
  readonly education: string;
  readonly gender: string;
  readonly n: number;
  readonly mean: number;
  readonly sd: number;
  readonly percentiles: readonly number[];
};

/** Parses one norms file strictly: every row, every subtest. */
export async function parseNorms(source: Source, name: string): Promise<NormsRowOut[]> {
  const fields = NORMS_HEADER.split(",");
  const out: NormsRowOut[] = [];
  let line = 0;
  for await (const row of readLines(source, name, MAX_NORMS_LINES)) {
    line++;
    if (line === 1) {
      if (row !== NORMS_HEADER) throw new ParseError(name, `header ${JSON.stringify(row)} is not the pinned one`);
      continue;
    }
    const f = row.split(",");
    if (f.length !== fields.length) throw new ParseError(`${name} line ${line}`, `${f.length} fields, not ${fields.length}`);
    const r = v.safeParse(NormsRow, Object.fromEntries(fields.map((k, i) => [k, f[i]])));
    if (!r.success) throw new ParseError(`${name} line ${line}`, issues(r));
    const o = r.output;
    out.push({
      subtest: String(o.specific_subtest_id),
      age: o.age,
      education: o.education_level,
      gender: o.gender,
      n: o.N,
      mean: o.mean,
      sd: o.SD,
      percentiles: [o["10th_perc"], o["25th_perc"], o["50th_perc"], o["75th_perc"], o["90th_perc"]],
    });
  }
  if (line === 0) throw new ParseError(name, "the file is empty");
  return out;
}

// ---------------------------------------------------------------------------
// Statistics of the gates

/** Rounds half away from zero. */
export function roundHalfAway(x: number, decimals: number): number {
  const s = 10 ** decimals;
  return (Math.sign(x) * Math.round(Number((Math.abs(x) * s).toFixed(6)))) / s;
}

/** Mean and SD with denominator N (`G4.SD_DENOMINATOR`), and the SD with N − 1 for the report. */
export function moments(xs: readonly number[]): { n: number; mean: number; sd: number; sampleSd: number } {
  const n = xs.length;
  if (n === 0) return { n, mean: 0, sd: 0, sampleSd: 0 };
  const mean = xs.reduce((s, x) => s + x, 0) / n;
  const ss = xs.reduce((s, x) => s + (x - mean) ** 2, 0);
  return { n, mean, sd: Math.sqrt(ss / n), sampleSd: n < 2 ? 0 : Math.sqrt(ss / (n - 1)) };
}

/** A percentile between ranks (the linear rule), report only; compared at `G4.DECIMALS`. */
function percentile(sorted: readonly number[], p: number): number {
  const pos = p * (sorted.length - 1);
  const lo = Math.floor(pos);
  const a = sorted[lo] as number;
  const b = sorted[Math.min(lo + 1, sorted.length - 1)] as number;
  return a + (b - a) * (pos - lo);
}

export function bandOf(age: number): number | null {
  return AGE_BANDS.find((b) => age >= b.MIN && age <= b.MAX)?.ID ?? null;
}

function educationGroup(code: number | null): string | null {
  if (code === null) return null;
  for (const [group, codes] of Object.entries(G4.EDUCATION_GROUPS)) if ((codes as readonly number[]).includes(code)) return group;
  return null;
}

/** The G4 bin of a person, or null when the person belongs to no bin. */
export function g4Bin(p: Person): string | null {
  const band = AGE_BANDS.find((b) => b.ID === bandOf(p.age));
  const edu = educationGroup(p.education);
  const gender = p.gender === "" ? null : G4.GENDERS[p.gender];
  if (!band || edu === null || gender === null) return null;
  return `${band.NORMS_LABEL}|${edu}|${gender}`;
}

export type G4Version = {
  readonly bins: number;
  readonly matched: number;
  readonly mismatches: readonly unknown[];
  readonly matchedWithSampleSd: number;
  readonly percentilesMatched: number;
  readonly percentilesCompared: number;
  readonly passed: boolean;
};

/** G4 for one version: the authors' digit symbol bins against our tallies. */
export function g4Version(persons: readonly Person[], norms: readonly NormsRowOut[], subtest: number): G4Version {
  const bins = new Map<string, number[]>();
  for (const p of persons) {
    const b = g4Bin(p);
    if (b === null) continue;
    const list = bins.get(b);
    if (list) list.push(p.score);
    else bins.set(b, [p.score]);
  }
  const theirs = norms.filter((r) => r.subtest === String(subtest));
  const mismatches: unknown[] = [];
  let matched = 0;
  let matchedWithSampleSd = 0;
  let percentilesMatched = 0;
  const seen = new Set<string>();
  const r2 = (x: number) => roundHalfAway(x, G4.DECIMALS);
  for (const row of theirs) {
    const key = `${row.age}|${row.education}|${row.gender}`;
    seen.add(key);
    const scores = (bins.get(key) ?? []).slice().sort((a, b) => a - b);
    const m = moments(scores);
    const ours = { n: m.n, mean: r2(m.mean), sd: r2(m.sd) };
    const ok = ours.n === row.n && ours.mean === r2(row.mean) && ours.sd === r2(row.sd);
    if (ok) matched++;
    else mismatches.push({ bin: key, ours, authors: { n: row.n, mean: row.mean, sd: row.sd }, sampleSd: r2(m.sampleSd) });
    if (ours.n === row.n && ours.mean === r2(row.mean) && r2(m.sampleSd) === r2(row.sd)) matchedWithSampleSd++;
    if (scores.length > 0) {
      [0.1, 0.25, 0.5, 0.75, 0.9].forEach((p, i) => {
        if (r2(percentile(scores, p)) === r2(row.percentiles[i] as number)) percentilesMatched++;
      });
    }
  }
  const extra = [...bins.keys()].filter((k) => !seen.has(k));
  for (const k of extra) mismatches.push({ bin: k, ours: { n: bins.get(k)?.length }, authors: null });
  return {
    bins: theirs.length,
    matched,
    mismatches,
    matchedWithSampleSd,
    percentilesMatched,
    percentilesCompared: theirs.length * 5,
    passed: theirs.length === G4.BINS && matched === G4.BINS && extra.length === 0,
  };
}

/**
 * The matchable share of the linkage gate: the committed rows whose pair is
 * held by exactly one person of the population, over the committed rows.
 */
export function matchableShare(
  committed: readonly string[],
  population: readonly string[],
): { readonly unique: number; readonly rows: number; readonly persons: number; readonly share: number } {
  const held = new Map<string, number>();
  for (const k of population) held.set(k, (held.get(k) ?? 0) + 1);
  const unique = committed.filter((k) => held.get(k) === 1).length;
  return {
    unique,
    rows: committed.length,
    persons: population.length,
    share: committed.length === 0 ? 0 : Number((unique / committed.length).toFixed(4)),
  };
}

/** G7: passes when the owner's cap is set and the unrounded share is at or below it (a share equal to the cap passes). */
export function shareWithin(m: { readonly unique: number; readonly rows: number }, cap: number | null): boolean {
  return cap !== null && m.rows > 0 && m.unique / m.rows <= cap;
}

/** G9: passes when the owner's limit is set and the people singled out are at or below it. */
export function singlesWithin(singles: number, limit: number | null): boolean {
  return limit !== null && singles <= limit;
}

export type BandEnds ={ readonly band: number; readonly floor: number; readonly ceiling: number };

export type Derived = {
  /** The derived count per score strictly between the pooled ends, zeros included. */
  readonly counts: readonly (readonly [number, number])[];
  readonly smallestNonZero: number | null;
  /** Scores whose derived count is exactly 1: each singles out one person. */
  readonly singles: number;
  /** Scores with a derived count of 1 to `minCell` − 1, and the people in them. */
  readonly smallScores: number;
  readonly smallPeople: number;
};

/**
 * The derived counts: for each score x strictly between the pooled ends, the
 * pooled count at x minus the rows at x of the bands whose ends lie strictly
 * outside x. It is read from the placed files only.
 */
export function derivedCounts(
  pooled: { readonly floor: number; readonly ceiling: number; readonly at: (x: number) => number },
  bands: readonly BandEnds[],
  rowsAt: (band: number, x: number) => number,
  minCell: number,
): Derived {
  const counts: [number, number][] = [];
  for (let x = pooled.floor + 1; x < pooled.ceiling; x++) {
    const open = bands.filter((b) => b.floor < x && x < b.ceiling);
    counts.push([x, pooled.at(x) - open.reduce((s, b) => s + rowsAt(b.band, x), 0)]);
  }
  const nonZero = counts.map(([, c]) => c).filter((c) => c !== 0);
  const small = counts.filter(([, c]) => c >= 1 && c < minCell);
  return {
    counts,
    smallestNonZero: nonZero.length === 0 ? null : Math.min(...nonZero),
    singles: counts.filter(([, c]) => c === 1).length,
    smallScores: small.length,
    smallPeople: small.reduce((s, [, c]) => s + c, 0),
  };
}

/** The v1 quantile cells of one age band, which SD_ref reads (`MODEL.SD_REF`); null cells only for an empty band, which fails G6. */
export type V1Band = { readonly id: number; readonly n: number; readonly low: QuantileCell | null; readonly high: QuantileCell | null };

/**
 * The derived counts of v1: at each score x where at least one band places a
 * quantile cell, the pooled v1 count at x minus the bands' counts at x, and
 * the pooled v1 count below x minus the bands' counts below x. Each remainder
 * is the count of the bands that place nothing at x. Scores at or beyond a
 * pooled v1 tail are skipped, because the pooled count there is not exact.
 */
export function v1Remainders(pooled: readonly (readonly [number, number])[], bands: readonly V1Band[], minCell: number): Derived {
  const first = pooled[0]?.[0] ?? 0;
  const last = pooled.at(-1)?.[0] ?? 0;
  const at = new Map(pooled);
  const below = (x: number) => pooled.reduce((s, [y, c]) => (y < x ? s + c : s), 0);
  const xs = [...new Set(bands.flatMap((b) => [b.low, b.high]).flatMap((c) => (c === null ? [] : [c.x])))].sort((a, b) => a - b);
  const counts: [number, number][] = [];
  for (const x of xs) {
    if (x <= first || x >= last) continue;
    const cells = bands.flatMap((b) => [b.low, b.high].find((c) => c !== null && c.x === x) ?? []);
    counts.push([x, (at.get(x) ?? 0) - cells.reduce((s, c) => s + c.at, 0)]);
    counts.push([x, below(x) - cells.reduce((s, c) => s + c.below, 0)]);
  }
  const nonZero = counts.map(([, c]) => c).filter((c) => c !== 0);
  const small = counts.filter(([, c]) => c >= 1 && c < minCell);
  return {
    counts,
    smallestNonZero: nonZero.length === 0 ? null : Math.min(...nonZero),
    singles: counts.filter(([, c]) => c === 1).length,
    smallScores: small.length,
    smallPeople: small.reduce((s, [, c]) => s + c, 0),
  };
}

// ---------------------------------------------------------------------------
// Totals

const round4 = (x: number) => Number(x.toFixed(4));

function median(sorted: readonly number[]): number {
  const n = sorted.length;
  if (n === 0) return 0;
  const mid = Math.floor(n / 2);
  return n % 2 === 1 ? (sorted[mid] as number) : ((sorted[mid - 1] as number) + (sorted[mid] as number)) / 2;
}

function totals(persons: readonly Person[]) {
  const ages = persons.map((p) => p.age).sort((a, b) => a - b);
  return {
    n: persons.length,
    women: persons.filter((p) => p.gender === "f").length,
    men: persons.filter((p) => p.gender === "m").length,
    genderMissing: persons.filter((p) => p.gender === "").length,
    countries: Object.fromEntries(DATASET.COUNTRIES.map((c) => [c, persons.filter((p) => p.country === c).length])),
    educationMissing: persons.filter((p) => p.education === null).length,
    ageMin: ages[0] ?? 0,
    ageMax: ages.at(-1) ?? 0,
    ageMedian: median(ages),
  };
}

function scoreSummary(persons: readonly Person[]) {
  const m = moments(persons.map((p) => p.score));
  return { n: m.n, mean: round4(m.mean), sd: round4(m.sd) };
}

// ---------------------------------------------------------------------------
// The whole evaluation

export type Gate = { readonly id: string; readonly passed: boolean; readonly value: Readonly<Record<string, unknown>> };

export type Evaluation = {
  readonly gates: readonly Gate[];
  readonly passed: boolean;
  /** The ds-011 files (except the gate record and the norms copies); null when a gate needed for them failed. */
  readonly outputs: {
    readonly scores: string;
    readonly scoreCounts: unknown;
    readonly sampleTotals: unknown;
    readonly linkageGate: unknown;
  } | null;
  readonly derived: Derived | null;
  /** The numbers the measuring run prints besides the gates. */
  readonly summary: Readonly<Record<string, unknown>>;
};

const notEvaluated = (id: string, reason: string): Gate => ({ id, passed: false, value: { notEvaluated: reason } });

/** Judges G2–G9 and builds the outputs from the parsed rows. G1 (pins and headers) is judged before parsing. */
export function evaluate(
  v2: readonly Person[],
  v1: readonly Person[],
  norms: { readonly v2: readonly NormsRowOut[]; readonly v1: readonly NormsRowOut[] },
  targets: Targets,
): Evaluation {
  const gates: Gate[] = [];
  const users = (ps: readonly Person[]) => new Set(ps.map((p) => p.user)).size;
  gates.push({
    id: "G2",
    passed: v2.length === targets.v2Rows && users(v2) === v2.length && v1.length === targets.v1Rows && users(v1) === v1.length,
    value: {
      v2: { rows: v2.length, users: users(v2), expected: targets.v2Rows },
      v1: { rows: v1.length, users: users(v1), expected: targets.v1Rows },
    },
  });
  const badScore = (ps: readonly Person[]) => ps.filter((p) => !Number.isInteger(p.score) || p.score < RANGES.SCORE_MIN).length;
  const badAge = (ps: readonly Person[]) =>
    ps.filter((p) => !Number.isInteger(p.age) || p.age < RANGES.AGE_MIN || p.age > RANGES.AGE_MAX).length;
  const g3 = { v2: { badScores: badScore(v2), badAges: badAge(v2) }, v1: { badScores: badScore(v1), badAges: badAge(v1) } };
  const g3Passed = g3.v2.badScores + g3.v2.badAges + g3.v1.badScores + g3.v1.badAges === 0;
  gates.push({ id: "G3", passed: g3Passed, value: g3 });
  const rest = ["G4", "G5", "G6", "G7", "G8", "G9"];
  if (!g3Passed) {
    for (const id of rest) gates.push(notEvaluated(id, "G3 failed"));
    return { gates, passed: false, outputs: null, derived: null, summary: {} };
  }

  // G4.
  const g4v2 = g4Version(v2, norms.v2, VERSIONS.v2.SUBTEST);
  const g4v1 = g4Version(v1, norms.v1, VERSIONS.v1.SUBTEST);
  const g4: Gate = { id: "G4", passed: g4v2.passed && g4v1.passed, value: { v2: g4v2, v1: g4v1 } };

  // Groups and their ends (G8).
  const pooled = Histogram.of(v2.map((p) => p.score));
  const byBand = new Map<number, Person[]>(AGE_BANDS.map((b) => [b.ID, []]));
  for (const p of v2) byBand.get(bandOf(p.age) as number)?.push(p);
  const groups: Record<string, G8Group | { empty: true; passed: false }> = { pooled: g8Group(pooled, groupEnds(pooled, targets.minCell)) };
  const bandHist = new Map<number, Histogram>();
  for (const b of AGE_BANDS) {
    const ps = byBand.get(b.ID) ?? [];
    if (ps.length === 0) {
      groups[`band${b.ID}`] = { empty: true, passed: false };
      continue;
    }
    const h = Histogram.of(ps.map((p) => p.score));
    bandHist.set(b.ID, h);
    groups[`band${b.ID}`] = g8Group(h, groupEnds(h, targets.minCell));
  }
  const g8: Gate = { id: "G8", passed: Object.values(groups).every((g) => g.passed), value: groups };

  // v1 tails (G6): the pooled group, and each age band (SD_ref is the band-pooled robust SD of v1).
  const h1 = Histogram.of(v1.map((p) => p.score));
  const tails = widen(h1, { floor: null, ceiling: null }, targets.minCell);
  const lowTail = tails.floor === null ? 0 : h1.atOrBelow(tails.floor);
  const highTail = tails.ceiling === null ? 0 : h1.atOrAbove(tails.ceiling);
  const limit = normalCdf(-ENDS.Z);
  const v1ByBand = new Map<number, number[]>(AGE_BANDS.map((b) => [b.ID, []]));
  for (const p of v1) v1ByBand.get(bandOf(p.age) as number)?.push(p.score);
  const v1Bands: V1Band[] = AGE_BANDS.map((b) => {
    const scores = v1ByBand.get(b.ID) ?? [];
    return scores.length === 0 ? { id: b.ID, n: 0, low: null, high: null } : { id: b.ID, ...quantileCells(Histogram.of(scores)) };
  });
  const g6: Gate = {
    id: "G6",
    passed: lowTail / h1.n <= limit && highTail / h1.n <= limit && v1Bands.every((b) => b.n > 0),
    value: {
      emptyBands: v1Bands.filter((b) => b.n === 0).map((b) => b.id),
      low: tails.floor,
      lowCount: lowTail,
      lowShare: round4(lowTail / h1.n),
      high: tails.ceiling,
      highCount: highTail,
      highShare: round4(highTail / h1.n),
      maxShare: Number(limit.toFixed(6)),
    },
  };

  const pooledG = groups.pooled as G8Group;
  const bandEnds: BandEnds[] = [];
  for (const b of AGE_BANDS) {
    const g = groups[`band${b.ID}`] as G8Group & { empty?: true };
    if (!g.empty && g.floor !== null && g.ceiling !== null) bandEnds.push({ band: b.ID, floor: g.floor, ceiling: g.ceiling });
  }
  const summaryBase = {
    bands: AGE_BANDS.map((b) => ({ id: b.ID, ages: `${b.MIN}-${b.MAX}`, n: byBand.get(b.ID)?.length ?? 0 })),
    v1Tails: g6.value,
  };
  if (pooledG.floor === null || pooledG.ceiling === null || bandEnds.length !== AGE_BANDS.length) {
    gates.push(g4, notEvaluated("G5", "a group has no end"), g6, notEvaluated("G7", "a group has no end"), g8, notEvaluated("G9", "a group has no end"));
    return { gates, passed: false, outputs: null, derived: null, summary: summaryBase };
  }
  const pEnds = { floor: pooledG.floor, ceiling: pooledG.ceiling };

  // The person rows: coded score and band, sorted by band then score.
  const endsOf = new Map(bandEnds.map((b) => [b.band, b]));
  const pairKey = (p: Person) => {
    const band = bandOf(p.age) as number;
    return `${codeScore(p.score, endsOf.get(band) as BandEnds)},${band}`;
  };
  const rows = v2.map((p) => ({ band: bandOf(p.age) as number, score: codeScore(p.score, endsOf.get(bandOf(p.age) as number) as BandEnds) }));
  rows.sort((a, b) => a.band - b.band || a.score - b.score);
  const scores = `${[DATASET.COLUMNS.join(","), ...rows.map((r) => `${r.score},${r.band}`)].join("\n")}\n`;
  const pairs = new Map<string, number>();
  for (const r of rows) pairs.set(`${r.score},${r.band}`, (pairs.get(`${r.score},${r.band}`) ?? 0) + 1);

  // score-counts.json.
  const codedCells = (h: Histogram, low: number | null, high: number | null): [number, number][] => {
    const from = low ?? h.min;
    const to = high ?? h.max;
    const out: [number, number][] = [];
    for (let x = from; x <= to; x++) {
      out.push([x, x === low ? h.atOrBelow(x) : x === high ? h.atOrAbove(x) : h.at(x)]);
    }
    return out;
  };
  const v2Cells = codedCells(pooled, pEnds.floor, pEnds.ceiling);
  const v1Cells = codedCells(h1, tails.floor, tails.ceiling);
  const scoreCounts = {
    schemaVersion: 1,
    dataset: DATASET.ID,
    minCell: targets.minCell,
    v2: { n: pooled.n, floor: pEnds.floor, ceiling: pEnds.ceiling, counts: v2Cells },
    v1: { n: h1.n, low: tails.floor, high: tails.ceiling, counts: v1Cells, bands: v1Bands },
  };

  // sample-totals.json.
  const byGender = Object.fromEntries((["f", "m", ""] as const).map((g) => [g === "" ? "missing" : g, scoreSummary(v2.filter((p) => p.gender === g))]));
  const byCountry = Object.fromEntries(DATASET.COUNTRIES.map((c) => [c, scoreSummary(v2.filter((p) => p.country === c))]));
  const v2Totals = totals(v2);
  const v1Totals = totals(v1);
  const sampleTotals = {
    schemaVersion: 1,
    dataset: DATASET.ID,
    v2: {
      ...v2Totals,
      pooled: { floor: pEnds.floor, ceiling: pEnds.ceiling },
      bands: AGE_BANDS.map((b) => {
        const e = endsOf.get(b.ID) as BandEnds;
        return { id: b.ID, ageMin: b.MIN, ageMax: b.MAX, n: byBand.get(b.ID)?.length ?? 0, floor: e.floor, ceiling: e.ceiling };
      }),
      scoreByGender: byGender,
      scoreByCountry: byCountry,
    },
    v1: v1Totals,
  };

  // G5: every placed cell.
  const totalCounts = (t: ReturnType<typeof totals>) => [t.n, t.women, t.men, t.genderMissing, ...Object.values(t.countries), t.educationMissing];
  const kinds: Record<string, number[]> = {
    rowPairs: [...pairs.values()],
    v2Counts: v2Cells.map(([, c]) => c),
    v1Counts: v1Cells.map(([, c]) => c),
    v1BandCells: v1Bands.flatMap((b) => [b.n, ...[b.low, b.high].flatMap((c) => (c === null ? [] : [c.below, c.at]))]),
    totals: [
      ...totalCounts(v2Totals),
      ...totalCounts(v1Totals),
      ...sampleTotals.v2.bands.map((b) => b.n),
      ...Object.values(byGender).map((s) => s.n),
      ...Object.values(byCountry).map((s) => s.n),
    ],
    norms: [...norms.v2, ...norms.v1].map((r) => r.n),
  };
  const smallestOf = (xs: number[]) => {
    const nz = xs.filter((x) => x > 0);
    return nz.length === 0 ? null : Math.min(...nz);
  };
  const perKind = Object.fromEntries(Object.entries(kinds).map(([k, xs]) => [k, smallestOf(xs)]));
  const smallestCell = smallestOf(Object.values(kinds).flat()) ?? 0;
  const g5: Gate = { id: "G5", passed: smallestCell >= targets.minCell, value: { smallestCell, minCellSize: targets.minCell, perKind } };

  // G7: the matchable share.
  const keys = v2.map(pairKey);
  const matchable = matchableShare(keys, keys);
  const g7: Gate = {
    id: "G7",
    passed: shareWithin(matchable, targets.maxMatchableShare),
    value: { ...matchable, maxMatchableShare: targets.maxMatchableShare },
  };

  // G9: the derived counts.
  const pooledAt = new Map(v2Cells);
  const derived = derivedCounts(
    { ...pEnds, at: (x) => pooledAt.get(x) ?? 0 },
    bandEnds,
    (band, x) => pairs.get(`${x},${band}`) ?? 0,
    targets.minCell,
  );
  // The same subtraction for v1: the pooled v1 counts minus the band quantile cells placed at the same score.
  const v1Derived = v1Remainders(v1Cells, v1Bands, targets.minCell);
  const singles = derived.singles + v1Derived.singles;
  const g9: Gate = {
    id: "G9",
    passed: singlesWithin(singles, targets.maxResidualSingles),
    value: {
      smallestNonZero: derived.smallestNonZero,
      singles,
      v2: { smallestNonZero: derived.smallestNonZero, singles: derived.singles, smallScores: derived.smallScores, smallPeople: derived.smallPeople },
      v1: { smallestNonZero: v1Derived.smallestNonZero, singles: v1Derived.singles, smallScores: v1Derived.smallScores, smallPeople: v1Derived.smallPeople },
      maxResidualSingles: targets.maxResidualSingles,
    },
  };

  gates.push(g4, g5, g6, g7, g8, g9);
  const linkageGate = {
    matchableShare: matchable.share,
    maxMatchableShare: targets.maxMatchableShare,
    minCellSize: targets.minCell,
    smallestCell,
  };
  return {
    gates,
    passed: gates.every((g) => g.passed),
    outputs: { scores, scoreCounts, sampleTotals, linkageGate },
    derived,
    summary: {
      ...summaryBase,
      totals: { v2: v2Totals, v1: v1Totals },
      derivedSmall: derived.counts.filter(([, c]) => c >= 1 && c < targets.minCell),
      v1Remainders: v1Derived.counts,
    },
  };
}

// ---------------------------------------------------------------------------
// Files, the record and the command line

export const OUTPUT_DIR = new URL(`../../docs/reference/datasets/${DATASET.ID}/`, import.meta.url);
const TOOL_URL = new URL(import.meta.url);
const ROOT_URL = new URL("../../", import.meta.url);

/**
 * The relative specifiers of the import and re-export statements that load
 * code when the file runs. A statement must start a line; `import type` and
 * `export type` statements are skipped, because they are erased before the
 * file runs and so cannot change what the extraction computes.
 */
export function runtimeSpecifiers(source: string): string[] {
  const out: string[] = [];
  for (const m of source.matchAll(/^(?:import|export)(\s+type\b)?[^;"]*?\bfrom\s+"(\.{1,2}\/[^"]+)"/gm)) {
    if (m[1] === undefined) out.push(m[2] as string);
  }
  return out;
}

/** This file and every file it loads by a relative path, recursively, as paths from the repository root, sorted. */
export function codeFiles(entry: URL = TOOL_URL, root: URL = ROOT_URL): string[] {
  const seen = new Set<string>();
  const visit = (url: URL) => {
    const path = fileURLToPath(url);
    if (seen.has(path)) return;
    seen.add(path);
    for (const s of runtimeSpecifiers(readFileSync(url, "utf8"))) visit(new URL(s, url));
  };
  visit(entry);
  const base = fileURLToPath(root);
  return [...seen].map((p) => relative(base, p).replace(/\\/g, "/")).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

/** The hash of `codeFiles`, each named by its path; text with CRLF turned into LF. */
export function codeHash(entry: URL = TOOL_URL, root: URL = ROOT_URL): string {
  const parts = codeFiles(entry, root).map((name) => ({ name, text: readFileSync(new URL(name, root), "utf8").replace(/\r\n/g, "\n") }));
  return createHash("sha256")
    .update(parts.map((p) => `${p.name}\n${p.text}\n`).join(""))
    .digest("hex");
}

const json = (x: unknown) => `${JSON.stringify(x, null, 2)}\n`;
const sha256 = (x: Uint8Array | string) => createHash("sha256").update(x).digest("hex");

export type Extraction = Evaluation & {
  readonly inputs: Readonly<Record<FileKey, FilePin>>;
  /** File name → contents to write; only the gate record when a gate fails. */
  readonly files: Readonly<Record<string, string | Uint8Array>>;
};

async function collect(source: Source): Promise<Uint8Array> {
  const parts: Uint8Array[] = [];
  for await (const c of source()) parts.push(c);
  return Buffer.concat(parts);
}

/** Checks the pins and headers (G1), parses, and evaluates G2–G9. Throws on a pin or parse failure. */
export async function extract(sources: Sources, pins: Pins = SOURCE.FILES, targets: Targets = TARGETS): Promise<Extraction> {
  const inputs = {} as Record<FileKey, FilePin>;
  for (const key of FILE_KEYS) {
    const pin = pins[key];
    const got = await hashSource(sources[key]);
    if (got.bytes !== pin.BYTES) throw new ParseError(pin.NAME, `${got.bytes} bytes, not ${pin.BYTES}`);
    if (got.md5 !== pin.MD5) throw new ParseError(pin.NAME, `MD5 ${got.md5} is not the pinned ${pin.MD5}`);
    if (got.sha256 !== pin.SHA256) throw new ParseError(pin.NAME, `SHA-256 ${got.sha256} is not the pinned ${pin.SHA256}`);
    inputs[key] = { name: pin.NAME, ...got };
  }
  const norms50 = await parseNorms(sources.norms50, pins.norms50.NAME);
  const norms39 = await parseNorms(sources.norms39, pins.norms39.NAME);
  const df50 = await parseDf(sources.df50, "v2", pins.df50.NAME);
  const df39 = await parseDf(sources.df39, "v1", pins.df39.NAME);
  // G1 is reached only when every pin and header matched; the parse above stops on any mismatch.
  const g1: Gate = { id: "G1", passed: true, value: { files: FILE_KEYS.map((k) => inputs[k].name), headers: "pinned" } };
  const ev = evaluate(df50.persons, df39.persons, { v2: norms50, v1: norms39 }, targets);
  const gates = [g1, ...ev.gates];
  const passed = gates.every((g) => g.passed);

  const files: Record<string, string | Uint8Array> = {};
  const outputs: Record<string, string> = {};
  if (passed && ev.outputs) {
    files[DATASET.SCORES] = ev.outputs.scores;
    files[DATASET.SCORE_COUNTS] = json(ev.outputs.scoreCounts);
    files[DATASET.SAMPLE_TOTALS] = json(ev.outputs.sampleTotals);
    files[DATASET.LINKAGE_GATE] = json(ev.outputs.linkageGate);
    files[pins.norms50.NAME] = await collect(sources.norms50);
    files[pins.norms39.NAME] = await collect(sources.norms39);
    for (const [name, content] of Object.entries(files)) outputs[name] = sha256(content);
  }
  files[DATASET.GATE_RECORD] = json({
    schemaVersion: 1,
    dataset: DATASET.ID,
    inputs,
    structure: {
      df50: { rows: df50.rows, perSubtest: df50.perSubtest },
      df39: { rows: df39.rows, perSubtest: df39.perSubtest },
      norms50: { rows: norms50.length },
      norms39: { rows: norms39.length },
    },
    gates,
    passed,
    outputs,
    codeHash: codeHash(),
  });
  return { ...ev, gates, passed, inputs, files };
}

/** What `main` reads and writes; a test passes its own pins, targets, sources and output folder. */
export type MainEnvironment = {
  readonly pins?: Pins;
  readonly targets?: Targets;
  readonly outputDir?: URL;
  readonly sources?: (folder: string, pins: Pins) => Sources;
  readonly log?: (line: string) => void;
};

const filesIn = (folder: string, pins: Pins): Sources =>
  Object.fromEntries(FILE_KEYS.map((k) => [k, fileSource(join(folder, pins[k].NAME))])) as Sources;

/**
 * The command line. `--measure` returns 0 once every number is printed;
 * otherwise 0 only when every gate passed and, with `--check`, every file
 * matches. Writing and checking refuse while an owner limit is null.
 */
export async function main(args: readonly string[], env: MainEnvironment = {}): Promise<number> {
  const pins = env.pins ?? SOURCE.FILES;
  const targets = env.targets ?? TARGETS;
  const outputDir = env.outputDir ?? OUTPUT_DIR;
  const log = env.log ?? ((line: string) => console.log(line));
  const measure = args.includes("--measure");
  const check = args.includes("--check");
  const folder = args.find((a) => !a.startsWith("--"));
  const flags = args.filter((a) => a.startsWith("--"));
  if (folder === undefined || flags.some((a) => a !== "--measure" && a !== "--check") || (measure && check) || args.length - flags.length !== 1) {
    console.error("usage: node tools/symbol-coding/extract.ts <folder with the four source files> [--measure | --check]");
    return 2;
  }
  if (!measure && (targets.maxMatchableShare === null || targets.maxResidualSingles === null)) {
    console.error(
      "the owner's limits MAX_MATCHABLE_SHARE and MAX_RESIDUAL_SINGLES are not set in tools/symbol-coding/rule.ts; " +
        "run with --measure and give the numbers to the owner first",
    );
    return 1;
  }
  const result = await extract((env.sources ?? filesIn)(folder, pins), pins, targets);
  for (const key of FILE_KEYS) log(`input ${result.inputs[key].name} ${JSON.stringify(result.inputs[key])}`);
  for (const g of result.gates) log(`${g.id} ${g.passed ? "passed" : "FAILED"} ${JSON.stringify(g.value)}`);
  log(`summary ${JSON.stringify(result.summary)}`);
  if (measure) {
    log("measured only; nothing was written");
    return 0;
  }
  if (check) {
    let same = true;
    for (const [name, content] of Object.entries(result.files)) {
      let committed: Buffer;
      try {
        committed = readFileSync(new URL(name, outputDir));
      } catch {
        console.error(`${name} is not committed`);
        same = false;
        continue;
      }
      if (!committed.equals(Buffer.from(content))) {
        console.error(`${name} differs from the extraction`);
        same = false;
      }
    }
    if (same) log("every file matches the extraction");
    return same && result.passed ? 0 : 1;
  }
  const temps: string[] = [];
  try {
    for (const [name, content] of Object.entries(result.files)) {
      const temp = fileURLToPath(new URL(`${name}.tmp`, outputDir));
      writeFileSync(temp, content);
      temps.push(temp);
    }
    // The gate record is the last entry of result.files, so it is renamed last: a set cut short
    // by a failure never has a new gate record next to old files. Each replaced file is remembered
    // so a failure puts every earlier one back (all or nothing).
    const replaced: { path: string; old: Buffer | null }[] = [];
    try {
      for (const temp of temps) {
        const path = temp.slice(0, -".tmp".length);
        let old: Buffer | null = null;
        try {
          old = readFileSync(path);
        } catch {
          old = null;
        }
        renameSync(temp, path);
        replaced.push({ path, old });
      }
    } catch (error) {
      const notRestored: string[] = [];
      for (const { path, old } of replaced.reverse()) {
        try {
          if (old === null) rmSync(path, { force: true });
          else writeFileSync(path, old);
        } catch {
          notRestored.push(path);
        }
      }
      console.error(
        notRestored.length === 0
          ? "a file could not be put in place; the files already replaced were restored"
          : `a file could not be put in place and these replaced files could not be restored: ${notRestored.join(", ")}`,
      );
      throw error;
    }
  } finally {
    for (const temp of temps) rmSync(temp, { force: true });
  }
  for (const name of Object.keys(result.files)) log(`wrote ${fileURLToPath(new URL(name, outputDir))}`);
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
