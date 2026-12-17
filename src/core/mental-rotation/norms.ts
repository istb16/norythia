import type { CorrectedEstimate } from "../irt/correction.ts";
import { Z_95 } from "../irt/eap.ts";
import type { NormedScore, ScorePoint } from "../norms/norms.ts";
import type { MrotScale } from "./schemas.ts";

/** The norm block of the mental rotation scale, when present. */
export type MrotNorms = NonNullable<MrotScale["norms"]>;

/**
 * The IQ-style value of a corrected θ relative to the mental rotation norm
 * group (the German-speaking online sample), with its interval. The same
 * arithmetic as `estimateNormed` (src/core/norms/norms.ts) restricted to the
 * one score this task shows, so the other tasks' files and types stay
 * untouched; `engine.test.ts` checks parity. The allowance is 0, so no
 * sensitivity values exist.
 */
export function normedIq(estimate: CorrectedEstimate, norms: MrotNorms): NormedScore & { readonly z: number; readonly zLo: number; readonly zHi: number } {
  const group = norms.reference.overall;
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
  const score = (value: number): ScorePoint => {
    const { zMin, zMax } = norms.display;
    const { mean, sd } = norms.scores.iq;
    if (value >= zMax) return { value: Math.round(mean + sd * zMax), bound: "atOrAbove" };
    if (value <= zMin) return { value: Math.round(mean + sd * zMin), bound: "atOrBelow" };
    return { value: Math.round(mean + sd * value), bound: null };
  };
  return { z, zLo, zHi, value: score(z), lo: score(zLo), hi: score(zHi) };
}
