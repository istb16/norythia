/**
 * The pre-registered acceptance conditions of the symmetry span task (#13).
 * Fixed before any parameter, fit statistic, reliability or table was
 * computed, and not changed afterwards. The wording and reasons are in
 * docs/reference/research-notes.md, 「対称スパン課題のパラメータ推定（#13）」の
 * 「事前に決めた条件」. A missed condition marks the task experimental; it
 * never blocks shipping. The generator and the loader both judge a condition
 * with `conditionMet`, so the two cannot disagree.
 */

export type ConditionId = "A1" | "A2" | "A3" | "A4";
export type Direction = "min" | "max";

/**
 * Threshold and direction of each condition. "min": met when the value is at
 * least the threshold; "max": met when it is at most the threshold.
 * A1/A2 are bootstrap p-values, A3 the marginal reliability of θ*, A4 the
 * largest |E[θ*] − θ| over θ ∈ {−1, 0, 1}. 0.70 is NORYTHIA's own threshold.
 */
export const ACCEPTANCE: Readonly<Record<ConditionId, Readonly<{ threshold: number; direction: Direction }>>> =
  Object.freeze({
    A1: Object.freeze({ threshold: 0.05, direction: "min" as const }),
    A2: Object.freeze({ threshold: 0.05, direction: "min" as const }),
    A3: Object.freeze({ threshold: 0.7, direction: "min" as const }),
    A4: Object.freeze({ threshold: 0.1, direction: "max" as const }),
  });

/** A1/A2: the share of bootstrap refits that failed H2 or H4 may be at most this. */
export const MAX_FAILED_REFIT_SHARE = 0.01;

/** Every value is rounded to this many decimals before it is compared. */
export const ACCEPTANCE_DECIMALS = 4;

/** Bootstrap refits of A1/A2: all of them, and those that failed H2 or H4. */
export type Refits = { readonly total: number; readonly failed: number };

export type ConditionInput =
  | { readonly id: "A1"; readonly value: number; readonly refits: Refits }
  | { readonly id: "A2"; readonly value: number; readonly refits: Refits }
  | { readonly id: "A3"; readonly value: number }
  | { readonly id: "A4"; readonly value: number };

/** Rounds half away from zero to `ACCEPTANCE_DECIMALS` decimals. */
export function roundAcceptance(value: number): number {
  const scale = 10 ** ACCEPTANCE_DECIMALS;
  return (Math.sign(value) * Math.round(Math.abs(value) * scale)) / scale;
}

/**
 * Whether a condition is met. The value is compared after rounding; a value
 * exactly at the threshold is met. A1 and A2 are met only if, in addition,
 * failed / total ≤ `MAX_FAILED_REFIT_SHARE` (refits that failed are already
 * left out of p). Thresholds come from `ACCEPTANCE`, never from the input.
 * Throws on a value that is not finite or on malformed refit counts.
 */
export function conditionMet(condition: ConditionInput): boolean {
  const { id, value } = condition;
  if (!Number.isFinite(value)) throw new Error(`${id}: value is not finite`);
  const { threshold, direction } = ACCEPTANCE[id];
  const rounded = roundAcceptance(value);
  const valueMet = direction === "min" ? rounded >= threshold : rounded <= threshold;
  if (condition.id === "A3" || condition.id === "A4") return valueMet;
  const { total, failed } = condition.refits;
  if (!Number.isInteger(total) || total <= 0) throw new Error(`${id}: refits.total must be a positive integer`);
  if (!Number.isInteger(failed) || failed < 0 || failed > total) {
    throw new Error(`${id}: refits.failed must be an integer in 0..total`);
  }
  return valueMet && failed / total <= MAX_FAILED_REFIT_SHARE;
}
