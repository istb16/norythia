/**
 * The pre-registered acceptance conditions of the symbol coding task (#13),
 * and the bounds of the three timing and flag constants the owner sets in the
 * app step. Fixed before any norm table, reliability or condition value was
 * computed, and not changed afterwards. A missed condition marks the task
 * experimental; it never blocks shipping (Q3). The generator and the loader
 * both judge a condition with `conditionMet` and a constant with
 * `withinBound`, so they cannot disagree. Everything here is this task's own.
 */

export type ConditionId = "A1" | "A2" | "A3";
export type Direction = "min" | "max";

/**
 * Threshold and direction of each condition. "min": met when the value is at
 * least the threshold; "max": met when it is at most the threshold.
 * A1 is ρ_G, the transported raw-score reliability of the pooled group; A2 the
 * largest |z_v2(x) − z_v1(x)| over the scores the method names; A3 the
 * smallest ρ_b over all six age bands, a band that is not offered included.
 */
export const ACCEPTANCE: Readonly<Record<ConditionId, Readonly<{ threshold: number; direction: Direction }>>> =
  Object.freeze({
    A1: Object.freeze({ threshold: 0.7, direction: "min" as const }),
    A2: Object.freeze({ threshold: 0.1, direction: "max" as const }),
    A3: Object.freeze({ threshold: 0.7, direction: "min" as const }),
  });

/** Every value is rounded to this many decimals, half away from zero, before it is compared. */
export const ACCEPTANCE_DECIMALS = 4;

export function roundAcceptance(value: number): number {
  const scale = 10 ** ACCEPTANCE_DECIMALS;
  return (Math.sign(value) * Math.round(Math.abs(value) * scale)) / scale;
}

/** Whether a condition is met: compared after rounding, a value exactly at the threshold is met. Throws on a value that is not finite. */
export function conditionMet(condition: { readonly id: ConditionId; readonly value: number }): boolean {
  const { id, value } = condition;
  if (!Number.isFinite(value)) throw new Error(`${id}: value is not finite`);
  const { threshold, direction } = ACCEPTANCE[id];
  const rounded = roundAcceptance(value);
  return direction === "min" ? rounded >= threshold : rounded <= threshold;
}

export type ConstantId = "accuracyMin" | "minStepMs" | "clockToleranceMs" | "maxResponses";

/**
 * The allowed range of each constant of the model file, both ends included
 * (Q9). The owner sets the first three inside these ranges in the app step;
 * `maxResponses` is the procedure constant and has exactly one value. The
 * values have no data behind them: the bounds only keep the flags from being
 * switched off. `integer` constants must be whole numbers.
 */
export const CONSTANT_BOUNDS: Readonly<Record<ConstantId, Readonly<{ min: number; max: number; integer: boolean }>>> =
  Object.freeze({
    accuracyMin: Object.freeze({ min: 0.5, max: 0.95, integer: false }),
    minStepMs: Object.freeze({ min: 100, max: 400, integer: true }),
    clockToleranceMs: Object.freeze({ min: 500, max: 5000, integer: true }),
    maxResponses: Object.freeze({ min: 900, max: 900, integer: true }),
  });

/** Whether a constant's value is finite, whole where required, and inside its range (ends included). */
export function withinBound(id: ConstantId, value: number): boolean {
  const { min, max, integer } = CONSTANT_BOUNDS[id];
  if (!Number.isFinite(value)) return false;
  if (integer && !Number.isInteger(value)) return false;
  return value >= min && value <= max;
}
