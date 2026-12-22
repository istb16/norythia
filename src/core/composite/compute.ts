import { Z_95 } from "../irt/eap.ts";
import type { NormedScore, ScoreBound, ScorePoint } from "../norms/norms.ts";

/**
 * One task's place against its own reference, in that reference's SDs: z and
 * the ends of its 95% interval (−∞ / +∞ for an open end), and whether the
 * value itself sits at an open end of the task's scale.
 */
export interface CompositeComponent {
  readonly z: number;
  readonly lo: number;
  readonly hi: number;
  readonly open: ScoreBound;
}

/** A component with its weight: the one of the task's form that was taken. */
export interface WeightedComponent extends CompositeComponent {
  readonly weight: number;
}

/** The scale the composite is shown on: mean and SD of each score, and the display bounds (the matrix test's). */
export interface CompositeScale {
  readonly scores: { readonly iq: { readonly mean: number; readonly sd: number }; readonly deviation: { readonly mean: number; readonly sd: number } };
  readonly display: { readonly zMin: number; readonly zMax: number };
}

export interface Composite {
  /** The composite z at the assumed ρ. */
  readonly z: number;
  /** The ends of its interval, the hull over the ρ range; −∞ / +∞ when open. */
  readonly zLo: number;
  readonly zHi: number;
  readonly iq: NormedScore;
  readonly deviation: NormedScore;
}

/** The standard error of a component from its interval: both finite sides, else the finite one, else 0. */
export function componentSe(c: CompositeComponent): number {
  const below = Number.isFinite(c.lo) ? (c.z - c.lo) / Z_95 : null;
  const above = Number.isFinite(c.hi) ? (c.hi - c.z) / Z_95 : null;
  if (below !== null && above !== null) return (below + above) / 2;
  return Math.max(0, below ?? above ?? 0);
}

/**
 * The composite at one ρ: with weights w_i and D = (1 − ρ)Σw_i² + ρ(Σw_i)²
 * (the variance of a weighted sum of standardized scores with
 * intercorrelation ρ), Z = Σw_i·z_i/√D, and the error variance
 * Σw_i²(SE_i² + τ²)/D. Only the ratios of the weights matter.
 */
export function compositeAt(components: readonly WeightedComponent[], rho: number, tau: number): { z: number; se: number } {
  const total = components.reduce((s, c) => s + c.weight, 0);
  const squares = components.reduce((s, c) => s + c.weight ** 2, 0);
  const d = (1 - rho) * squares + rho * total ** 2;
  const sum = components.reduce((s, c) => s + c.weight * c.z, 0);
  const variance = components.reduce((s, c) => s + c.weight ** 2 * (componentSe(c) ** 2 + tau * tau), 0) / d;
  return { z: sum / Math.sqrt(d), se: Math.sqrt(variance) };
}

function toScore(z: number, score: { mean: number; sd: number }, display: CompositeScale["display"], open: ScoreBound): ScorePoint {
  const clamped = Math.max(display.zMin, Math.min(display.zMax, z));
  const bound: ScoreBound = open ?? (z <= display.zMin ? "atOrBelow" : z >= display.zMax ? "atOrAbove" : null);
  return { value: Math.round(score.mean + score.sd * clamped), bound };
}

/**
 * The composite of `components` under `model`'s assumptions. The value is Z at
 * the assumed ρ; the interval is the hull of Z ± 1.96·SE over the ρ range and
 * the assumed ρ. An end is open when an end of any component is open on that
 * side. The value is open (shown "or below" / "or above") when components sit
 * at open ends on one side only.
 */
export function compositeOf(components: readonly WeightedComponent[], model: { readonly rho: number; readonly rhoRange: readonly [number, number]; readonly tau: number }, scale: CompositeScale): Composite {
  if (components.length < 2) throw new Error("compositeOf: needs two components or more");
  const at = [model.rhoRange[0], model.rho, model.rhoRange[1]].map((rho) => compositeAt(components, rho, model.tau));
  const central = at[1] as { z: number; se: number };
  const openBelow = components.some((c) => !Number.isFinite(c.lo));
  const openAbove = components.some((c) => !Number.isFinite(c.hi));
  const zLo = openBelow ? -Infinity : Math.min(...at.map((r) => r.z - Z_95 * r.se));
  const zHi = openAbove ? Infinity : Math.max(...at.map((r) => r.z + Z_95 * r.se));
  const below = components.some((c) => c.open === "atOrBelow");
  const above = components.some((c) => c.open === "atOrAbove");
  const open: ScoreBound = below && !above ? "atOrBelow" : above && !below ? "atOrAbove" : null;
  const normed = (score: { mean: number; sd: number }): NormedScore => ({
    value: toScore(central.z, score, scale.display, open),
    lo: toScore(zLo, score, scale.display, openBelow ? "atOrBelow" : null),
    hi: toScore(zHi, score, scale.display, openAbove ? "atOrAbove" : null),
  });
  return { z: central.z, zLo, zHi, iq: normed(scale.scores.iq), deviation: normed(scale.scores.deviation) };
}
