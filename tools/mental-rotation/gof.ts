import type { Rng } from "../../src/core/irt/types.ts";
import { curvature, fitEm, makeProblem, passesH2, simulate, zeroVarianceBlock, type Misfit, type Responses, type Shape } from "./estimate.ts";
import { srmsr, sumCdfDistance } from "./fit.ts";

/**
 * One parametric-bootstrap replicate of A1/A2 of the mental rotation task
 * (#13): a dataset of the sample size simulated from `params`, refitted with
 * the pre-registered estimator and the same category maps. A dataset in which
 * some block's model category has zero variance is not refitted
 * (`ZERO_VARIANCE.BOOTSTRAP`); a refit that fails H2 (EM did not converge, or
 * the gradient is above the tolerance) or H4 (the Hessian is not negative
 * definite) has no statistics. All three are failed refits, left out of both
 * counts of p and counted in the failed-refit share. A2 is judged with this
 * task's distance of the summed category (`sumCdfDistance`), never with an
 * exchangeability statistic.
 */

export type Failure = "H2" | "H4" | "zero-variance" | null;

export interface Judged {
  failure: Failure;
  /** A1's and A2's statistics, null after a failure. */
  srmsr: number | null;
  distance: number | null;
  params: Float64Array | null;
}

/** The statistics of a judged dataset; replaceable for the tests (spies). */
export const statistics = { srmsr, distance: sumCdfDistance };

/** Fits `data` and computes both statistics when every block varies and the fit passes H2 and H4. */
export function judge(shape: Shape, data: Responses, maxIter?: number): Judged {
  if (zeroVarianceBlock(data, shape.m.length) !== null) return { failure: "zero-variance", srmsr: null, distance: null, params: null };
  const problem = makeProblem(shape, data);
  const fit = fitEm(problem, maxIter === undefined ? {} : { maxIter });
  if (!passesH2(fit)) return { failure: "H2", srmsr: null, distance: null, params: null };
  if (!curvature(problem, fit.params).negativeDefinite) return { failure: "H4", srmsr: null, distance: null, params: null };
  return { failure: null, srmsr: statistics.srmsr(shape, fit.params, data), distance: statistics.distance(shape, fit.params, data), params: fit.params };
}

/** Simulates a dataset from `params` with `rng` and judges it. */
export function replicate(shape: Shape, params: ArrayLike<number>, n: number, rng: Rng, misfit: Misfit = { kind: "none" }): Judged {
  return judge(shape, simulate(shape, params, n, rng, misfit));
}
