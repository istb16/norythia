import type { FormatVars } from "../i18n/index.ts";
import { formatDecimal } from "./format.ts";

type Quadrature = { readonly min: number; readonly max: number; readonly points: number };

/** Placeholder values on the θ estimation of a later task: the grid of its model and the range of its correction table. */
export function estimationVars(quadrature: Quadrature, theta: readonly number[]): FormatVars {
  return {
    gridMin: quadrature.min,
    gridMax: quadrature.max,
    gridPoints: quadrature.points,
    thetaMin: theta[0] ?? NaN,
    thetaMax: theta[theta.length - 1] ?? NaN,
  };
}

type ThetaNorms = {
  readonly scores: { readonly iq: { readonly mean: number; readonly sd: number } };
  readonly display: { readonly zMin: number; readonly zMax: number };
  readonly reference: {
    readonly n: number;
    readonly ageMin: number;
    readonly ageMax: number;
    readonly allowance: number;
    readonly overall: { readonly mean: number; readonly sd: number };
  };
};

/** Placeholder values on the reference group of a later task with a θ; none when its scale carries no norms. */
export function thetaNormVars(norms: ThetaNorms | null): FormatVars {
  if (!norms) return {};
  const { reference } = norms;
  return {
    normN: reference.n,
    mean: formatDecimal(reference.overall.mean),
    sd: formatDecimal(reference.overall.sd),
    iqMean: norms.scores.iq.mean,
    iqSd: norms.scores.iq.sd,
    allowance: reference.allowance,
    zMin: norms.display.zMin,
    zMax: norms.display.zMax,
    ageMin: reference.ageMin,
    ageMax: reference.ageMax,
  };
}
