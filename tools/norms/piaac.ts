import { readFileSync } from "node:fs";

/**
 * Aggregates of the PIAAC Cycle 2 (2023) public-use files for Japan and the
 * United States (ds-006). The raw files are not stored in the repository;
 * `piaac-cli.ts` reads them from paths given on the command line and writes
 * only the aggregates below. See `NOTICE.md` in ds-006 for source and terms.
 */
export const DATASET_DIR = new URL("../../docs/reference/datasets/ds-006/", import.meta.url);
export const DATASET_ID = "ds-006";
export const AGGREGATES_FILE = "piaac-aggregates.json";

export const PV_COUNT = 10;
export const POPULATION = { ageMin: 16, ageMax: 65 } as const;

export const DOMAINS = [
  { id: "literacy", pv: "PVLIT" },
  { id: "numeracy", pv: "PVNUM" },
  { id: "adaptiveProblemSolving", pv: "PVAPS" },
] as const;
export type DomainId = (typeof DOMAINS)[number]["id"];

export interface AgeBand {
  id: string;
  /** `AGEG10LFS` code as written in the file. */
  code: string;
  ageMin: number;
  ageMax: number;
}

/**
 * `AGEG10LFS` codes of the public-use files. The PIAAC target population is
 * 16–65, so the first band starts at 16 and the last ends at 65. Any other
 * code (including a missing value) is an error.
 */
export const AGE_BANDS: readonly AgeBand[] = [
  { id: "16-24", code: "1", ageMin: 16, ageMax: 24 },
  { id: "25-34", code: "2", ageMin: 25, ageMax: 34 },
  { id: "35-44", code: "3", ageMin: 35, ageMax: 44 },
  { id: "45-54", code: "4", ageMin: 45, ageMax: 54 },
  { id: "55-65", code: "5", ageMin: 55, ageMax: 65 },
];

export const AGE_COLUMN = "AGEG10LFS";
export const WEIGHT_PREFIX = "SPFWT";

export type Cell = string | null;

export interface PufTable {
  columns: string[];
  rows: Cell[][];
}

/** `.n`, `.v` and similar codes of the public-use files mark a missing value. */
const MISSING = /^\.[a-z]?$/i;

function splitRecords(text: string): string[][] {
  const records: string[][] = [];
  let record: string[] = [];
  let field = "";
  let quoted = false;
  let i = 0;
  while (i < text.length) {
    const ch = text[i] as string;
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        quoted = false;
      } else {
        field += ch;
      }
      i += 1;
      continue;
    }
    if (ch === '"') {
      quoted = true;
    } else if (ch === ";") {
      record.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i += 1;
      record.push(field);
      if (record.length > 1 || record[0] !== "") records.push(record);
      record = [];
      field = "";
    } else {
      field += ch;
    }
    i += 1;
  }
  if (quoted) throw new Error("unterminated quoted field");
  if (field !== "" || record.length > 0) {
    record.push(field);
    records.push(record);
  }
  return records;
}

/**
 * Parses a `;`-separated public-use file with quoted fields. Empty fields and
 * `.n`-style codes become `null`. With `keep`, only those columns are kept
 * (each must exist), in the order given.
 */
export function parsePuf(text: string, keep?: readonly string[]): PufTable {
  const [header, ...records] = splitRecords(text.replace(/^\u{FEFF}/u, ""));
  if (!header) throw new Error("empty file");
  const positions = new Map(header.map((c, i) => [c, i]));
  if (positions.size !== header.length) throw new Error("duplicate column names");
  const columns = keep ? [...keep] : header;
  const picks = columns.map((c) => {
    const at = positions.get(c);
    if (at === undefined) throw new Error(`missing column ${c}`);
    return at;
  });
  const rows = records.map((record, r) => {
    if (record.length !== header.length) {
      throw new Error(`row ${r + 2}: ${record.length} fields, expected ${header.length}`);
    }
    return picks.map((at) => {
      const value = (record[at] as string).trim();
      return value === "" || MISSING.test(value) ? null : value;
    });
  });
  return { columns, rows };
}

function columnIndex(table: PufTable, name: string): number {
  const at = table.columns.indexOf(name);
  if (at < 0) throw new Error(`missing column ${name}`);
  return at;
}

function constant(table: PufTable, name: string): string {
  const at = columnIndex(table, name);
  const values = new Set(table.rows.map((row) => row[at]));
  if (values.size !== 1) throw new Error(`${name} is not constant: ${[...values].join(", ")}`);
  const [value] = values;
  if (value === null || value === undefined) throw new Error(`${name} is missing`);
  return value;
}

export interface ReplicateDesign {
  method: "FAY";
  /** `VENREPS`: replicate weights 1..replicates are used, the rest ignored. */
  replicates: number;
  /** `VEFAYFAC`: Fay's k. */
  fayFactor: number;
}

/** Reads and checks `VEMETHOD`, `VENREPS` and `VEFAYFAC` (constant within the file). */
export function replicateDesign(table: PufTable): ReplicateDesign {
  const method = constant(table, "VEMETHOD");
  if (method !== "FAY") throw new Error(`VEMETHOD ${method} is not FAY`);
  const replicates = Number(constant(table, "VENREPS"));
  if (!Number.isInteger(replicates) || replicates < 2) throw new Error(`VENREPS ${replicates}`);
  const fayFactor = Number(constant(table, "VEFAYFAC"));
  if (!(fayFactor > 0 && fayFactor < 1)) throw new Error(`VEFAYFAC ${fayFactor}`);
  for (let r = 0; r <= replicates; r += 1) columnIndex(table, `${WEIGHT_PREFIX}${r}`);
  return { method, replicates, fayFactor };
}

export interface Moments {
  mean: number;
  /** Population form: √(Σw(x − mean)² / Σw). */
  sd: number;
  n: number;
  weightSum: number;
}

/** Weighted mean and SD of `values` over `rows` (all rows when omitted). */
export function weightedMoments(
  values: ArrayLike<number>,
  weights: ArrayLike<number>,
  rows?: ArrayLike<number>,
): Moments {
  const n = rows ? rows.length : values.length;
  const at = (k: number) => (rows ? (rows[k] as number) : k);
  let weightSum = 0;
  let total = 0;
  for (let k = 0; k < n; k += 1) {
    const i = at(k);
    weightSum += weights[i] as number;
    total += (weights[i] as number) * (values[i] as number);
  }
  if (!(weightSum > 0)) throw new Error("weights sum to zero");
  const mean = total / weightSum;
  let squares = 0;
  for (let k = 0; k < n; k += 1) {
    const i = at(k);
    const dx = (values[i] as number) - mean;
    squares += (weights[i] as number) * dx * dx;
  }
  return { mean, sd: Math.sqrt(squares / weightSum), n, weightSum };
}

export type Matrix = number[][];

/**
 * Fay's balanced repeated replication covariance:
 * Σ_r (est_r − est)(est_r − est)ᵀ / (G (1 − k)²), with G = `design.replicates`.
 */
export function fayCovariance(replicates: number[][], full: number[], design: ReplicateDesign): Matrix {
  if (replicates.length !== design.replicates) {
    throw new Error(`${replicates.length} replicate estimates, design has ${design.replicates}`);
  }
  const p = full.length;
  const cov = Array.from({ length: p }, () => new Array<number>(p).fill(0));
  const scale = 1 / (design.replicates * (1 - design.fayFactor) ** 2);
  for (const est of replicates) {
    if (est.length !== p) throw new Error("replicate estimate length differs");
    for (let i = 0; i < p; i += 1) {
      const di = (est[i] as number) - (full[i] as number);
      const rowI = cov[i] as number[];
      for (let j = 0; j < p; j += 1) rowI[j] = (rowI[j] as number) + di * ((est[j] as number) - (full[j] as number)) * scale;
    }
  }
  return cov;
}

export function meanVector(vectors: number[][]): number[] {
  const first = vectors[0];
  if (!first) throw new Error("no vectors");
  return first.map((_, i) => vectors.reduce((s, v) => s + (v[i] as number), 0) / vectors.length);
}

/** Sample covariance (denominator n − 1) of a set of vectors. */
export function sampleCovariance(vectors: number[][]): Matrix {
  if (vectors.length < 2) throw new Error("need at least two vectors");
  const mean = meanVector(vectors);
  return mean.map((mi, i) =>
    mean.map(
      (mj, j) =>
        vectors.reduce((s, v) => s + ((v[i] as number) - mi) * ((v[j] as number) - mj), 0) /
        (vectors.length - 1),
    ),
  );
}

export function addMatrices(a: Matrix, b: Matrix, scaleB = 1): Matrix {
  return a.map((row, i) => row.map((x, j) => x + scaleB * ((b[i] as number[])[j] as number)));
}

export interface PvEstimate {
  estimate: number[];
  samplingCovariance: Matrix;
}

export interface CombinedEstimate {
  estimate: number[];
  /** Mean of the per-PV sampling covariances (U). */
  sampling: Matrix;
  /** Covariance of the per-PV estimates across PVs (B, denominator M − 1). */
  imputation: Matrix;
  /** U + (1 + 1/M) B. */
  total: Matrix;
}

/** Rubin's rules over the plausible values. */
export function combinePlausibleValues(perPv: PvEstimate[]): CombinedEstimate {
  const m = perPv.length;
  if (m < 2) throw new Error("need at least two plausible values");
  const estimate = meanVector(perPv.map((e) => e.estimate));
  const sampling = perPv
    .map((e) => e.samplingCovariance)
    .reduce((acc, c) => addMatrices(acc, c))
    .map((row) => row.map((x) => x / m));
  const imputation = sampleCovariance(perPv.map((e) => e.estimate));
  return { estimate, sampling, imputation, total: addMatrices(sampling, imputation, 1 + 1 / m) };
}

/** One country's file reduced to what the aggregates need. */
export interface CountrySample {
  design: ReplicateDesign;
  /** Row indices per age band, in `bands` order. */
  bandRows: Int32Array[];
  /** Weights 0..replicates (0 is the full-sample weight). */
  weights: Float64Array[];
  /** Plausible values per domain, PV 1..M at index 0..M − 1. */
  pv: Record<DomainId, Float64Array[]>;
}

export function pufColumns(maxReplicates = 80): string[] {
  return [
    AGE_COLUMN,
    "VEMETHOD",
    "VENREPS",
    "VEFAYFAC",
    ...Array.from({ length: maxReplicates + 1 }, (_, r) => `${WEIGHT_PREFIX}${r}`),
    ...DOMAINS.flatMap((d) => Array.from({ length: PV_COUNT }, (_, p) => `${d.pv}${p + 1}`)),
  ];
}

function numericColumn(table: PufTable, name: string, rows: Int32Array): Float64Array {
  const at = columnIndex(table, name);
  const out = new Float64Array(rows.length);
  rows.forEach((i, k) => {
    const raw = (table.rows[i] as Cell[])[at];
    const value = raw === null || raw === undefined ? Number.NaN : Number(raw);
    if (!Number.isFinite(value)) throw new Error(`${name}: not a number in row ${i + 2}`);
    out[k] = value;
  });
  return out;
}

/**
 * Keeps the rows whose `AGEG10LFS` band lies within 16–65 and re-indexes them.
 * A code that is not in `bands` throws; bands outside 16–65 are dropped.
 */
export function countrySample(table: PufTable, bands: readonly AgeBand[] = AGE_BANDS): CountrySample {
  const design = replicateDesign(table);
  const ageAt = columnIndex(table, AGE_COLUMN);
  const byCode = new Map(bands.map((b) => [b.code, b]));
  const kept = bands.filter((b) => b.ageMin >= POPULATION.ageMin && b.ageMax <= POPULATION.ageMax);
  const keptIndex = new Map(kept.map((b, i) => [b.code, i]));
  const rows: number[] = [];
  const band: number[] = [];
  table.rows.forEach((row, i) => {
    const code = row[ageAt] ?? null;
    if (code === null || !byCode.has(code)) throw new Error(`${AGE_COLUMN}: unknown code ${code} in row ${i + 2}`);
    const k = keptIndex.get(code);
    if (k === undefined) return;
    rows.push(i);
    band.push(k);
  });
  const all = Int32Array.from(rows);
  const bandRows = kept.map((_, k) => Int32Array.from(band.flatMap((b, j) => (b === k ? [j] : []))));
  bandRows.forEach((r, k) => {
    if (r.length === 0) throw new Error(`no rows in band ${kept[k]?.id}`);
  });
  const weights = Array.from({ length: design.replicates + 1 }, (_, r) =>
    numericColumn(table, `${WEIGHT_PREFIX}${r}`, all),
  );
  const pv = Object.fromEntries(
    DOMAINS.map((d) => [d.id, Array.from({ length: PV_COUNT }, (_, p) => numericColumn(table, `${d.pv}${p + 1}`, all))]),
  ) as Record<DomainId, Float64Array[]>;
  return { design, bandRows, weights, pv };
}

export interface GroupMoments {
  overall: Moments;
  bands: Moments[];
}

export function groupMoments(sample: CountrySample, domain: DomainId, pv: number, weight = 0): GroupMoments {
  const values = sample.pv[domain][pv];
  const w = sample.weights[weight];
  if (!values || !w) throw new Error(`no PV ${pv + 1} or weight ${weight}`);
  return {
    overall: weightedMoments(values, w),
    bands: sample.bandRows.map((rows) => weightedMoments(values, w, rows)),
  };
}

/** Labels of the entries of `domainVector`, in order. */
export function vectorLabels(bands: readonly AgeBand[] = AGE_BANDS): string[] {
  return ["gap", "sdRatio", ...bands.map((b) => `bandOffset:${b.id}`), ...bands.map((b) => `bandSdRatio:${b.id}`)];
}

/**
 * v_d for one domain and plausible value (0-based) under the given weight
 * indices: g = (m_JP − m_US)/s_US, r = s_JP/s_US, then (m_a − m_JP)/s_JP for
 * each Japanese band a, then s_a/s_JP for each band.
 */
export function domainVector(
  jp: CountrySample,
  us: CountrySample,
  domain: DomainId,
  pv: number,
  weights: { jp: number; us: number } = { jp: 0, us: 0 },
): number[] {
  const j = groupMoments(jp, domain, pv, weights.jp);
  const u = weightedMoments(us.pv[domain][pv] as Float64Array, us.weights[weights.us] as Float64Array);
  const m = j.overall.mean;
  const s = j.overall.sd;
  return [
    (m - u.mean) / u.sd,
    s / u.sd,
    ...j.bands.map((b) => (b.mean - m) / s),
    ...j.bands.map((b) => b.sd / s),
  ];
}

const average = (vectors: number[][]) => meanVector(vectors);

/**
 * Point estimates and covariances of the domain vectors and their mean v̄.
 * For each PV the sampling covariance of v̄ is the Japanese replicate term
 * (US at full weight) plus the US replicate term (Japan at full weight);
 * PVs are paired by index across domains.
 */
export function bridgeStatistics(jp: CountrySample, us: CountrySample) {
  const perDomain = new Map<DomainId, PvEstimate[]>(DOMAINS.map((d) => [d.id, []]));
  const centrePerPv: PvEstimate[] = [];
  for (let p = 0; p < PV_COUNT; p += 1) {
    const setting = (w: { jp: number; us: number }) => DOMAINS.map((d) => domainVector(jp, us, d.id, p, w));
    const full = setting({ jp: 0, us: 0 });
    const jpReps = Array.from({ length: jp.design.replicates }, (_, r) => setting({ jp: r + 1, us: 0 }));
    const usReps = Array.from({ length: us.design.replicates }, (_, r) => setting({ jp: 0, us: r + 1 }));
    const covOf = (pick: (vs: number[][]) => number[]) =>
      addMatrices(
        fayCovariance(jpReps.map(pick), pick(full), jp.design),
        fayCovariance(usReps.map(pick), pick(full), us.design),
      );
    DOMAINS.forEach((d, k) => {
      const pick = (vs: number[][]) => vs[k] as number[];
      perDomain.get(d.id)?.push({ estimate: pick(full), samplingCovariance: covOf(pick) });
    });
    centrePerPv.push({ estimate: average(full), samplingCovariance: covOf(average) });
  }
  const domains = DOMAINS.map((d) => ({ id: d.id, ...combinePlausibleValues(perDomain.get(d.id) ?? []) }));
  const centre = combinePlausibleValues(centrePerPv);
  return {
    domains,
    centre,
    domainCovariance: sampleCovariance(domains.map((d) => d.estimate)),
  };
}

/** Moments averaged over the plausible values, full-sample weights. */
export function describe(sample: CountrySample, domain: DomainId, bands: readonly AgeBand[] = AGE_BANDS) {
  const perPv = Array.from({ length: PV_COUNT }, (_, p) => groupMoments(sample, domain, p));
  const avg = (pick: (g: GroupMoments) => Moments) => {
    const ms = perPv.map(pick);
    const first = ms[0] as Moments;
    return {
      mean: ms.reduce((s, m) => s + m.mean, 0) / ms.length,
      sd: ms.reduce((s, m) => s + m.sd, 0) / ms.length,
      n: first.n,
      weightSum: first.weightSum,
    };
  };
  return {
    overall: avg((g) => g.overall),
    ageGroups: bands.map((b, k) => ({ id: b.id, ...avg((g) => g.bands[k] as Moments) })),
  };
}

const sig = (x: number) => Number(x.toPrecision(6)) + 0;
const roundVector = (v: number[]) => v.map(sig);
const roundMatrix = (m: Matrix) => m.map(roundVector);
const roundMoments = (m: Moments) => ({ mean: sig(m.mean), sd: sig(m.sd), n: m.n, weightSum: sig(m.weightSum) });

export interface SourceFile {
  country: "JP" | "US";
  file: string;
  url: string;
  fileDate: string;
}

export const SOURCE_FILES: readonly SourceFile[] = [
  {
    country: "JP",
    file: "prgjpnp2.csv",
    url: "https://webfs.oecd.org/piaac/cy2-puf-data/CSV/prgjpnp2.csv",
    fileDate: "2024-12-12",
  },
  {
    country: "US",
    file: "prgusap2.csv",
    url: "https://webfs.oecd.org/piaac/cy2-puf-data/CSV/prgusap2.csv",
    fileDate: "2024-12-12",
  },
];
export const RETRIEVED = "2026-11-30";

/** The content of `piaac-aggregates.json`. Numbers keep 6 significant digits. */
export function aggregate(jp: CountrySample, us: CountrySample) {
  const stats = bridgeStatistics(jp, us);
  const country = (sample: CountrySample) => ({
    design: sample.design,
    respondents: sample.weights[0]?.length ?? 0,
    domains: DOMAINS.map((d) => {
      const m = describe(sample, d.id);
      return {
        id: d.id,
        overall: roundMoments(m.overall),
        ageGroups: m.ageGroups.map((g) => ({ id: g.id, ...roundMoments(g) })),
      };
    }),
  });
  const se = (c: Matrix) => c.map((row, i) => sig(Math.sqrt(row[i] as number)));
  return {
    dataset: DATASET_ID,
    survey: "PIAAC Cycle 2",
    year: 2023,
    retrieved: RETRIEVED,
    sources: SOURCE_FILES,
    population: { ...POPULATION, ageColumn: AGE_COLUMN },
    plausibleValues: PV_COUNT,
    ageGroups: AGE_BANDS,
    countries: { JP: country(jp), US: country(us) },
    statistics: vectorLabels(),
    domains: stats.domains.map((d) => ({ id: d.id, vector: roundVector(d.estimate), se: se(d.total) })),
    centre: roundVector(stats.centre.estimate),
    domainCovariance: roundMatrix(stats.domainCovariance),
    samplingCovariance: roundMatrix(stats.centre.total),
  };
}

export type Aggregates = ReturnType<typeof aggregate>;

export function toJson(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

export function readAggregates(): Aggregates {
  return JSON.parse(readFileSync(new URL(AGGREGATES_FILE, DATASET_DIR), "utf8")) as Aggregates;
}

/** The fenced attribution block of `NOTICE.md`, verbatim. */
export function attributionNotice(): string {
  const text = readFileSync(new URL("NOTICE.md", DATASET_DIR), "utf8").replace(/\r\n/g, "\n");
  const match = /^```\n([\s\S]*?)\n```$/m.exec(text);
  const body = match?.[1];
  if (!body || body.trim() === "") throw new Error("NOTICE.md: attribution block not found");
  return body;
}
