import { categoryProbs } from "../../src/core/symmetry-span/gpcm.ts";
import { HardStop } from "./dataset.ts";
import { GRID, itemParams, logWeights, zeroVarianceBlock, type Responses, type Shape } from "./estimate.ts";
import { DESIGN } from "./rule.ts";

/**
 * The fit statistics of the acceptance conditions A1 and A2 of the mental
 * rotation task (#13), on model categories, and the zero-variance rule.
 *   A1: SRMSR = √(mean over the 6 block pairs of (r_obs − r_model)²), with
 *       r_obs the Pearson correlation in the data and r_model the correlation
 *       the fitted model implies under θ ~ N(0, 1) on the grid.
 *   A2: the largest absolute difference, over s = 0..Σm, between the observed
 *       cumulative distribution of the summed category S = Σ_j category_j and
 *       the one the fitted model implies under θ ~ N(0, 1) on the grid.
 * Both are judged by the parametric bootstrap in `gof.ts`.
 */

/** The weights of N(0, 1) on the grid, normalised. */
function weights(grid: readonly number[]): number[] {
  return Array.from(logWeights(grid), Math.exp);
}

/** H9 on the real data: every block's model category varies among the persons. */
export function checkH9(data: Responses, J: number = DESIGN.CONDITIONS.length): void {
  const j = zeroVarianceBlock(data, J);
  if (j !== null) throw new HardStop("H9", `block ${DESIGN.CONDITIONS[j] ?? j} has one model category for every person`);
}

/** Pearson correlations of every block pair (i < j), in row order. The caller makes sure every block varies. */
export function observedCorrelations(data: Responses, J: number): number[] {
  const { n, cat } = data;
  const mean = new Float64Array(J);
  for (let p = 0; p < n; p++) for (let j = 0; j < J; j++) mean[j] = (mean[j] as number) + (cat[p * J + j] as number) / n;
  const out: number[] = [];
  for (let i = 0; i < J; i++) {
    for (let j = i + 1; j < J; j++) {
      let sij = 0;
      let sii = 0;
      let sjj = 0;
      for (let p = 0; p < n; p++) {
        const x = (cat[p * J + i] as number) - (mean[i] as number);
        const y = (cat[p * J + j] as number) - (mean[j] as number);
        sij += x * y;
        sii += x * x;
        sjj += y * y;
      }
      if (!(sii > 0) || !(sjj > 0)) throw new Error(`block ${!(sii > 0) ? i : j} has no variance; check zeroVarianceBlock first`);
      out.push(sij / Math.sqrt(sii * sjj));
    }
  }
  return out;
}

/** Conditional mean and second moment of each item's category at each node. */
function conditionalMoments(shape: Shape, params: ArrayLike<number>, grid: readonly number[]): { m1: number; m2: number }[][] {
  return shape.m.map((_, j) => {
    const { a, b } = itemParams(shape, params, j);
    return grid.map((t) => {
      let m1 = 0;
      let m2 = 0;
      categoryProbs(a, b, t).forEach((p, x) => {
        m1 += p * x;
        m2 += p * x * x;
      });
      return { m1, m2 };
    });
  });
}

/** The correlations of every block pair (i < j) implied by the model under θ ~ N(0, 1) on `grid`. */
export function modelCorrelations(shape: Shape, params: ArrayLike<number>, grid: readonly number[] = GRID): number[] {
  const w = weights(grid);
  const cond = conditionalMoments(shape, params, grid);
  const mean = cond.map((c) => c.reduce((s, v, q) => s + (w[q] as number) * v.m1, 0));
  const variance = cond.map((c, j) => c.reduce((s, v, q) => s + (w[q] as number) * v.m2, 0) - (mean[j] as number) ** 2);
  const J = shape.m.length;
  const out: number[] = [];
  for (let i = 0; i < J; i++) {
    for (let j = i + 1; j < J; j++) {
      const ci = cond[i] as { m1: number }[];
      const cj = cond[j] as { m1: number }[];
      const cross = ci.reduce((s, v, q) => s + (w[q] as number) * v.m1 * (cj[q] as { m1: number }).m1, 0);
      out.push((cross - (mean[i] as number) * (mean[j] as number)) / Math.sqrt((variance[i] as number) * (variance[j] as number)));
    }
  }
  return out;
}

/** A1's statistic. */
export function srmsr(shape: Shape, params: ArrayLike<number>, data: Responses, grid: readonly number[] = GRID): number {
  const obs = observedCorrelations(data, shape.m.length);
  const mod = modelCorrelations(shape, params, grid);
  return Math.sqrt(obs.reduce((s, r, i) => s + (r - (mod[i] as number)) ** 2, 0) / obs.length);
}

/** The observed distribution of S = Σ_j category_j over 0..Σm. */
export function observedSumDistribution(shape: Shape, data: Responses): number[] {
  const J = shape.m.length;
  const top = shape.m.reduce((s, m) => s + m, 0);
  const out = new Array<number>(top + 1).fill(0);
  for (let p = 0; p < data.n; p++) {
    let s = 0;
    for (let j = 0; j < J; j++) s += data.cat[p * J + j] as number;
    out[s] = (out[s] as number) + 1 / data.n;
  }
  return out;
}

/** The distribution of S implied by the model: at each node the convolution of the items' category distributions, weighted by N(0, 1). */
export function modelSumDistribution(shape: Shape, params: ArrayLike<number>, grid: readonly number[] = GRID): number[] {
  const w = weights(grid);
  const items = shape.m.map((_, j) => itemParams(shape, params, j));
  const top = shape.m.reduce((s, m) => s + m, 0);
  const out = new Array<number>(top + 1).fill(0);
  grid.forEach((t, q) => {
    let dist = [1];
    for (const { a, b } of items) {
      const p = categoryProbs(a, b, t);
      const next = new Array<number>(dist.length + p.length - 1).fill(0);
      dist.forEach((x, i) => p.forEach((y, k) => (next[i + k] = (next[i + k] as number) + x * y)));
      dist = next;
    }
    dist.forEach((x, s) => (out[s] = (out[s] as number) + (w[q] as number) * x));
  });
  return out;
}

/** The largest absolute difference between two cumulative distributions given as probabilities over 0..top. */
export function cdfDistance(a: readonly number[], b: readonly number[]): number {
  if (a.length !== b.length) throw new RangeError("the two distributions differ in length");
  let ca = 0;
  let cb = 0;
  let out = 0;
  for (let s = 0; s < a.length; s++) {
    ca += a[s] as number;
    cb += b[s] as number;
    out = Math.max(out, Math.abs(ca - cb));
  }
  return out;
}

/** A2's statistic. */
export function sumCdfDistance(shape: Shape, params: ArrayLike<number>, data: Responses, grid: readonly number[] = GRID): number {
  return cdfDistance(observedSumDistribution(shape, data), modelSumDistribution(shape, params, grid));
}

/** p = (1 + #{T_b ≥ T_obs}) / (B + 1) over the bootstrap statistics that exist (failed refits left out). */
export function bootstrapP(observed: number, replicates: readonly (number | null)[]): number {
  const valid = replicates.filter((x): x is number => x !== null);
  return (1 + valid.filter((x) => x >= observed).length) / (valid.length + 1);
}
