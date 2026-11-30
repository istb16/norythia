import type { AgeGroup, NormGroup, Norms } from "../data/schemas.ts";
import { Z_95, type Estimate } from "../irt/eap.ts";

/** Which display bound a score reached, if any. */
export type ScoreBound = "atOrAbove" | "atOrBelow" | null;

/** One displayed score: an integer, and whether it sits at a display bound. */
export interface ScorePoint {
  value: number;
  bound: ScoreBound;
}

export interface NormedScore {
  value: ScorePoint;
  /** Lower end of the approx. 95% interval. */
  lo: ScorePoint;
  /** Upper end of the approx. 95% interval. */
  hi: ScorePoint;
}

export interface NormedEstimate {
  /** Position relative to the group, in group SDs (not clamped). */
  z: number;
  /** Standard error of `z`, from θ's error and the group's mean and SD errors. */
  zSe: number;
  iq: NormedScore;
  deviation: NormedScore;
}

type ThetaEstimate = Pick<Estimate, "theta" | "se">;
type ScoreDefinition = Norms["scores"]["iq"];

/**
 * Turns z into a displayed score. At or beyond a display bound the score is
 * the bound's value and carries the bound flag. The score is rounded to the
 * nearest integer after the transform (ties round up).
 */
function toScore(z: number, score: ScoreDefinition, display: Norms["display"]): ScorePoint {
  let bound: ScoreBound = null;
  let clamped = z;
  if (z >= display.zMax) {
    bound = "atOrAbove";
    clamped = display.zMax;
  } else if (z <= display.zMin) {
    bound = "atOrBelow";
    clamped = display.zMin;
  }
  return { value: Math.round(score.mean + score.sd * clamped), bound };
}

function toNormedScore(z: number, zSe: number, score: ScoreDefinition, display: Norms["display"]): NormedScore {
  return {
    value: toScore(z, score, display),
    lo: toScore(z - Z_95 * zSe, score, display),
    hi: toScore(z + Z_95 * zSe, score, display),
  };
}

/**
 * Position of a θ estimate relative to `group` and the two scores with their
 * approx. 95% intervals.
 *
 * z = (θ̂ − μ)/σ. Its variance combines θ's standard error with the group's
 * uncertainty to first order, including the correlation of the mean and ln σ
 * errors: Var(z) = (se² + meanSe²)/σ² + z²·sdRelSe² + 2z·corr·meanSe·sdRelSe/σ.
 */
export function estimateNormed(estimate: ThetaEstimate, group: NormGroup, norms: Norms): NormedEstimate {
  const z = (estimate.theta - group.mean) / group.sd;
  const variance =
    (estimate.se * estimate.se + group.meanSe * group.meanSe) / (group.sd * group.sd) +
    z * z * group.sdRelSe * group.sdRelSe +
    (2 * z * group.corr * group.meanSe * group.sdRelSe) / group.sd;
  const zSe = Math.sqrt(Math.max(0, variance));
  return {
    z,
    zSe,
    iq: toNormedScore(z, zSe, norms.scores.iq, norms.display),
    deviation: toNormedScore(z, zSe, norms.scores.deviation, norms.display),
  };
}

/** The age group with `id`, or the whole population for null or an unknown id. */
export function groupFor(norms: Norms, id: string | null): NormGroup | AgeGroup {
  if (id === null) return norms.overall;
  return norms.ageGroups.find((group) => group.id === id) ?? norms.overall;
}

export interface Sensitivity {
  /** The selection allowance δ in θ units. */
  allowance: number;
  /** The whole-population result if the US mean were δ lower. */
  usMeanLower: NormedEstimate;
  /** The whole-population result if the US mean were δ higher. */
  usMeanHigher: NormedEstimate;
}

/**
 * Whole-population results with the US mean shifted by −δ and +δ. The
 * Japanese mean moves with the US mean one to one, so the group mean shifts
 * by the same δ and its SD and errors stay as they are.
 */
export function sensitivity(estimate: ThetaEstimate, norms: Norms): Sensitivity {
  const delta = norms.chain.selectionAllowance;
  const shifted = (shift: number): NormedEstimate =>
    estimateNormed(estimate, { ...norms.overall, mean: norms.overall.mean + shift }, norms);
  return { allowance: delta, usMeanLower: shifted(-delta), usMeanHigher: shifted(delta) };
}
