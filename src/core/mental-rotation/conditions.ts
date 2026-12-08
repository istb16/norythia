/**
 * The flags of the mental rotation task (#13), from
 * docs/design/administration-conditions.md. A flag shows the interval as
 * indicative and adds a note; it never changes scoring. The accuracy flag is
 * the article's outlier procedure (1) with its constant
 * (`model.v1.json`'s `conditions.attemptedAccuracy.min`); the interruption
 * flag uses the app's tolerances `minStepMs` and `clockToleranceMs`, which
 * have no data behind them. Every flag is advisory: it is computed in the
 * browser from data stored in the browser.
 */

/** The accuracy flag: correct selections of all selections made, below `min`. */
export interface AccuracyFlag {
  readonly correct: number;
  readonly total: number;
  readonly min: number;
  readonly fires: boolean;
}

/** The interruption flag: blocks seen hidden or reloaded, clock anomalies, and submissions closer than `minStepMs`. */
export interface InterruptedFlag {
  readonly hidden: number;
  readonly clock: number;
  readonly quickSteps: number;
  readonly fires: boolean;
}

/** The accuracy flag. A share equal to `min` does not fire; no selection at all fires. */
export function accuracyFlag(correct: number, total: number, min: number): AccuracyFlag {
  return { correct, total, min, fires: total === 0 || correct / total < min };
}

/** The interruption flag: fires from any count above 0. */
export function interruptedFlag(hidden: number, clock: number, quickSteps: number): InterruptedFlag {
  return { hidden, clock, quickSteps, fires: hidden > 0 || clock > 0 || quickSteps > 0 };
}

/** The notes the result screens show, in this order. */
export const MROT_NOTES = ["accuracy", "interrupted", "retake"] as const;
export type MrotNote = (typeof MROT_NOTES)[number];

/** The notes of a result, in order. */
export function mrotNotes(flags: { readonly accuracy: AccuracyFlag; readonly interrupted: InterruptedFlag; readonly retake: boolean }): MrotNote[] {
  const notes: MrotNote[] = [];
  if (flags.accuracy.fires) notes.push("accuracy");
  if (flags.interrupted.fires) notes.push("interrupted");
  if (flags.retake) notes.push("retake");
  return notes;
}

/** True when a flag makes the interval indicative. */
export function isOutsideClaim(flags: Parameters<typeof mrotNotes>[0]): boolean {
  return mrotNotes(flags).length > 0;
}
