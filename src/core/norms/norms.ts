import type { AgeGroup, NormGroup, NormReference, Norms, ReferenceId } from "../data/schemas.ts";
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

/** A display language that has a default reference. */
export type ReferenceLocale = keyof Norms["defaultReference"];

/** The reference with `id`, if the data carries it. */
export function referenceById(norms: Norms, id: ReferenceId): NormReference | undefined {
  return norms.references.find((reference) => reference.id === id);
}

/**
 * The reference shown first for `locale`. The schema guarantees that the
 * mapped id exists; if it does not, the first reference is used.
 */
export function defaultReference(norms: Norms, locale: ReferenceLocale): NormReference {
  return referenceById(norms, norms.defaultReference[locale]) ?? (norms.references[0] as NormReference);
}

/** The deviation score is shown only in the Japanese display with the Japanese reference. */
export function showsDeviation(reference: NormReference, locale: ReferenceLocale): boolean {
  return locale === "ja" && reference.population.country === "JP";
}

/** The age group with `id`, or the whole population for null, an unknown id or a reference without bands. */
export function groupFor(reference: NormReference, id: string | null): NormGroup | AgeGroup {
  if (id === null) return reference.overall;
  return reference.ageGroups.find((group) => group.id === id) ?? reference.overall;
}

/**
 * `group` with the allowance δ taken out of its error. The allowance enters
 * every stored group as δ² on the variance of the mean only, so
 * meanSe' = √(meanSe² − δ²), and the covariance of the two errors stays, which
 * gives corr' = corr·meanSe/meanSe'. If δ is not smaller than meanSe (not
 * loadable data), meanSe' and corr' are 0.
 */
export function withoutAllowance<G extends NormGroup>(group: G, allowance: number): G {
  const meanSe = Math.sqrt(Math.max(0, group.meanSe * group.meanSe - allowance * allowance));
  const corr = meanSe > 0 ? Math.max(-1, Math.min(1, (group.corr * group.meanSe) / meanSe)) : 0;
  return { ...group, meanSe, corr };
}

export interface Sensitivity {
  /** The reference's allowance δ in θ units. */
  allowance: number;
  /** The result if the group's mean were δ lower; δ is not in its error. */
  meanLower: NormedEstimate;
  /** The result if the group's mean were δ higher; δ is not in its error. */
  meanHigher: NormedEstimate;
}

/**
 * Results with the mean of `group` (a reference's whole population or one of
 * its age bands) shifted by −δ and +δ, where δ is that reference's allowance.
 * The shift stands in for the allowance, so δ is first removed from the
 * group's error (`withoutAllowance`); the SD and its error stay as they are.
 */
export function sensitivity(estimate: ThetaEstimate, group: NormGroup, allowance: number, norms: Norms): Sensitivity {
  const base = withoutAllowance(group, allowance);
  const shifted = (shift: number): NormedEstimate =>
    estimateNormed(estimate, { ...base, mean: base.mean + shift }, norms);
  return { allowance, meanLower: shifted(-allowance), meanHigher: shifted(allowance) };
}
