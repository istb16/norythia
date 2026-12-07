import { eapFromScores, makeTotalsEap } from "../../src/core/symmetry-span/eap.ts";
import type { SetSizeItem } from "../../src/core/symmetry-span/gpcm.ts";
import { readSheet, type Sheet } from "../norms/xlsx.ts";
import type { Person, Session } from "./dataset.ts";
import { BOOTSTRAP, CORRELATION, LINK, MODEL, SEEDS } from "./rule.ts";
import { resampleIndices } from "./tasks.ts";

/**
 * The report-only correlations of the symmetry span task (#13). Item
 * parameters and `categoryOf` are fixed at the online estimates; each person's
 * score is the uncorrected EAP θ (N(0, 1) prior on the pre-registered grid).
 * Each correlation is Pearson's, with a percentile interval of level
 * `CORRELATION.INTERVAL_LEVEL` from person resamples. None of these values
 * changes a condition or a data file.
 */

export const QUADRATURE = Object.freeze({ min: MODEL.GRID_MIN, max: MODEL.GRID_MAX, points: MODEL.GRID_POINTS });

export const LINK_URL = new URL(`../../docs/reference/datasets/${LINK.DATASET}/${LINK.FILE}`, import.meta.url);

/** The uncorrected EAP θ of each person. */
export function personEaps(items: readonly SetSizeItem[], persons: readonly Person[]): Map<string, number> {
  const engine = makeTotalsEap(items, QUADRATURE);
  return new Map(persons.map((p) => [p.subjectid, eapFromScores(items, p.trials.map((t) => ({ setSize: t.setSize, score: t.scoreCumulative })), QUADRATURE, engine)]));
}

export function pearson(x: readonly number[], y: readonly number[]): number {
  const n = x.length;
  if (n !== y.length || n < 2) throw new Error("Pearson needs two lists of the same length, at least 2");
  const mx = x.reduce((s, v) => s + v, 0) / n;
  const my = y.reduce((s, v) => s + v, 0) / n;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < n; i++) {
    const dx = (x[i] as number) - mx;
    const dy = (y[i] as number) - my;
    sxy += dx * dy;
    sxx += dx * dx;
    syy += dy * dy;
  }
  return sxy / Math.sqrt(sxx * syy);
}

/** Lower and upper percentile points: with t = floor(tail·B) on the sorted values, sorted[t] and sorted[B − 1 − t]. */
export function percentileInterval(values: readonly number[], level: number = CORRELATION.INTERVAL_LEVEL): { lo: number; hi: number } {
  const sorted = Float64Array.from(values).sort();
  const t = Math.floor(((1 - level) / 2) * sorted.length);
  return { lo: sorted[t] as number, hi: sorted[sorted.length - 1 - t] as number };
}

export interface Correlation {
  n: number;
  r: number;
  lo: number;
  hi: number;
  /** Resamples whose correlation was not defined (a list without variance); left out of the interval. */
  undefinedResamples: number;
}

/** The correlation of paired values and its percentile interval from `replications` resamples salted `prefix + b`. */
export function correlationWithInterval(x: readonly number[], y: readonly number[], prefix: string, replications: number): Correlation {
  const r = pearson(x, y);
  const values: number[] = [];
  for (let b = 0; b < replications; b++) {
    const idx = resampleIndices(x.length, `${prefix}${b}`);
    const v = pearson(
      idx.map((i) => x[i] as number),
      idx.map((i) => y[i] as number),
    );
    if (Number.isFinite(v)) values.push(v);
  }
  return { n: x.length, r, ...percentileInterval(values), undefinedResamples: replications - values.length };
}

/** Pairs the ids present in both maps, in the order of `first`. */
export function paired(first: ReadonlyMap<string, number>, second: ReadonlyMap<string, number>): { ids: string[]; x: number[]; y: number[] } {
  const ids = [...first.keys()].filter((id) => second.has(id));
  return { ids, x: ids.map((id) => first.get(id) as number), y: ids.map((id) => second.get(id) as number) };
}

/** Test–retest (L1–L2) and online–L1, over ids selected in both sessions of each pair. */
export function retestCorrelations(items: readonly SetSizeItem[], selected: readonly Person[]): { retest: Correlation; onlineLab: Correlation } {
  const of = (s: Session) => personEaps(items, selected.filter((p) => p.session === s));
  const online = of("online");
  const l1 = of("L1");
  const l2 = of("L2");
  const a = paired(l1, l2);
  const b = paired(online, l1);
  return {
    retest: correlationWithInterval(a.x, a.y, SEEDS.RETEST, BOOTSTRAP.RETEST_REPLICATIONS),
    onlineLab: correlationWithInterval(b.x, b.y, SEEDS.ONLINE_LAB, BOOTSTRAP.ONLINE_LAB_REPLICATIONS),
  };
}

/** A column of the ds-002 summary sheet by its header in row 1, as id → number (empty and non-numeric cells left out). */
export function linkColumn(sheet: Sheet, header: string): Map<string, number> {
  const col = (name: string) => {
    const found = [...sheet].filter(([ref, v]) => /^[A-Z]+1$/.test(ref) && v === name);
    if (found.length !== 1) throw new Error(`ds-002: ${found.length} columns are headed ${JSON.stringify(name)}`);
    return (found[0] as [string, string])[0].replace(/1$/, "");
  };
  const idCol = col(LINK.ID_HEADER);
  const valueCol = col(header);
  const out = new Map<string, number>();
  const rows = new Set([...sheet.keys()].map((ref) => Number(/[0-9]+$/.exec(ref)?.[0])));
  for (const row of [...rows].sort((x, y) => x - y)) {
    if (row === 1) continue;
    const id = sheet.get(`${idCol}${row}`);
    const value = sheet.get(`${valueCol}${row}`);
    if (id === undefined || value === undefined || value.trim() === "" || !Number.isFinite(Number(value))) continue;
    out.set(String(Number(id)), Number(value));
  }
  return out;
}

export function readLinkSheet(url: URL = LINK_URL): Sheet {
  return readSheet(url, LINK.SHEET);
}

/** The online EAP θ against the OSPAN partial score of ds-002, linked by id. */
export function ospanCorrelation(items: readonly SetSizeItem[], onlineSelected: readonly Person[], sheet: Sheet): Correlation {
  const { x, y } = paired(personEaps(items, onlineSelected), linkColumn(sheet, LINK.OSPAN_PARTIAL_HEADER));
  return correlationWithInterval(x, y, SEEDS.OSPAN, BOOTSTRAP.OSPAN_REPLICATIONS);
}

/** The sum of each selected person's 12 scores against the SymSPAN partial score of ds-002. */
export function consistency(onlineSelected: readonly Person[], sheet: Sheet): { linked: number; equal: number; different: number; missing: number; maxAbsDifference: number } {
  const ds002 = linkColumn(sheet, LINK.SYMSPAN_PARTIAL_HEADER);
  let equal = 0;
  let different = 0;
  let missing = 0;
  let maxAbsDifference = 0;
  for (const p of onlineSelected) {
    const v = ds002.get(p.subjectid);
    if (v === undefined) {
      missing++;
      continue;
    }
    const sum = p.trials.reduce((s, t) => s + t.scoreCumulative, 0);
    if (sum === v) equal++;
    else different++;
    maxAbsDifference = Math.max(maxAbsDifference, Math.abs(sum - v));
  }
  return { linked: equal + different, equal, different, missing, maxAbsDifference };
}
