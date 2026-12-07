import type { Rng } from "../../src/core/irt/types.ts";
import { curvature, fitEm, makeProblem, passesH2, simulate, type Fit, type Misfit, type Responses, type Shape } from "./estimate.ts";
import { exchangeability, srmsr } from "./fit.ts";

/**
 * One parametric-bootstrap replicate of A1/A2 (#13): a dataset of the sample
 * size simulated from `params`, refitted with the pre-registered estimator and
 * the same category map. A refit that fails H2 (EM did not converge, or the
 * gradient is above the tolerance) or H4 (the Hessian is not negative
 * definite) has no statistics; it is left out of both counts of p.
 */

export type Failure = "H2" | "H4" | null;

export interface Judged {
  failure: Failure;
  /** A1's and A2's statistics, null after a failure. */
  srmsr: number | null;
  exchangeability: number | null;
  params: Float64Array | null;
}

/** Fits `data` and computes both statistics when the fit passes H2 and H4. */
export function judge(shape: Shape, data: Responses, fit: Fit = fitEm(makeProblem(shape, data))): Judged {
  if (!passesH2(fit)) return { failure: "H2", srmsr: null, exchangeability: null, params: null };
  if (!curvature(makeProblem(shape, data), fit.params).negativeDefinite) return { failure: "H4", srmsr: null, exchangeability: null, params: null };
  return { failure: null, srmsr: srmsr(shape, fit.params, data), exchangeability: exchangeability(shape, data), params: fit.params };
}

/** Simulates a dataset from `params` with `rng` and judges it. */
export function replicate(shape: Shape, params: ArrayLike<number>, layout: Pick<Responses, "itemOf" | "occurrenceOf">, n: number, rng: Rng, misfit: Misfit = { kind: "none" }): Judged {
  return judge(shape, simulate(shape, params, layout, n, rng, misfit));
}
