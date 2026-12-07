import { logNormalizer, makeGrid, modelCategory, type SetSizeItem } from "./gpcm.ts";

/**
 * The EAP of θ under N(0, 1) on the pre-registered quadrature grid (#13).
 *
 * With every a_k known and positive, the threshold term of the GPCM
 * likelihood does not involve θ and cancels from the posterior, so the
 * posterior depends only on the per-set-size totals T_k of model categories
 * and the number of trials n_k of each set size:
 *   log p(θ | data) = −θ²/2 + θ Σ_k a_k T_k − Σ_k n_k log Z_k(θ) + const.
 * `eapFromScores` reduces a sitting to these totals and calls
 * `eapFromTotals`, so the app and the exact tables use the same arithmetic.
 */

export interface Quadrature {
  readonly min: number;
  readonly max: number;
  readonly points: number;
}

/** A posterior engine for fixed items and grid: log Z_k(θ_q) computed once. */
export interface TotalsEap {
  readonly grid: readonly number[];
  readonly a: readonly number[];
  /** logZ[j][q] = log Z of item j at node q. */
  readonly logZ: readonly Float64Array[];
}

export function makeTotalsEap(items: readonly Pick<SetSizeItem, "a" | "b">[], quadrature: Quadrature): TotalsEap {
  const grid = makeGrid(quadrature.min, quadrature.max, quadrature.points);
  return {
    grid,
    a: items.map((i) => i.a),
    logZ: items.map((i) => Float64Array.from(grid, (t) => logNormalizer(i.a, i.b, t))),
  };
}

/** Posterior mean and SD of θ from the totals of model categories and the trial counts per item. */
export function posteriorFromTotals(engine: TotalsEap, totals: readonly number[], counts: readonly number[]): { mean: number; sd: number } {
  const { grid, a, logZ } = engine;
  if (totals.length !== a.length || counts.length !== a.length) throw new RangeError("one total and one count per item are needed");
  let s = 0;
  for (let j = 0; j < a.length; j++) s += (a[j] as number) * (totals[j] as number);
  const logW = new Float64Array(grid.length);
  let peak = -Infinity;
  for (let q = 0; q < grid.length; q++) {
    const t = grid[q] as number;
    let l = -0.5 * t * t + t * s;
    for (let j = 0; j < a.length; j++) l -= (counts[j] as number) * ((logZ[j] as Float64Array)[q] as number);
    logW[q] = l;
    if (l > peak) peak = l;
  }
  let total = 0;
  let first = 0;
  let second = 0;
  for (let q = 0; q < grid.length; q++) {
    const t = grid[q] as number;
    const w = Math.exp((logW[q] as number) - peak);
    total += w;
    first += w * t;
    second += w * t * t;
  }
  const mean = first / total;
  return { mean, sd: Math.sqrt(Math.max(0, second / total - mean * mean)) };
}

export function eapFromTotals(engine: TotalsEap, totals: readonly number[], counts: readonly number[]): number {
  return posteriorFromTotals(engine, totals, counts).mean;
}

/** One scored trial: its set size and raw score (0..k). */
export interface ScoredTrial {
  readonly setSize: number;
  readonly score: number;
}

/** Totals of model categories and trial counts per item (in `items` order) of a sitting. */
export function sittingTotals(items: readonly Pick<SetSizeItem, "k" | "categoryOf">[], trials: readonly ScoredTrial[]): { totals: number[]; counts: number[] } {
  const totals = items.map(() => 0);
  const counts = items.map(() => 0);
  for (const t of trials) {
    const j = items.findIndex((i) => i.k === t.setSize);
    if (j < 0) throw new RangeError(`no item for set size ${t.setSize}`);
    totals[j] = (totals[j] as number) + modelCategory(items[j] as SetSizeItem, t.score);
    counts[j] = (counts[j] as number) + 1;
  }
  return { totals, counts };
}

/** The EAP of a sitting's raw scores. */
export function eapFromScores(items: readonly SetSizeItem[], trials: readonly ScoredTrial[], quadrature: Quadrature, engine: TotalsEap = makeTotalsEap(items, quadrature)): number {
  const { totals, counts } = sittingTotals(items, trials);
  return eapFromTotals(engine, totals, counts);
}
