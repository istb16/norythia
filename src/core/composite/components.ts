import type { CorrectedEstimate } from "../irt/correction.ts";
import type { NormedEstimate, ScoreBound } from "../norms/norms.ts";
import type { ScodeReading } from "../symbol-coding/norms.ts";
import type { CompositeComponent } from "./compute.ts";

/**
 * Each task's named estimate as a composite component (#18): the unrounded z
 * against the task's own reference and its interval, as its result screen
 * computes them.
 */

/** A θ-based task (the matrix test, the symmetry span, mental rotation and vocabulary tasks): z and its interval from the normed estimate. */
export function thetaComponent(corrected: CorrectedEstimate, normed: Pick<NormedEstimate, "z" | "zLo" | "zHi">): CompositeComponent {
  return { z: normed.z, lo: normed.zLo, hi: normed.zHi, open: corrected.theta.bound };
}

/** The symbol coding task: the pooled reading's table positions; an end of the table is open. */
export function scodeComponent(reading: Pick<ScodeReading, "z" | "zLo" | "zHi">): CompositeComponent {
  const open: ScoreBound = reading.z.kind === "low" ? "atOrBelow" : reading.z.kind === "high" ? "atOrAbove" : null;
  return {
    z: reading.z.z,
    lo: reading.zLo.kind === "low" ? -Infinity : reading.zLo.z,
    hi: reading.zHi.kind === "high" ? Infinity : reading.zHi.z,
    open,
  };
}
