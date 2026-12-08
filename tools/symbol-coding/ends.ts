import { normalCdf, normalQuantile } from "../../src/core/symbol-coding/normal.ts";
import { ENDS, MIN_CELL, ROBUST_SD } from "./rule.ts";

/**
 * Counts per integer score of one group, and the rules of rule.ts that read
 * them: the quantile of the robust SD, the end coding and the end bounds.
 * Nothing here fits a model.
 */
export class Histogram {
  readonly min: number;
  readonly max: number;
  readonly n: number;
  private readonly counts: number[];
  /** cumulative[i] = count of scores ≤ min + i. */
  private readonly cumulative: number[];

  constructor(scores: Iterable<readonly [score: number, count: number]>) {
    const map = new Map<number, number>();
    for (const [s, c] of scores) {
      if (!Number.isInteger(s) || !Number.isInteger(c) || c < 0) throw new Error(`bad cell ${s}: ${c}`);
      if (c > 0) map.set(s, (map.get(s) ?? 0) + c);
    }
    if (map.size === 0) throw new Error("an empty group");
    this.min = Math.min(...map.keys());
    this.max = Math.max(...map.keys());
    this.counts = Array.from({ length: this.max - this.min + 1 }, (_, i) => map.get(this.min + i) ?? 0);
    let run = 0;
    this.cumulative = this.counts.map((c) => (run += c));
    this.n = run;
  }

  static of(scores: readonly number[]): Histogram {
    const map = new Map<number, number>();
    for (const s of scores) map.set(s, (map.get(s) ?? 0) + 1);
    return new Histogram(map);
  }

  at(x: number): number {
    return x < this.min || x > this.max ? 0 : (this.counts[x - this.min] as number);
  }

  atOrBelow(x: number): number {
    if (x < this.min) return 0;
    if (x >= this.max) return this.n;
    return this.cumulative[x - this.min] as number;
  }

  below(x: number): number {
    return this.atOrBelow(x - 1);
  }

  atOrAbove(x: number): number {
    return this.n - this.below(x);
  }

  /** (count below x + half the count at x) / N. */
  midRank(x: number): number {
    return (this.below(x) + this.at(x) / 2) / this.n;
  }

  /** Every score from `min` to `max` with its count, zeros included. */
  cells(): [number, number][] {
    return this.counts.map((c, i) => [this.min + i, c]);
  }
}

/**
 * The quantile of rule.ts (`ROBUST_SD`): x is the smallest score whose
 * cumulative count reaches p·N, and Q = x − 0.5 + (p·N − below(x)) / at(x).
 */
export function quantile(h: Histogram, p: number): { readonly x: number; readonly q: number } {
  if (!(p > 0 && p < 1)) throw new Error(`quantile: p must be in (0, 1), got ${p}`);
  const target = p * h.n;
  for (let x = h.min; x <= h.max; x++) {
    if (h.atOrBelow(x) >= target) return { x, q: x - 0.5 + (target - h.below(x)) / h.at(x) };
  }
  throw new Error("unreachable: the cumulative count reaches N at max");
}

/** The median score of the end coding: the smallest score whose cumulative count reaches N / 2. */
export function medianScore(h: Histogram): number {
  return quantile(h, 0.5).x;
}

export type Ends = { readonly floor: number | null; readonly ceiling: number | null };

const LOW_SHARE = normalCdf(-ENDS.Z);
const HIGH_SHARE = normalCdf(ENDS.Z);

/** Step 1 of the end coding: the ±`ENDS.Z` points by mid-rank share, over the scores min..max. */
export function startEnds(h: Histogram): Ends {
  let floor: number | null = null;
  let ceiling: number | null = null;
  for (let x = h.min; x <= h.max; x++) if (h.midRank(x) <= LOW_SHARE) floor = x;
  for (let x = h.max; x >= h.min; x--) if (h.midRank(x) >= HIGH_SHARE) ceiling = x;
  return { floor, ceiling };
}

const small = (c: number, minCell: number) => c >= 1 && c < minCell;

/**
 * Step 2 of the end coding: widen past small cells. Each side starts from the
 * given end (or from none); it moves to the farthest-in small cell on its side
 * of the median if that is farther in, then one point at a time until the
 * coded cell holds at least `minCell` people. A side with no start and no
 * small cell stays null.
 */
export function widen(h: Histogram, start: Ends, minCell: number = MIN_CELL): Ends {
  const median = medianScore(h);
  let floor = start.floor;
  let ceiling = start.ceiling;
  for (let x = median - 1; x >= h.min; x--) {
    if (small(h.at(x), minCell)) {
      if (floor === null || x > floor) floor = x;
      break;
    }
  }
  for (let x = median + 1; x <= h.max; x++) {
    if (small(h.at(x), minCell)) {
      if (ceiling === null || x < ceiling) ceiling = x;
      break;
    }
  }
  if (floor !== null) while (h.atOrBelow(floor) < minCell && floor < h.max) floor++;
  if (ceiling !== null) while (h.atOrAbove(ceiling) < minCell && ceiling > h.min) ceiling--;
  return { floor, ceiling };
}

/** Steps 1 and 2: the coded ends of a v2 group. */
export function groupEnds(h: Histogram, minCell: number = MIN_CELL): Ends {
  return widen(h, startEnds(h), minCell);
}

/** Step 3: a score at or below the floor is written as the floor, one at or above the ceiling as the ceiling. */
export function codeScore(x: number, ends: { readonly floor: number; readonly ceiling: number }): number {
  if (x <= ends.floor) return ends.floor;
  if (x >= ends.ceiling) return ends.ceiling;
  return x;
}

const scale = 10 ** ENDS.DECIMALS;
const roundUp = (z: number) => Math.ceil(Number((z * scale).toFixed(6))) / scale;
const roundDown = (z: number) => Math.floor(Number((z * scale).toFixed(6))) / scale;

function probit(p: number): number {
  if (p <= 0) return -Infinity;
  if (p >= 1) return Infinity;
  return normalQuantile(p);
}

/**
 * The end bounds: z_low = max(−`ENDS.Z`, Φ⁻¹(share at or below the floor))
 * rounded up, z_high = min(`ENDS.Z`, Φ⁻¹(share below the ceiling)) rounded
 * down, both to `ENDS.DECIMALS`.
 */
export function endBounds(h: Histogram, ends: { readonly floor: number; readonly ceiling: number }): { zLow: number; zHigh: number } {
  return {
    zLow: roundUp(Math.max(-ENDS.Z, probit(h.atOrBelow(ends.floor) / h.n))),
    zHigh: roundDown(Math.min(ENDS.Z, probit(h.below(ends.ceiling) / h.n))),
  };
}

/** The cell of one quantile: the score x of `quantile`, the count below x and the count at x. */
export type QuantileCell = { readonly x: number; readonly below: number; readonly at: number };

/** What the robust SD of a group reads: its size and the cells of its two quantiles (`ROBUST_SD`). */
export type QuantileCells = { readonly n: number; readonly low: QuantileCell; readonly high: QuantileCell };

export function quantileCells(h: Histogram): QuantileCells {
  const cell = (p: number): QuantileCell => {
    const { x } = quantile(h, p);
    return { x, below: h.below(x), at: h.at(x) };
  };
  return { n: h.n, low: cell(ROBUST_SD.LOW), high: cell(ROBUST_SD.HIGH) };
}

/** Whether a cell is the one `quantile` picks for p in a group of n: below < p·n ≤ below + at. */
export function isQuantileCell(n: number, p: number, c: QuantileCell): boolean {
  return Number.isInteger(c.x) && c.at > 0 && c.below >= 0 && c.below < p * n && p * n <= c.below + c.at && c.below + c.at <= n;
}

const fromCell = (n: number, p: number, c: QuantileCell) => c.x - 0.5 + (p * n - c.below) / c.at;

/** The robust SD of rule.ts from a group's quantile cells: S = (Q(`ROBUST_SD.HIGH`) − Q(`ROBUST_SD.LOW`)) / 2. */
export function robustSdFromCells(g: QuantileCells): number {
  if (!isQuantileCell(g.n, ROBUST_SD.LOW, g.low) || !isQuantileCell(g.n, ROBUST_SD.HIGH, g.high)) {
    throw new Error("robustSd: the cells are not the group's quantile cells");
  }
  return (fromCell(g.n, ROBUST_SD.HIGH, g.high) - fromCell(g.n, ROBUST_SD.LOW, g.low)) / 2;
}

/** The robust SD of a group from its counts. */
export function robustSd(h: Histogram): number {
  return robustSdFromCells(quantileCells(h));
}

/**
 * SD_ref of rule.ts (`MODEL.SD_REF`): the within-band spread of v1,
 * √(Σ_b n_b·S_b² / Σ_b n_b), where S_b is the robust SD of v1 in age band b
 * and n_b the band's size.
 */
export function bandPooledRobustSd(bands: readonly QuantileCells[]): number {
  if (bands.length === 0) throw new Error("bandPooledRobustSd: no band");
  let weighted = 0;
  let n = 0;
  for (const b of bands) {
    weighted += b.n * robustSdFromCells(b) ** 2;
    n += b.n;
  }
  return Math.sqrt(weighted / n);
}

export type G8Group = {
  readonly floor: number | null;
  readonly ceiling: number | null;
  readonly zLow: number | null;
  readonly zHigh: number | null;
  readonly lowQuantileCell: number;
  readonly highQuantileCell: number;
  readonly passed: boolean;
};

/**
 * G8 for one group: both ends exist, the cells of both robust-SD quantiles lie
 * strictly between them, and each end bound is at least `ENDS.MIN_END_BOUND`
 * from 0.
 */
export function g8Group(h: Histogram, ends: Ends): G8Group {
  const lowQuantileCell = quantile(h, ROBUST_SD.LOW).x;
  const highQuantileCell = quantile(h, ROBUST_SD.HIGH).x;
  if (ends.floor === null || ends.ceiling === null) {
    return { ...ends, zLow: null, zHigh: null, lowQuantileCell, highQuantileCell, passed: false };
  }
  const { floor, ceiling } = ends;
  const { zLow, zHigh } = endBounds(h, { floor, ceiling });
  const passed =
    floor < lowQuantileCell &&
    highQuantileCell < ceiling &&
    zLow <= -ENDS.MIN_END_BOUND &&
    zHigh >= ENDS.MIN_END_BOUND;
  return { floor, ceiling, zLow, zHigh, lowQuantileCell, highQuantileCell, passed };
}
