import type { AgeGroup, NormGroup, NormReference, Norms, ReferenceId } from "../data/schemas.ts";
import type { CorrectedEstimate, ScoreBound } from "../irt/correction.ts";
import { Z_95 } from "../irt/eap.ts";

export type { ScoreBound };

/** One displayed score: an integer, and whether it sits at a display bound. */
export interface ScorePoint {
  value: number;
  bound: ScoreBound;
}

export interface NormedScore {
  value: ScorePoint;
  /** Lower end of the interval. */
  lo: ScorePoint;
  /** Upper end of the interval. */
  hi: ScorePoint;
}

export interface NormedEstimate {
  /** Position of the corrected θ relative to the group, in group SDs (not clamped). */
  z: number;
  /** Lower end of z's interval; −∞ when the θ interval is open below. */
  zLo: number;
  /** Upper end of z's interval; +∞ when the θ interval is open above. */
  zHi: number;
  iq: NormedScore;
  deviation: NormedScore;
}

type ScoreDefinition = Norms["scores"]["iq"];

/**
 * Turns z into a displayed score. At or beyond a display bound (also ±∞) the
 * score is the bound's value and carries the bound flag. The score is rounded
 * to the nearest integer after the transform (ties round up).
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

/** A position relative to a group in its SDs, with its interval. */
type Position = Pick<NormedEstimate, "z" | "zLo" | "zHi">;

function toNormedScore(estimate: Position, score: ScoreDefinition, display: Norms["display"]): NormedScore {
  return {
    value: toScore(estimate.z, score, display),
    lo: toScore(estimate.zLo, score, display),
    hi: toScore(estimate.zHi, score, display),
  };
}

/**
 * Position of the corrected θ relative to `group`, with its interval.
 *
 * z = (θ* − μ)/σ. The group's uncertainty enters to first order, including the
 * correlation of the mean and ln σ errors:
 * V_n = meanSe²/σ² + z²·sdRelSe² + 2z·corr·meanSe·sdRelSe/σ (floored at 0).
 * Each side combines the θ interval's distance with it in quadrature:
 * h_lo = √(((θ* − θ_L)/σ)² + Z²·V_n), h_hi = √(((θ_U − θ*)/σ)² + Z²·V_n),
 * and the interval is [z − h_lo, z + h_hi]. With a symmetric θ interval of
 * ±Z·se this is the normal interval of Var(z) = se²/σ² + V_n.
 *
 * An open end of the θ interval (lower `atOrBelow`, upper `atOrAbove`) gives
 * an infinite end here, by a branch; a finite end always includes Z²·V_n, also
 * when its θ distance is 0.
 */
function positionIn(estimate: CorrectedEstimate, group: NormGroup): Position {
  const theta = estimate.theta.value;
  const z = (theta - group.mean) / group.sd;
  const groupVariance = Math.max(
    0,
    (group.meanSe * group.meanSe) / (group.sd * group.sd) +
      z * z * group.sdRelSe * group.sdRelSe +
      (2 * z * group.corr * group.meanSe * group.sdRelSe) / group.sd,
  );
  const half = (distance: number) => Math.sqrt((distance / group.sd) ** 2 + Z_95 * Z_95 * groupVariance);
  const zLo = estimate.lo.bound === "atOrBelow" ? -Infinity : z - half(theta - estimate.lo.value);
  const zHi = estimate.hi.bound === "atOrAbove" ? Infinity : z + half(estimate.hi.value - theta);
  return { z, zLo, zHi };
}

/** Position of the corrected θ relative to `group` (`positionIn`) and the two scores with their intervals. */
export function estimateNormed(estimate: CorrectedEstimate, group: NormGroup, norms: Norms): NormedEstimate {
  const position = positionIn(estimate, group);
  return {
    ...position,
    iq: toNormedScore(position, norms.scores.iq, norms.display),
    deviation: toNormedScore(position, norms.scores.deviation, norms.display),
  };
}

/** The norms of a task with one reference group and the IQ-style score alone, as its `scale.v1.json` carries them. */
export interface TaskNorms {
  readonly scores: { readonly iq: ScoreDefinition };
  readonly display: Norms["display"];
  readonly reference: { readonly overall: NormGroup };
}

/**
 * The IQ-style value of a corrected θ relative to a task's own norm group,
 * with its interval: `estimateNormed` restricted to the one score the task
 * shows. Such a group has no allowance, so there are no sensitivity values.
 */
export function normedIq(estimate: CorrectedEstimate, norms: TaskNorms): NormedScore & Position {
  const position = positionIn(estimate, norms.reference.overall);
  return { ...position, ...toNormedScore(position, norms.scores.iq, norms.display) };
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
export function sensitivity(estimate: CorrectedEstimate, group: NormGroup, allowance: number, norms: Norms): Sensitivity {
  const base = withoutAllowance(group, allowance);
  const shifted = (shift: number): NormedEstimate =>
    estimateNormed(estimate, { ...base, mean: base.mean + shift }, norms);
  return { allowance, meanLower: shifted(-allowance), meanHigher: shifted(allowance) };
}
