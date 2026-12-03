import { makeGrid } from "../irt/eap.ts";
import { logP, logQ } from "../irt/model.ts";
import type { QuadratureConfig } from "../irt/types.ts";

/**
 * Scoring of the number-series task (#13). Every item of an item model has
 * the same 3PL parameters: a = σ_p, b = b_m/σ_p rounded to `decimals`, and
 * the guessing value c, with b_m the model's predicted logit difficulty and
 * σ_p² the person variance of the source model. The EAP is the one of
 * `estimateEap` (`src/core/irt/eap.ts`) with the N(0, 1) prior.
 */
export interface SeriesItemParams {
  a: number;
  b: number;
  c: number;
}

/** The 3PL parameters of an item model with logit difficulty `bLogit`. */
export function seriesItemParams(bLogit: number, personVariance: number, decimals: number, guessing: number): SeriesItemParams {
  const a = Math.sqrt(personVariance);
  const scale = 10 ** decimals;
  return { a, b: Math.round((bLogit / a) * scale) / scale, c: guessing };
}

/**
 * The EAP from the number correct per item model. Since every item of a
 * model has the same parameters, the likelihood depends on the answers only
 * through these counts.
 */
export interface CountScorer {
  grid: Float64Array;
  /** `logP` and `logQ` of model index j at grid node g, at j·G + g. */
  logP: Float64Array;
  logQ: Float64Array;
  models: number;
}

export function makeCountScorer(quadrature: QuadratureConfig["quadrature"], params: readonly SeriesItemParams[]): CountScorer {
  const grid = Float64Array.from(makeGrid(quadrature));
  const g = grid.length;
  const lp = new Float64Array(params.length * g);
  const lq = new Float64Array(params.length * g);
  params.forEach((p, j) => {
    grid.forEach((theta, k) => {
      lp[j * g + k] = logP(theta, p.a, p.b, p.c);
      lq[j * g + k] = logQ(theta, p.a, p.b, p.c);
    });
  });
  return { grid, logP: lp, logQ: lq, models: params.length };
}

/**
 * EAP and posterior SD for `correct[j]` right and `presented[j] − correct[j]`
 * wrong answers to model index j. An unanswered item counts as wrong. Throws
 * a RangeError unless both lists have one integer count per model of the
 * scorer with 0 ≤ correct[j] ≤ presented[j].
 */
export function countEap(scorer: CountScorer, correct: ArrayLike<number>, presented: ArrayLike<number>): { theta: number; se: number } {
  const { grid, logP: lp, logQ: lq, models } = scorer;
  if (correct.length !== models || presented.length !== models) {
    throw new RangeError(`the scorer has ${models} models, the counts ${correct.length} and ${presented.length}`);
  }
  for (let j = 0; j < models; j++) {
    const right = correct[j] as number;
    const shown = presented[j] as number;
    if (!Number.isInteger(right) || !Number.isInteger(shown) || right < 0 || right > shown) {
      throw new RangeError(`model ${j}: ${right} correct of ${shown} presented`);
    }
  }
  const g = grid.length;
  const weights = new Float64Array(g);
  let peak = -Infinity;
  for (let k = 0; k < g; k++) {
    let sum = 0;
    for (let j = 0; j < models; j++) {
      const right = correct[j] ?? 0;
      const wrong = (presented[j] ?? 0) - right;
      if (right > 0) sum += right * (lp[j * g + k] ?? NaN);
      if (wrong > 0) sum += wrong * (lq[j * g + k] ?? NaN);
    }
    const theta = grid[k] ?? NaN;
    const lw = sum - 0.5 * theta * theta;
    weights[k] = lw;
    if (lw > peak) peak = lw;
  }
  let total = 0;
  for (let k = 0; k < g; k++) {
    const w = Math.exp((weights[k] ?? NaN) - peak);
    weights[k] = w;
    total += w;
  }
  let mean = 0;
  for (let k = 0; k < g; k++) mean += ((weights[k] ?? NaN) / total) * (grid[k] ?? NaN);
  let variance = 0;
  for (let k = 0; k < g; k++) {
    const d = (grid[k] ?? NaN) - mean;
    variance += ((weights[k] ?? NaN) / total) * d * d;
  }
  return { theta: mean, se: Math.sqrt(variance) };
}
