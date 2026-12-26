import { existsSync, lstatSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { roundAcceptance } from "../../src/core/symbol-coding/acceptance.ts";
import { difference, eligibleForms, type Mask } from "../../src/core/symbol-coding/glyphs.ts";
import {
  checkSymbolCodingFiles,
  experimental,
  SC_REFERENCE_ID,
  SC_SCHEMA_VERSION,
  SC_SD_REF_SOURCE,
  type ScGlyphs,
  type ScManifest,
  type ScModel,
  type ScScale,
  type ScStatus,
} from "../../src/core/symbol-coding/schemas.ts";
import { read, type NormTable } from "../../src/core/symbol-coding/table.ts";
import { checkH1, HardStop, readCommitted, sha256, type Checked, type Reader } from "./dataset.ts";
import { Histogram, quantileCells, type QuantileCells } from "./ends.ts";
import { codeHash } from "./extract.ts";
import { isOutside } from "./forms-sheet.ts";
import { checkH5, drawGlyphs, drawSalt, GLYPH_GENERATOR_VERSION, glyphEntries, parseReview, REVIEW_URL, reviewSheet, type Review } from "./glyph-draw.ts";
import { checkH4 } from "./interval.ts";
import { buildTable, checkH2, DISPLAY, midRankZ, openShares, roundTable, zRun } from "./norm.ts";
import { assertPrereg, preregCommit } from "./prereg-check.ts";
import { a1FromCellPositions, checkH3, errorModel, groupReliability, type ErrorModel, type GroupReliability } from "./reliability.ts";
import { A2, ACCEPTANCE, conditionMet, DATASET, GLYPH_EXCLUSIONS, H4, METHOD_VERSION, MODEL, PROCEDURE, SCALE } from "./rule.ts";

/**
 * `npm run gen:symbol-coding` (#13): from the committed ds-011 files, the
 * pooled and the six age-band norm tables with their end bounds (H2), the
 * error model (SD_ref, SEM_raw, h) and the raw-score reliabilities (H3), the
 * coverage check (H4), the conditions A1–A3, the glyph draw under the owner's
 * review (H5), and the report-only tables; then the data files under
 * `public/data/symbol-coding/` and the record
 * `tools/symbol-coding/generation-record.json`. The lock is checked first; a
 * hard stop writes nothing. `--preview <file>` draws the glyphs with the
 * first salt not rejected, writes the review sheet to that file (outside the
 * repository) and prints every computed value; it writes nothing else.
 */

/** Version of this task's data files; raise it when the format, the model file or the glyph draw's output changes. */
export const DATA_VERSION = "2026.12.26-1";

/**
 * The three timing and flag constants of the app (Q9), set by the owner on
 * 2026-12-10 inside the frozen bounds of
 * src/core/symbol-coding/acceptance.ts (`CONSTANT_BOUNDS`). Not frozen, and
 * no data stand behind them: `MIN_STEP_MS` (two responses closer than this
 * raise `interrupted`) and `CLOCK_TOLERANCE_MS` (the largest disagreement of
 * the device clock and the page's clock) match the mental rotation task;
 * `ACCURACY_MIN` is the correct share below which `accuracy` is raised.
 */
export const MIN_STEP_MS = 300;
export const CLOCK_TOLERANCE_MS = 2000;
export const ACCURACY_MIN = 0.8;

/**
 * The expected duration shown before the task starts, in whole minutes (not
 * frozen; nothing was measured): about a minute for the start screen and its
 * confirmations, a minute for the nine untimed practice trials, the 90-second
 * block, and the result, rounded up to 5.
 */
export const ESTIMATED_MINUTES = 5;

export const OUT_DIR = new URL("../../public/data/symbol-coding/", import.meta.url);
export const RECORD_URL = new URL("./generation-record.json", import.meta.url);
const GENERATE_URL = new URL(import.meta.url);

export const FILE_NAMES: ScManifest["files"] = {
  glyphs: "glyphs.v1.json",
  model: "model.v1.json",
  scale: "scale.v1.json",
  status: "status.v1.json",
};

const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;

/** Rounds to 4 decimals, half away from zero (the shown and compared precision). */
export const round4 = roundAcceptance;
const both = (value: number) => ({ value, rounded: round4(value) });

// ---------------------------------------------------------------------------
// The computation (H1–H4; no glyphs)

export type Group = {
  readonly name: string;
  readonly hist: Histogram;
  readonly ends: { readonly floor: number; readonly ceiling: number };
  readonly table: NormTable;
  readonly shares: { readonly low: number; readonly high: number };
  readonly cells: QuantileCells;
  readonly reliability: GroupReliability;
};

export type Band = Group & { readonly id: number; readonly ageMin: number; readonly ageMax: number; readonly offered: boolean };

export type A2Result = { readonly value: number; readonly at: number | null; readonly scores: number };

export type Computed = {
  readonly checked: Checked;
  readonly pooled: Group;
  readonly bands: readonly Band[];
  readonly error: ErrorModel;
  readonly a1Known: ReturnType<typeof a1FromCellPositions>;
  readonly h4: { readonly minCoverage: number; readonly at: number };
  readonly a2: A2Result;
  readonly values: { readonly A1: number; readonly A2: number; readonly A3: number };
};

export interface ComputeOptions {
  /** Reads a committed ds-011 file (tests plant faults for H1). */
  read?: Reader;
  /** Replaces a group's table and open-end shares before H2 (tests of H2). */
  mutateTable?: (name: string, table: NormTable, shares: { low: number; high: number }) => { table: NormTable; shares: { low: number; high: number } };
  /** Replaces SD_ref, or h, before H3 and H4 (tests of H3 and H4). */
  mutateError?: (error: ErrorModel) => ErrorModel;
  /** Replaces a condition's value (tests of the miss path). */
  override?: { A1?: number; A2?: number; A3?: number };
}

let committedChecked: Checked | undefined;

/** H1 on the committed files, once per process when the default reader is used. */
function checked(read?: Reader): Checked {
  if (read !== undefined) return checkH1(read);
  committedChecked ??= checkH1(readCommitted);
  return committedChecked;
}

/**
 * A2 of rule.ts: the largest |z_v2(x) − z_v1(x)| over the integer scores
 * strictly between the v2 pooled ends with |z_v2(x)| ≤ `A2.Z_LIMIT` and
 * x < `A2.V1_CAP`, outside both pooled v1 tails. z_v1 is the same table
 * formula over the v1 counts.
 */
export function a2Value(pooled: NormTable, v1: Histogram, tails: { readonly low: number | null; readonly high: number | null }): A2Result {
  const v1z = zRun(v1, v1.min, v1.max);
  const zV1 = (x: number) => (x >= v1.min && x <= v1.max ? (v1z[x - v1.min] as number) : roundTable(midRankZ(v1, x)));
  let value = -Infinity;
  let at: number | null = null;
  let scores = 0;
  for (let x = pooled.floor + 1; x < pooled.ceiling; x++) {
    const z2 = pooled.z[x - pooled.floor - 1] as number;
    if (Math.abs(z2) > A2.Z_LIMIT || x >= A2.V1_CAP) continue;
    if ((tails.low !== null && x <= tails.low) || (tails.high !== null && x >= tails.high)) continue;
    scores++;
    const d = Math.abs(z2 - zV1(x));
    if (!(d <= value)) {
      value = d;
      at = x;
    }
  }
  if (scores === 0) throw new HardStop("H2", "A2 has no score to compare");
  return { value, at, scores };
}

/** Steps H1 to H4 and the condition values; throws `HardStop` at the first stop. */
export function compute(options: ComputeOptions = {}): Computed {
  const c = checked(options.read);
  const mutate = options.mutateTable ?? ((_name, table, shares) => ({ table, shares }));

  const group = (name: string, hist: Histogram, ends: { floor: number; ceiling: number }) => {
    const m = mutate(name, buildTable(hist, ends), openShares(hist, ends));
    checkH2(name, m.table, m.shares);
    return { name, hist, ends, table: m.table, shares: m.shares, cells: quantileCells(hist) };
  };

  // H2: the pooled table from the pooled counts, each band's from its rows.
  const v2 = c.scoreCounts.v2;
  const pooledPart = group("pooled", new Histogram(v2.counts), { floor: v2.floor, ceiling: v2.ceiling });
  const rowsOf = new Map<number, Map<number, number>>();
  for (const r of c.rows) {
    const m = rowsOf.get(r.band) ?? new Map<number, number>();
    m.set(r.score, (m.get(r.score) ?? 0) + 1);
    rowsOf.set(r.band, m);
  }
  const bandParts = c.sampleTotals.v2.bands.map((b) => ({
    ...group(`band ${b.id}`, new Histogram(rowsOf.get(b.id) ?? []), { floor: b.floor, ceiling: b.ceiling }),
    id: b.id,
    ageMin: b.ageMin,
    ageMax: b.ageMax,
  }));

  // H3: the error model and the reliabilities.
  const v1Bands: QuantileCells[] = c.scoreCounts.v1.bands.map((b) => ({ n: b.n, low: b.low, high: b.high }));
  const baseError = errorModel(v1Bands);
  const error = options.mutateError ? options.mutateError(baseError) : baseError;
  const pooledRel = groupReliability(pooledPart.hist, error.semRaw);
  const bandRels = bandParts.map((b) => groupReliability(b.hist, error.semRaw));
  checkH3(error.sdRef, pooledRel, bandRels);

  // H4: coverage of the raw interval.
  const h4 = checkH4(error.semRaw, error.halfWidth);

  const pooled: Group = { ...pooledPart, reliability: pooledRel };
  const bands: Band[] = bandParts.map((b, i) => {
    const reliability = bandRels[i] as GroupReliability;
    return { ...b, reliability, offered: reliability.value > 0 };
  });

  const v1 = c.scoreCounts.v1;
  const a2 = a2Value(pooled.table, new Histogram(v1.counts), { low: v1.low, high: v1.high });
  const o = options.override ?? {};
  const values = {
    A1: o.A1 ?? pooled.reliability.value,
    A2: o.A2 ?? a2.value,
    A3: o.A3 ?? Math.min(...bands.map((b) => b.reliability.value)),
  };
  return { checked: c, pooled, bands, error, a1Known: a1FromCellPositions(v1Bands, pooled.cells), h4, a2, values };
}

// ---------------------------------------------------------------------------
// Report only

/** The smallest value whose cumulative weight reaches p·N (nearest rank over the people). */
export function weightedQuantile(items: readonly { readonly value: number; readonly weight: number }[], p: number): number {
  const sorted = [...items].filter((i) => i.weight > 0).sort((a, b) => a.value - b.value);
  const total = sorted.reduce((s, i) => s + i.weight, 0);
  let run = 0;
  for (const i of sorted) {
    run += i.weight;
    if (run >= p * total) return i.value;
  }
  throw new Error("weightedQuantile: no weight");
}

const widthOf = (table: NormTable, x: number, h: number) => {
  const r = read(table, x, h);
  return r.hi.z - r.lo.z;
};

function widthSummary(g: Group, h: number) {
  const items = g.hist.cells().map(([x, n]) => ({ value: widthOf(g.table, x, h), weight: n }));
  return { median: round4(weightedQuantile(items, 0.5)), p05: round4(weightedQuantile(items, 0.05)), p95: round4(weightedQuantile(items, 0.95)) };
}

function steps(table: NormTable) {
  const d = table.z.slice(1).map((z, i) => z - (table.z[i] as number));
  const sorted = [...d].sort((a, b) => a - b);
  return { min: round4(sorted[0] as number), median: round4(sorted[Math.floor((sorted.length - 1) / 2)] as number), max: round4(sorted.at(-1) as number) };
}

export function report(c: Computed) {
  const h = c.error.halfWidth;
  const t2 = c.checked.sampleTotals.v2;
  const gender = t2.scoreByGender;
  const pooledMean = (gender.f.n * gender.f.mean + gender.m.n * gender.m.mean + gender.missing.n * gender.missing.mean) / t2.n;
  const inSg = (mean: number) => round4((mean - pooledMean) / c.pooled.reliability.robustSd);
  const g4 = c.checked.gateRecord.gates.find((g) => g.id === "G4")?.value as Record<string, { percentilesMatched: number; percentilesCompared: number }>;
  return {
    bands: c.bands.map((b) => {
      const people = b.hist.cells();
      const codedMean = people.reduce((s, [x, n]) => s + x * n, 0) / b.hist.n;
      return { id: b.id, codedMean: round4(codedMean), robustSd: round4(b.reliability.robustSd), reliability: round4(b.reliability.value) };
    }),
    widths: { pooled: widthSummary(c.pooled, h), bands: c.bands.map((b) => ({ id: b.id, ...widthSummary(b, h) })) },
    bandVersusPooled: c.bands.map((b) => {
      let narrower = 0;
      let bothOpen = 0;
      for (const [x, n] of b.hist.cells()) {
        if (widthOf(b.table, x, h) < widthOf(c.pooled.table, x, h)) narrower += n;
        if (read(b.table, x, h).bothOpen) bothOpen += n;
      }
      return { id: b.id, narrowerShare: round4(narrower / b.hist.n), bothOpenShare: round4(bothOpen / b.hist.n) };
    }),
    h4: { minCoverage: round4(c.h4.minCoverage), at: c.h4.at },
    meanDifferenceInSg: {
      pooledMean: round4(pooledMean),
      gender: { f: inSg(gender.f.mean), m: inSg(gender.m.mean), missing: inSg(gender.missing.mean) },
      country: Object.fromEntries(DATASET.COUNTRIES.map((k) => [k, inSg((t2.scoreByCountry as Record<string, { mean: number }>)[k]?.mean as number)])),
    },
    zStep: [c.pooled, ...c.bands].map((g) => ({ group: g.name, ...steps(g.table) })),
    openEnds: [c.pooled, ...c.bands].map((g) => ({ group: g.name, lowShare: round4(g.shares.low), highShare: round4(g.shares.high), zLow: g.table.zLow, zHigh: g.table.zHigh })),
    g4Percentiles: { v2: { matched: g4.v2?.percentilesMatched, compared: g4.v2?.percentilesCompared }, v1: { matched: g4.v1?.percentilesMatched, compared: g4.v1?.percentilesCompared } },
  };
}

// ---------------------------------------------------------------------------
// The files and the record

export interface Generated {
  files: { manifest: ScManifest; glyphs: ScGlyphs; model: ScModel; scale: ScScale; status: ScStatus };
  record: ReturnType<typeof buildRecord>;
}

export function buildStatus(values: Computed["values"]): ScStatus {
  const condition = (id: "A1" | "A2" | "A3") => {
    const value = round4(values[id]);
    return { id, value, threshold: ACCEPTANCE[id].threshold, direction: ACCEPTANCE[id].direction, met: conditionMet({ id, value }) };
  };
  return { schemaVersion: SC_SCHEMA_VERSION, dataVersion: DATA_VERSION, conditions: [condition("A1"), condition("A2"), condition("A3")] };
}

export function buildModel(): ScModel {
  return {
    schemaVersion: SC_SCHEMA_VERSION,
    dataVersion: DATA_VERSION,
    blockSeconds: PROCEDURE.BLOCK_SECONDS,
    practiceTrials: PROCEDURE.PRACTICE_TRIALS,
    maxResponses: PROCEDURE.MAX_RESPONSES,
    estimatedMinutes: ESTIMATED_MINUTES,
    minStepMs: MIN_STEP_MS,
    clockToleranceMs: CLOCK_TOLERANCE_MS,
    conditions: { accuracy: { min: ACCURACY_MIN } },
  };
}

const tableOut = (t: NormTable) => ({ floor: t.floor, ceiling: t.ceiling, zLow: t.zLow, zHigh: t.zHigh, z: [...t.z] });

export function buildScale(c: Computed): ScScale {
  const t2 = c.checked.sampleTotals.v2;
  return {
    schemaVersion: SC_SCHEMA_VERSION,
    dataVersion: DATA_VERSION,
    method: METHOD_VERSION,
    type: "rank-z",
    normed: false,
    norms: {
      status: "estimated",
      scores: { iq: { mean: SCALE.MEAN, sd: SCALE.SD } },
      display: { ...DISPLAY },
      table: tableOut(c.pooled.table),
      error: { published: MODEL.PUBLISHED, sdRef: c.error.sdRef, sdRefSource: SC_SD_REF_SOURCE, semRaw: c.error.semRaw, halfWidth: c.error.halfWidth },
      reliability: { robustSd: c.pooled.reliability.robustSd, value: c.pooled.reliability.value },
      reference: {
        id: SC_REFERENCE_ID,
        n: t2.n,
        women: t2.women,
        men: t2.men,
        genderMissing: t2.genderMissing,
        ageMin: t2.ageMin,
        ageMax: t2.ageMax,
        ageMedian: t2.ageMedian,
        countries: { US: t2.countries.US as number, CA: t2.countries.CA as number, AU: t2.countries.AU as number, NZ: t2.countries.NZ as number },
        dataset: "ds-011",
        allowance: SCALE.ALLOWANCE as 0,
      },
      ageBands: c.bands.map((b) => ({
        id: b.id,
        ageMin: b.ageMin,
        ageMax: b.ageMax,
        n: b.hist.n,
        offered: b.offered,
        table: tableOut(b.table),
        reliability: { robustSd: b.reliability.robustSd, value: b.reliability.value },
      })),
    },
  };
}

export function buildGlyphs(salt: string, masks: readonly Mask[], extra: readonly string[] = []): ScGlyphs {
  return {
    schemaVersion: SC_SCHEMA_VERSION,
    dataVersion: DATA_VERSION,
    generator: { version: GLYPH_GENERATOR_VERSION, salt },
    glyphs: glyphEntries(masks),
    extraSets: extra.map((s) => ({ salt: s, glyphs: glyphEntries(drawGlyphs(s)) })),
  };
}

/** The two hashes PR 3 must leave unchanged: the nine glyphs of the accepted draw, and the norm content of the scale file (without `dataVersion`). */
export function goldenHashes(files: { glyphs: Pick<ScGlyphs, "glyphs">; scale: ScScale }): { glyphs: string; norms: string } {
  const norms: Partial<ScScale> = { ...files.scale };
  delete norms.dataVersion;
  return { glyphs: sha256(JSON.stringify(files.glyphs.glyphs)), norms: sha256(JSON.stringify(norms)) };
}

function inputHashes(read: Reader): Record<string, string> {
  const names = [DATASET.SCORES, DATASET.SCORE_COUNTS, DATASET.SAMPLE_TOTALS, DATASET.GATE_RECORD, DATASET.LINKAGE_GATE, ...DATASET.NORMS];
  return Object.fromEntries(names.map((n) => [`${DATASET.ID}/${n}`, sha256(read(n))]));
}

/** The review file's text with CRLF read as LF, and the review it holds; the record hashes the text. */
export function loadReview(url: URL = REVIEW_URL): { review: Review; text: string } {
  const text = readFileSync(url, "utf8").replace(/\r\n/g, "\n");
  return { review: parseReview(text), text };
}

/**
 * The record. `reviewText` is the review file's text (CRLF read as LF), whose
 * SHA-256 the record holds; a review passed without a file (tests) is hashed
 * as it would be written.
 */
export function buildRecord(c: Computed, files: Omit<Generated["files"], never>, review: Review, read: Reader = readCommitted, reviewText: string = json(review)) {
  const masks = files.glyphs.glyphs.map((g) => g.segments.map((s) => s.join(",")).join(" "));
  const pairs: number[] = [];
  const glyphMasks = drawGlyphs(files.glyphs.generator.salt);
  for (let a = 0; a < glyphMasks.length; a++) for (let b = a + 1; b < glyphMasks.length; b++) pairs.push(difference(glyphMasks[a] as Mask, glyphMasks[b] as Mask));
  const group = (g: Group) => ({
    n: g.hist.n,
    floor: g.table.floor,
    ceiling: g.table.ceiling,
    zLow: g.table.zLow,
    zHigh: g.table.zHigh,
    lowShare: both(g.shares.low),
    highShare: both(g.shares.high),
    robustSd: both(g.reliability.robustSd),
    reliability: both(g.reliability.value),
  });
  return {
    dataVersion: DATA_VERSION,
    methodVersion: METHOD_VERSION,
    prereg: { commit: preregCommit() },
    codeHash: codeHash(GENERATE_URL),
    inputs: { ...inputHashes(read), "tools/symbol-coding/glyph-review.json": sha256(reviewText) },
    outputs: Object.fromEntries(Object.entries(files).map(([k, v]) => [k === "manifest" ? "manifest.json" : FILE_NAMES[k as keyof typeof FILE_NAMES], sha256(json(v))])),
    golden: goldenHashes(files),
    error: {
      published: MODEL.PUBLISHED,
      sdRefSource: SC_SD_REF_SOURCE,
      sdRef: both(c.error.sdRef),
      semRaw: both(c.error.semRaw),
      halfWidth: both(c.error.halfWidth),
    },
    a1KnownBeforehand: {
      sdRefUpper: both(c.a1Known.sdRefUpper),
      sGLower: both(c.a1Known.sGLower),
      rhoGLower: both(c.a1Known.rhoGLower),
      known: c.a1Known.known,
      note: "From the quantile cells' positions alone, visible before any value was computed: SD_ref ≤ sdRefUpper ≤ sGLower ≤ S_G, so ρ_G ≥ published and A1 is met; it is not met by construction of the definition, and it measures no reliability of this task.",
    },
    pooled: group(c.pooled),
    bands: c.bands.map((b) => ({ id: b.id, ageMin: b.ageMin, ageMax: b.ageMax, ...group(b), offered: b.offered })),
    h4: { minCoverage: both(c.h4.minCoverage), at: c.h4.at, threshold: H4.MIN_COVERAGE, max: H4.MAX, step: H4.STEP },
    conditions: files.status.conditions.map((s) => ({ ...s, unrounded: c.values[s.id] })),
    a2: { at: c.a2.at, scores: c.a2.scores },
    glyphs: {
      salt: files.glyphs.generator.salt,
      version: GLYPH_GENERATOR_VERSION,
      eligible: eligibleForms(GLYPH_EXCLUSIONS).length,
      excluded: GLYPH_EXCLUSIONS.length,
      chosen: masks,
      minPairDifference: Math.min(...pairs),
    },
    review: { rejected: review.rejected, accepted: review.accepted, extra: review.extra },
    experimental: experimental(files.status),
    missed: files.status.conditions.filter((s) => !s.met).map((s) => s.id),
    report: report(c),
  };
}

/** Every file and the record for one glyph salt; the files must load as the app will load them. */
export function assemble(c: Computed, salt: string, review: Review, read: Reader = readCommitted, reviewText?: string): Generated {
  const masks = drawGlyphs(salt);
  const status = buildStatus(c.values);
  const manifest: ScManifest = { schemaVersion: SC_SCHEMA_VERSION, dataVersion: DATA_VERSION, provisional: true, files: { ...FILE_NAMES } };
  const files = { manifest, glyphs: buildGlyphs(salt, masks, review.extra), model: buildModel(), scale: buildScale(c), status };
  checkSymbolCodingFiles(files);
  return { files, record: buildRecord(c, files, review, read, reviewText) };
}

export interface GenerateOptions extends ComputeOptions {
  /** The review (tests); the committed file otherwise. */
  review?: Review;
  /** The text of the file `review` was read from, CRLF read as LF (hashed into the record). */
  reviewText?: string;
}

/** Steps H1 to H5 and every file; throws `HardStop` at the first stop. */
export function generate(options: GenerateOptions = {}): Generated {
  const c = compute(options);
  const loaded = options.review === undefined ? loadReview() : { review: options.review, text: options.reviewText };
  const salt = checkH5(loaded.review);
  return assemble(c, salt, loaded.review, options.read, loaded.text);
}

/** The output paths of a run, manifest first, and their texts. */
export function outputs(built: Generated, outDir: URL = OUT_DIR, recordUrl: URL = RECORD_URL): [URL, string][] {
  return [
    ...Object.entries(built.files).map(([key, value]): [URL, string] => [new URL(key === "manifest" ? "manifest.json" : FILE_NAMES[key as keyof typeof FILE_NAMES], outDir), json(value)]),
    [recordUrl, json(built.record)],
  ];
}

/** The lines the preview prints: every computed value, before the owner has accepted a draw. */
export function valueLines(c: Computed, built: Generated): string[] {
  const r = built.record;
  const g = (name: string, x: ReturnType<typeof buildRecord>["pooled"]) =>
    `${name}: n ${x.n}, floor ${x.floor}, ceiling ${x.ceiling}, z_low ${x.zLow}, z_high ${x.zHigh}, S ${x.robustSd.rounded} (${x.robustSd.value}), ρ ${x.reliability.rounded} (${x.reliability.value}), open ends ${x.lowShare.rounded} / ${x.highShare.rounded}`;
  return [
    `SD_ref ${r.error.sdRef.rounded} (${r.error.sdRef.value}); SEM_raw ${r.error.semRaw.rounded} (${r.error.semRaw.value}); h ${r.error.halfWidth.rounded} (${r.error.halfWidth.value})`,
    `A1 known beforehand from the cell positions: SD_ref ≤ ${r.a1KnownBeforehand.sdRefUpper.rounded} ≤ ${r.a1KnownBeforehand.sGLower.rounded} ≤ S_G → ${r.a1KnownBeforehand.known}`,
    g("pooled", r.pooled),
    ...r.bands.map((b) => `${g(`band ${b.id} (${b.ageMin}–${b.ageMax})`, b)}, offered ${b.offered}`),
    `H4 lowest coverage ${r.h4.minCoverage.rounded} (${r.h4.minCoverage.value}) at T = ${r.h4.at}`,
    ...built.files.status.conditions.map((s) => `${s.id}: ${s.value} (${s.direction} ${s.threshold}) → ${s.met ? "met" : "missed"}${s.id === "A2" ? ` at x = ${c.a2.at} over ${c.a2.scores} scores` : ""}`),
    `experimental ${r.experimental}; glyph salt ${r.glyphs.salt}; nearest pair ${r.glyphs.minPairDifference} segments`,
  ];
}

export interface RunGenerateOptions extends GenerateOptions {
  check?: boolean;
  /** Writes the review sheet to this file (outside the repository) and nothing else. */
  preview?: string;
  outDir?: URL;
  recordUrl?: URL;
  reviewUrl?: URL;
  skipLock?: boolean;
  log?: (line: string) => void;
  error?: (line: string) => void;
}

/**
 * Why the review sheet may not be written to `path`, or null. The path itself
 * (not only its folder) must lie outside the repository by real paths, and an
 * existing entry must be a plain file with one link: a symbolic link (even a
 * dangling one) or a hard link could lead the write into the repository.
 */
export function previewRefusal(path: string): string | null {
  if (!isOutside(path)) return `${path} is inside the repository; the review sheet is written outside it only`;
  let stat;
  try {
    stat = lstatSync(path);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
    return `${path} cannot be examined (${(e as Error).message}); the review sheet is written to a plain file outside the repository only`;
  }
  if (stat.isSymbolicLink() || !stat.isFile() || stat.nlink > 1) return `${path} links to another file or is not a plain file; the review sheet is written to a plain file outside the repository only`;
  return null;
}

/** The CLI's steps; returns the exit code. */
export function runGenerate(options: RunGenerateOptions = {}): number {
  const log = options.log ?? console.log;
  const error = options.error ?? console.error;
  const outDir = options.outDir ?? OUT_DIR;
  const recordUrl = options.recordUrl ?? RECORD_URL;
  if (options.preview !== undefined) {
    const refusal = previewRefusal(options.preview);
    if (refusal !== null) {
      error(refusal);
      return 2;
    }
  }
  if (!options.skipLock) assertPrereg();
  try {
    const loaded = options.review === undefined ? loadReview(options.reviewUrl) : { review: options.review, text: options.reviewText };
    const review = loaded.review;
    if (options.preview !== undefined) {
      const c = compute(options);
      const salt = drawSalt(review);
      const built = assemble(c, salt, review, options.read, loaded.text);
      mkdirSync(dirname(options.preview), { recursive: true });
      writeFileSync(options.preview, reviewSheet(salt, drawGlyphs(salt), review));
      log(`wrote the review sheet of salt ${salt} to ${options.preview}; nothing else was written`);
      for (const line of valueLines(c, built)) log(line);
      if (review.accepted !== salt) log(`H5: the draw with salt ${salt} is not accepted yet, so the normal run and --check stop`);
      return 0;
    }
    const built = generate({ ...options, review, ...(loaded.text === undefined ? {} : { reviewText: loaded.text }) });
    const written = outputs(built, outDir, recordUrl);
    if (options.check) {
      const drift: string[] = [];
      for (const [url, text] of written) {
        if (!existsSync(url)) drift.push(`${fileURLToPath(url)} does not exist`);
        else if (readFileSync(url, "utf8").replace(/\r\n/g, "\n") !== text) drift.push(`${fileURLToPath(url)} differs from a regeneration`);
      }
      if (drift.length > 0) {
        for (const line of drift) error(line);
        error("the symbol coding data files do not match a regeneration");
        return 1;
      }
      log("the symbol coding data files and generation record match a regeneration");
      return 0;
    }
    mkdirSync(outDir, { recursive: true });
    for (const [url, text] of written) writeFileSync(url, text);
    log(`wrote ${Object.keys(built.files).length} files to ${fileURLToPath(outDir)} and ${fileURLToPath(recordUrl)}`);
    return 0;
  } catch (e) {
    if (e instanceof HardStop) {
      error(`hard stop ${e.message}`);
      error("nothing was written");
      return 1;
    }
    throw e;
  }
}
