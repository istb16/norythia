import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import * as v from "valibot";
import { isQuantileCell } from "./ends.ts";
import { codeHash, derivedCounts, matchableShare, NORMS_HEADER, v1Remainders, type BandEnds, type Pins } from "./extract.ts";
import { AGE_BANDS, DATASET, MAX_MATCHABLE_SHARE, MAX_RESIDUAL_SINGLES, MIN_CELL, ROBUST_SD, SOURCE, VERSIONS } from "./rule.ts";

/**
 * The input check H1 of the committed ds-011 files, which CI runs without the
 * two `*_df.csv` files. Nothing here fits or estimates: it checks forms,
 * ranges, the sort order, the counts pinned in rule.ts, that the files agree
 * with each other, that every placed cell holds at least `MIN_CELL` people,
 * and that the gate record names these very files, the pinned inputs, the
 * owner's limits and the current extract code.
 */

/** A hard stop of the pre-registered method. The message starts with the id. */
export class HardStop extends Error {
  readonly id: string;

  constructor(id: string, detail: string) {
    super(`${id}: ${detail}`);
    this.name = "HardStop";
    this.id = id;
  }
}

export const DATA_DIR = new URL(`../../docs/reference/datasets/${DATASET.ID}/`, import.meta.url);

export function sha256(bytes: Uint8Array | string): string {
  return createHash("sha256").update(bytes).digest("hex");
}

/** Reads one committed file of ds-011 by name. */
export type Reader = (name: string) => Buffer;
export const readCommitted: Reader = (name) => readFileSync(new URL(name, DATA_DIR));

/** What the committed files must agree with; rule.ts unless a test passes others. */
export type Expected = {
  readonly v2Rows: number;
  readonly v1Rows: number;
  readonly minCell: number;
  readonly maxMatchableShare: number | null;
  readonly maxResidualSingles: number | null;
  readonly pins: Pins;
  readonly codeHash: () => string;
};

export const EXPECTED: Expected = Object.freeze({
  v2Rows: VERSIONS.v2.ROWS,
  v1Rows: VERSIONS.v1.ROWS,
  minCell: MIN_CELL,
  maxMatchableShare: MAX_MATCHABLE_SHARE,
  maxResidualSingles: MAX_RESIDUAL_SINGLES,
  pins: SOURCE.FILES,
  codeHash: () => codeHash(),
});

export type ScoreRow = { readonly score: number; readonly band: number };

const count = v.pipe(v.number(), v.integer(), v.minValue(0));
const score = v.pipe(v.number(), v.integer(), v.minValue(1));
const cells = v.array(v.tuple([score, count]));
const quantileCell = v.strictObject({ x: score, below: count, at: count });
const summary = v.strictObject({ n: count, mean: v.number(), sd: v.number() });
const countries = v.strictObject(Object.fromEntries(DATASET.COUNTRIES.map((c) => [c, count])) as Record<string, typeof count>);
const versionTotals = {
  n: count,
  women: count,
  men: count,
  genderMissing: count,
  countries,
  educationMissing: count,
  ageMin: count,
  ageMax: count,
  ageMedian: v.number(),
};
const ScoreCounts = v.strictObject({
  schemaVersion: v.literal(1),
  dataset: v.literal(DATASET.ID),
  minCell: count,
  v2: v.strictObject({ n: count, floor: score, ceiling: score, counts: cells }),
  v1: v.strictObject({
    n: count,
    low: v.nullable(score),
    high: v.nullable(score),
    counts: cells,
    bands: v.array(v.strictObject({ id: count, n: count, low: quantileCell, high: quantileCell })),
  }),
});
const SampleTotals = v.strictObject({
  schemaVersion: v.literal(1),
  dataset: v.literal(DATASET.ID),
  v2: v.strictObject({
    ...versionTotals,
    pooled: v.strictObject({ floor: score, ceiling: score }),
    bands: v.array(v.strictObject({ id: count, ageMin: count, ageMax: count, n: count, floor: score, ceiling: score })),
    scoreByGender: v.strictObject({ f: summary, m: summary, missing: summary }),
    scoreByCountry: v.strictObject(Object.fromEntries(DATASET.COUNTRIES.map((c) => [c, summary])) as Record<string, typeof summary>),
  }),
  v1: v.strictObject(versionTotals),
});
const Gate = v.strictObject({ id: v.string(), passed: v.boolean(), value: v.record(v.string(), v.unknown()) });
const InputPin = v.strictObject({ name: v.string(), bytes: count, md5: v.string(), sha256: v.string() });
const GateRecord = v.strictObject({
  schemaVersion: v.literal(1),
  dataset: v.literal(DATASET.ID),
  inputs: v.strictObject({ df50: InputPin, df39: InputPin, norms50: InputPin, norms39: InputPin }),
  structure: v.record(v.string(), v.unknown()),
  gates: v.array(Gate),
  passed: v.boolean(),
  outputs: v.record(v.string(), v.string()),
  codeHash: v.string(),
});
const share = v.pipe(v.number(), v.minValue(0), v.maxValue(1));
const LinkageGate = v.strictObject({ matchableShare: share, maxMatchableShare: share, minCellSize: count, smallestCell: count });

function parse<T extends v.GenericSchema>(schema: T, name: string, text: string): v.InferOutput<T> {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new HardStop("H1", `${name} is not JSON`);
  }
  const r = v.safeParse(schema, raw);
  if (!r.success) throw new HardStop("H1", `${name}: ${r.issues.map((i) => `${(i.path ?? []).map((p) => String(p.key)).join(".")} ${i.message}`).join("; ")}`);
  return r.output;
}

/** Parses `sc-scores.csv`: LF only, the exact header, two whole-number columns, a band of `AGE_BANDS`, sorted by band then score. */
export function parseScores(text: string): ScoreRow[] {
  const name = DATASET.SCORES;
  if (text.includes("\r")) throw new HardStop("H1", `${name} has a carriage return`);
  const lines = text.split("\n");
  if (lines.at(-1) !== "") throw new HardStop("H1", `${name} does not end with a line break`);
  lines.pop();
  const header = lines.shift();
  if (header !== DATASET.COLUMNS.join(",")) throw new HardStop("H1", `${name} header ${JSON.stringify(header)}`);
  const bands = new Set<number>(AGE_BANDS.map((b) => b.ID));
  let previous: ScoreRow | undefined;
  return lines.map((line, i) => {
    const at = `${name} line ${i + 2}`;
    const m = /^([1-9][0-9]{0,3}),([1-9])$/.exec(line);
    if (!m) throw new HardStop("H1", `${at}: ${JSON.stringify(line)} is not two whole numbers`);
    const row = { score: Number(m[1]), band: Number(m[2]) };
    if (!bands.has(row.band)) throw new HardStop("H1", `${at}: band ${row.band} is not an age band`);
    if (previous && (row.band < previous.band || (row.band === previous.band && row.score < previous.score))) {
      throw new HardStop("H1", `${at}: the rows are not sorted by band, then score`);
    }
    previous = row;
    return row;
  });
}

/** The N column of a committed norms file (the authors' bins), checked only for form. */
function normsCounts(text: string, name: string): number[] {
  const lines = text.split("\n");
  if (lines.shift() !== NORMS_HEADER || lines.pop() !== "") throw new HardStop("H1", `${name} is not a pinned norms file`);
  return lines.map((l) => Number(l.split(",")[5]));
}

export type Checked = {
  readonly rows: readonly ScoreRow[];
  readonly scoreCounts: v.InferOutput<typeof ScoreCounts>;
  readonly sampleTotals: v.InferOutput<typeof SampleTotals>;
  readonly gateRecord: v.InferOutput<typeof GateRecord>;
  readonly linkageGate: v.InferOutput<typeof LinkageGate>;
  readonly smallestCell: number;
  readonly singles: number;
};

/** H1 on the committed files. */
export function checkH1(read: Reader = readCommitted, expected: Expected = EXPECTED): Checked {
  const stop = (detail: string): never => {
    throw new HardStop("H1", detail);
  };
  if (expected.maxMatchableShare === null || expected.maxResidualSingles === null) {
    stop("the owner's limits are not set in rule.ts");
  }
  const text = (name: string) => read(name).toString("utf8");
  const rows = parseScores(text(DATASET.SCORES));
  const scoreCounts = parse(ScoreCounts, DATASET.SCORE_COUNTS, text(DATASET.SCORE_COUNTS));
  const sampleTotals = parse(SampleTotals, DATASET.SAMPLE_TOTALS, text(DATASET.SAMPLE_TOTALS));
  const gateRecord = parse(GateRecord, DATASET.GATE_RECORD, text(DATASET.GATE_RECORD));
  const linkageGate = parse(LinkageGate, DATASET.LINKAGE_GATE, text(DATASET.LINKAGE_GATE));
  const t2 = sampleTotals.v2;

  // Counts against rule.ts and the totals.
  if (rows.length !== expected.v2Rows) stop(`${rows.length} score rows, not ${expected.v2Rows}`);
  if (t2.n !== rows.length || scoreCounts.v2.n !== rows.length) stop("the v2 totals do not count the score rows");
  if (sampleTotals.v1.n !== expected.v1Rows || scoreCounts.v1.n !== expected.v1Rows) stop(`the v1 totals are not ${expected.v1Rows}`);
  if (scoreCounts.minCell !== expected.minCell) stop("the score counts name another minimum cell");
  for (const t of [t2, sampleTotals.v1]) {
    if (t.women + t.men + t.genderMissing !== t.n) stop("the gender counts do not sum to n");
    if (Object.values(t.countries).reduce((s, c) => s + c, 0) !== t.n) stop("the country counts do not sum to n");
  }
  const bandIds = t2.bands.map((b) => `${b.id}:${b.ageMin}-${b.ageMax}`).join(",");
  if (bandIds !== AGE_BANDS.map((b) => `${b.ID}:${b.MIN}-${b.MAX}`).join(",")) stop("the totals' age bands are not rule.ts's");
  const perBand = new Map<number, number>();
  for (const r of rows) perBand.set(r.band, (perBand.get(r.band) ?? 0) + 1);
  for (const b of t2.bands) if ((perBand.get(b.id) ?? 0) !== b.n) stop(`band ${b.id} has ${perBand.get(b.id) ?? 0} rows, not ${b.n}`);

  // Rows within their band's ends; every (score, band) pair holds at least minCell rows.
  const ends: BandEnds[] = t2.bands.map((b) => ({ band: b.id, floor: b.floor, ceiling: b.ceiling }));
  const endsOf = new Map(ends.map((e) => [e.band, e]));
  const pairs = new Map<string, number>();
  for (const r of rows) {
    const e = endsOf.get(r.band) as BandEnds;
    if (r.score < e.floor || r.score > e.ceiling) stop(`a row of band ${r.band} has score ${r.score} beyond the band's ends`);
    pairs.set(`${r.score},${r.band}`, (pairs.get(`${r.score},${r.band}`) ?? 0) + 1);
  }
  for (const [k, c] of pairs) if (c < expected.minCell) stop(`the pair (${k}) holds ${c} rows, fewer than ${expected.minCell}`);

  // The pooled v2 counts: contiguous from floor to ceiling, summing to n, equal to the rows wherever no band is coded.
  const v2 = scoreCounts.v2;
  if (v2.floor !== t2.pooled.floor || v2.ceiling !== t2.pooled.ceiling) stop("the pooled ends differ between the score counts and the totals");
  const contiguous = (list: readonly (readonly [number, number])[], from: number) => list.every(([x], i) => x === from + i);
  if (!contiguous(v2.counts, v2.floor) || v2.counts.at(-1)?.[0] !== v2.ceiling) stop("the pooled v2 counts are not floor..ceiling");
  if (v2.counts.reduce((s, [, c]) => s + c, 0) !== v2.n) stop("the pooled v2 counts do not sum to n");
  const pooledAt = new Map(v2.counts.map(([x, c]) => [x, c]));
  for (let x = v2.floor + 1; x < v2.ceiling; x++) {
    if (ends.every((e) => e.floor < x && x < e.ceiling)) {
      const fromRows = ends.reduce((s, e) => s + (pairs.get(`${x},${e.band}`) ?? 0), 0);
      if (fromRows !== pooledAt.get(x)) stop(`at score ${x} the pooled count ${pooledAt.get(x)} is not the rows' ${fromRows}`);
    }
  }
  const v1 = scoreCounts.v1;
  if (v1.counts.reduce((s, [, c]) => s + c, 0) !== v1.n) stop("the v1 counts do not sum to n");
  if (!contiguous(v1.counts, v1.counts[0]?.[0] ?? 0)) stop("the v1 counts are not contiguous");
  if (v1.low !== null && v1.counts[0]?.[0] !== v1.low) stop("the v1 low tail is not the first cell");
  if (v1.high !== null && v1.counts.at(-1)?.[0] !== v1.high) stop("the v1 high tail is not the last cell");
  // The v1 age bands: rule.ts's bands, sizes summing to the v1 n, and the cells of their two robust-SD quantiles.
  if (v1.bands.map((b) => b.id).join(",") !== AGE_BANDS.map((b) => b.ID).join(",")) stop("the v1 bands are not rule.ts's");
  if (v1.bands.reduce((s, b) => s + b.n, 0) !== v1.n) stop("the v1 band sizes do not sum to n");
  for (const b of v1.bands) {
    if (!isQuantileCell(b.n, ROBUST_SD.LOW, b.low) || !isQuantileCell(b.n, ROBUST_SD.HIGH, b.high)) {
      stop(`the v1 band ${b.id} does not hold its quantile cells`);
    }
  }

  // Every placed cell, and the linkage gate.
  const totalCounts = (t: typeof sampleTotals.v1) => [t.n, t.women, t.men, t.genderMissing, ...Object.values(t.countries), t.educationMissing];
  const sizes = [
    ...pairs.values(),
    ...v2.counts.map(([, c]) => c),
    ...v1.counts.map(([, c]) => c),
    ...v1.bands.flatMap((b) => [b.n, b.low.below, b.low.at, b.high.below, b.high.at]),
    ...totalCounts(t2),
    ...totalCounts(sampleTotals.v1),
    ...t2.bands.map((b) => b.n),
    ...Object.values(t2.scoreByGender).map((s) => s.n),
    ...Object.values(t2.scoreByCountry).map((s) => s.n),
    ...DATASET.NORMS.flatMap((name) => normsCounts(text(name), name)),
  ].filter((s) => s > 0);
  const smallestCell = Math.min(...sizes);
  if (smallestCell < expected.minCell) stop(`a placed cell holds ${smallestCell} people, fewer than ${expected.minCell}`);
  const keys = rows.map((r) => `${r.score},${r.band}`);
  const matchable = matchableShare(keys, keys);
  const lg = linkageGate;
  if (lg.minCellSize !== expected.minCell || lg.maxMatchableShare !== expected.maxMatchableShare) stop("the linkage gate's limits are not rule.ts's");
  if (lg.smallestCell !== smallestCell) stop(`the linkage gate's smallest cell ${lg.smallestCell} is not ${smallestCell}`);
  if (lg.matchableShare !== matchable.share) stop(`the matchable share ${lg.matchableShare} is not ${matchable.share} from the rows`);
  if (lg.matchableShare > lg.maxMatchableShare) stop("the matchable share is above its maximum");
  const derived = derivedCounts({ floor: v2.floor, ceiling: v2.ceiling, at: (x) => pooledAt.get(x) ?? 0 }, ends, (b, x) => pairs.get(`${x},${b}`) ?? 0, expected.minCell);
  const singles = derived.singles + v1Remainders(v1.counts, v1.bands, expected.minCell).singles;
  if (singles > (expected.maxResidualSingles as number)) stop(`${singles} people are singled out by the derived counts, above the limit`);

  // The gate record.
  const ids = gateRecord.gates.map((g) => g.id).join(",");
  if (ids !== "G1,G2,G3,G4,G5,G6,G7,G8,G9") stop(`the gate record lists ${ids}`);
  for (const g of gateRecord.gates) if (!g.passed) stop(`gate ${g.id} did not pass`);
  if (!gateRecord.passed) stop("the gate record is not passed");
  const gate = (id: string) => (gateRecord.gates.find((g) => g.id === id) as v.InferOutput<typeof Gate>).value;
  if (gate("G5").smallestCell !== smallestCell || gate("G5").minCellSize !== expected.minCell) stop("the gate record's G5 differs");
  if (gate("G7").share !== lg.matchableShare || gate("G7").maxMatchableShare !== lg.maxMatchableShare) stop("the gate record's G7 differs from the linkage gate");
  if (gate("G9").singles !== singles || gate("G9").maxResidualSingles !== expected.maxResidualSingles) stop("the gate record's G9 differs");

  // Hashes: the outputs, the pinned inputs, the norms copies, the extract code.
  const outputs = [DATASET.SCORES, DATASET.SCORE_COUNTS, DATASET.SAMPLE_TOTALS, DATASET.LINKAGE_GATE, ...DATASET.NORMS];
  if (Object.keys(gateRecord.outputs).sort().join(",") !== [...outputs].sort().join(",")) stop("the gate record lists other outputs");
  for (const name of outputs) if (gateRecord.outputs[name] !== sha256(read(name))) stop(`${name} is not the file the gate record names`);
  for (const key of ["df50", "df39", "norms50", "norms39"] as const) {
    const pin = expected.pins[key];
    const got = gateRecord.inputs[key];
    if (got.name !== pin.NAME || got.bytes !== pin.BYTES || got.md5 !== pin.MD5 || got.sha256 !== pin.SHA256) {
      stop(`the gate record's input ${key} is not the pinned file`);
    }
  }
  for (const key of ["norms50", "norms39"] as const) {
    if (sha256(read(expected.pins[key].NAME)) !== expected.pins[key].SHA256) stop(`${expected.pins[key].NAME} is not the pinned file`);
  }
  if (gateRecord.codeHash !== expected.codeHash()) stop("the gate record's codeHash is not the current extract code");

  return { rows, scoreCounts, sampleTotals, gateRecord, linkageGate, smallestCell, singles };
}
