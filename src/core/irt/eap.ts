import { logP, logQ } from "./model.ts";
import type { QuadratureConfig, ScoredResponse } from "./types.ts";

export interface Estimate {
  /** Posterior mean (EAP). */
  theta: number;
  /** Posterior standard deviation. */
  se: number;
  /** Lower bound of the approx. 95% interval, clamped to the grid. */
  lo: number;
  /** Upper bound of the approx. 95% interval, clamped to the grid. */
  hi: number;
}

/** Normal quantile used for every approx. 95% interval. */
export const Z_95 = 1.96;

/**
 * Equally spaced quadrature nodes from `min` to `max`. Each node is computed
 * as a weighted mean of the ends, so a symmetric range gives exactly mirrored
 * nodes.
 */
export function makeGrid(quadrature: QuadratureConfig["quadrature"]): number[] {
  const { min, max, points } = quadrature;
  if (!Number.isInteger(points) || points < 2 || !(min < max)) {
    throw new RangeError("invalid quadrature");
  }
  const n = points - 1;
  const grid: number[] = [];
  for (let i = 0; i <= n; i++) {
    grid.push((min * (n - i) + max * i) / n);
  }
  return grid;
}

function byItemId(x: ScoredResponse, y: ScoredResponse): number {
  if (x.itemId < y.itemId) return -1;
  if (x.itemId > y.itemId) return 1;
  return 0;
}

/**
 * Log-likelihood of `responses` at each node of `grid`, without any prior.
 * Responses are summed in item-id order so the result does not depend on
 * administration order. No responses give a flat (all-zero) likelihood.
 */
export function logLikelihood(grid: readonly number[], responses: readonly ScoredResponse[]): number[] {
  const sorted = [...responses].sort(byItemId);
  return grid.map((theta) => {
    let sum = 0;
    for (const r of sorted) {
      sum += r.correct ? logP(theta, r.a, r.b, r.c) : logQ(theta, r.a, r.b, r.c);
    }
    return sum;
  });
}

/** Normalised posterior weights on `grid`: the likelihood times an N(0, 1) prior. */
export function posterior(grid: readonly number[], responses: readonly ScoredResponse[]): number[] {
  const likelihood = logLikelihood(grid, responses);
  const logWeights = grid.map((theta, i) => (likelihood[i] ?? 0) - 0.5 * theta * theta);
  const peak = Math.max(...logWeights);
  const weights = logWeights.map((lw) => Math.exp(lw - peak));
  const total = weights.reduce((acc, w) => acc + w, 0);
  return weights.map((w) => w / total);
}

/** EAP estimate, posterior SD and the clamped approx. 95% interval. */
export function estimateEap(grid: readonly number[], responses: readonly ScoredResponse[]): Estimate {
  const weights = posterior(grid, responses);
  let mean = 0;
  for (let i = 0; i < grid.length; i++) {
    mean += (weights[i] ?? 0) * (grid[i] ?? 0);
  }
  let variance = 0;
  for (let i = 0; i < grid.length; i++) {
    const d = (grid[i] ?? 0) - mean;
    variance += (weights[i] ?? 0) * d * d;
  }
  const se = Math.sqrt(variance);
  const gridMin = grid[0] ?? -Infinity;
  const gridMax = grid[grid.length - 1] ?? Infinity;
  return {
    theta: mean,
    se,
    lo: Math.max(gridMin, mean - Z_95 * se),
    hi: Math.min(gridMax, mean + Z_95 * se),
  };
}
