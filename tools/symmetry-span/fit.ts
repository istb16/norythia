import { categoryProbs } from "../../src/core/symmetry-span/gpcm.ts";
import { GRID, itemParams, logWeights, type Responses, type Shape } from "./estimate.ts";

/**
 * The fit statistics of the acceptance conditions A1 and A2 (#13), on model
 * categories.
 *   A1: SRMSR = √(mean over the 66 trial pairs of (r_obs − r_model)²), with
 *       r_obs the Pearson correlation in the data and r_model the correlation
 *       the fitted model implies under θ ~ N(0, 1) on the grid.
 *   A2: Σ_k Var_r(mean category of occurrence r) / m_k², Var over the three
 *       occurrences with divisor 3.
 * Both are judged by the parametric bootstrap in `gof.ts`.
 */

/**
 * A trial whose categories do not vary in a dataset: A1's observed
 * correlations are undefined there. The pre-registration does not define
 * this case: it is not one of the hard stops H1–H7, and it is not a failed
 * refit (only H2 and H4 count as those), so it is not counted as one. A run
 * that meets it stops, writes nothing and names the trial and the dataset.
 */
export class ZeroVarianceStop extends Error {
  readonly trial: number;
  readonly dataset: string | null;
  constructor(trial: number, dataset: string | null = null) {
    super(`trial ${trial} has no variance${dataset === null ? "" : ` in ${dataset}`}; the pre-registration does not define this case`);
    this.name = "ZeroVarianceStop";
    this.trial = trial;
    this.dataset = dataset;
  }
}

/** Runs `fn`; a `ZeroVarianceStop` it throws is thrown again naming `dataset`. */
export function inDataset<T>(dataset: string, fn: () => T): T {
  try {
    return fn();
  } catch (e) {
    if (e instanceof ZeroVarianceStop && e.dataset === null) throw new ZeroVarianceStop(e.trial, dataset);
    throw e;
  }
}

/** Pearson correlations of every trial pair (i < j), in row order; throws `ZeroVarianceStop` on a trial without variance. */
export function observedCorrelations(data: Responses): number[] {
  const T = data.itemOf.length;
  const { n, cat } = data;
  // Exactly, on the integer categories: in floating point a constant column's
  // deviations from its summed mean are not all 0, and its correlations would come out near 1.
  for (let t = 0; t < T; t++) {
    let varies = false;
    for (let p = 1; p < n && !varies; p++) varies = cat[p * T + t] !== cat[t];
    if (!varies) throw new ZeroVarianceStop(t + 1);
  }
  const mean = new Float64Array(T);
  for (let p = 0; p < n; p++) for (let t = 0; t < T; t++) mean[t] = (mean[t] as number) + (cat[p * T + t] as number) / n;
  const out: number[] = [];
  for (let i = 0; i < T; i++) {
    for (let j = i + 1; j < T; j++) {
      let sij = 0;
      let sii = 0;
      let sjj = 0;
      for (let p = 0; p < n; p++) {
        const x = (cat[p * T + i] as number) - (mean[i] as number);
        const y = (cat[p * T + j] as number) - (mean[j] as number);
        sij += x * y;
        sii += x * x;
        sjj += y * y;
      }
      if (!(sii > 0) || !(sjj > 0)) throw new ZeroVarianceStop(!(sii > 0) ? i + 1 : j + 1);
      out.push(sij / Math.sqrt(sii * sjj));
    }
  }
  return out;
}

/** The correlations of every trial pair implied by the model under θ ~ N(0, 1) on `grid`. */
export function modelCorrelations(shape: Shape, params: ArrayLike<number>, itemOf: readonly number[], grid: readonly number[] = GRID): number[] {
  const w = Array.from(logWeights(grid), Math.exp);
  // Conditional mean and second moment of each item at each node.
  const cond = shape.m.map((_, j) => {
    const { a, b } = itemParams(shape, params, j);
    return grid.map((t) => {
      const P = categoryProbs(a, b, t);
      let m1 = 0;
      let m2 = 0;
      P.forEach((p, x) => {
        m1 += p * x;
        m2 += p * x * x;
      });
      return { m1, m2 };
    });
  });
  const mean = cond.map((c) => c.reduce((s, v, q) => s + (w[q] as number) * v.m1, 0));
  const variance = cond.map((c, j) => c.reduce((s, v, q) => s + (w[q] as number) * v.m2, 0) - (mean[j] as number) ** 2);
  const cross = (i: number, j: number) => (cond[i] as { m1: number }[]).reduce((s, v, q) => s + (w[q] as number) * v.m1 * ((cond[j] as { m1: number }[])[q] as { m1: number }).m1, 0);
  const T = itemOf.length;
  const out: number[] = [];
  for (let s = 0; s < T; s++) {
    for (let t = s + 1; t < T; t++) {
      const i = itemOf[s] as number;
      const j = itemOf[t] as number;
      out.push((cross(i, j) - (mean[i] as number) * (mean[j] as number)) / Math.sqrt((variance[i] as number) * (variance[j] as number)));
    }
  }
  return out;
}

/** A1's statistic. */
export function srmsr(shape: Shape, params: ArrayLike<number>, data: Responses): number {
  const obs = observedCorrelations(data);
  const mod = modelCorrelations(shape, params, data.itemOf);
  return Math.sqrt(obs.reduce((s, r, i) => s + (r - (mod[i] as number)) ** 2, 0) / obs.length);
}

/** A2's statistic. */
export function exchangeability(shape: Shape, data: Responses): number {
  const T = data.itemOf.length;
  let total = 0;
  shape.m.forEach((m, j) => {
    const means: number[] = [];
    for (let t = 0; t < T; t++) {
      if (data.itemOf[t] !== j) continue;
      let s = 0;
      for (let p = 0; p < data.n; p++) s += data.cat[p * T + t] as number;
      means[data.occurrenceOf[t] as number] = s / data.n;
    }
    const mu = means.reduce((s, x) => s + x, 0) / means.length;
    total += means.reduce((s, x) => s + (x - mu) ** 2, 0) / means.length / (m * m);
  });
  return total;
}

/** p = (1 + #{T_b ≥ T_obs}) / (B + 1) over the bootstrap statistics that exist (failed refits left out). */
export function bootstrapP(observed: number, replicates: readonly (number | null)[]): number {
  const valid = replicates.filter((x): x is number => x !== null);
  return (1 + valid.filter((x) => x >= observed).length) / (valid.length + 1);
}
