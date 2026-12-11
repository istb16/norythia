/**
 * The flags of the symbol coding task (#13), from
 * docs/design/administration-conditions.md. A flag shows the intervals as
 * indicative (rough) and adds a note; it never changes scoring. The
 * constants come from `model.v1.json` (`conditions.accuracy.min`,
 * `minStepMs`, `maxResponses`), set by the owner inside the frozen bounds of
 * `acceptance.ts`; they have no data behind them. Every flag is advisory: it
 * is computed in the browser from data stored in the browser.
 */

/** The accuracy flag: correct responses of all responses, below `min`. Guards against key mashing, which the advance rule would otherwise reward. */
export interface AccuracyFlag {
  readonly correct: number;
  readonly total: number;
  readonly min: number;
  readonly fires: boolean;
}

/** The interruption flag: the block seen hidden or reloaded, clock anomalies, and responses closer than `minStepMs`. */
export interface InterruptedFlag {
  readonly hidden: number;
  readonly clock: number;
  readonly quickSteps: number;
  readonly fires: boolean;
}

/** The accuracy flag. A share equal to `min` does not fire; no response at all fires. */
export function accuracyFlag(correct: number, total: number, min: number): AccuracyFlag {
  return { correct, total, min, fires: total === 0 || correct / total < min };
}

/** The interruption flag: fires from any count above 0. */
export function interruptedFlag(hidden: number, clock: number, quickSteps: number): InterruptedFlag {
  return { hidden, clock, quickSteps, fires: hidden > 0 || clock > 0 || quickSteps > 0 };
}

/** Number of successive responses closer than `minStepMs`. */
export function quickSteps(responses: readonly { readonly atMs: number }[], minStepMs: number): number {
  let n = 0;
  for (let i = 1; i < responses.length; i++) {
    if ((responses[i] as { atMs: number }).atMs - (responses[i - 1] as { atMs: number }).atMs < minStepMs) n++;
  }
  return n;
}

/**
 * The most responses a sitting can hold with no step shorter than
 * `minStepMs`: ⌊(limit − 1) / minStepMs⌋ + 1 (responses at 0, minStepMs, …).
 * A sitting with more must contain a short step.
 */
export function maxCalmResponses(limitMs: number, minStepMs: number): number {
  return Math.floor((limitMs - 1) / minStepMs) + 1;
}

/** The notes the result screens show, in this order. */
export const SCODE_NOTES = ["accuracy", "interrupted", "capped", "pointer", "retake"] as const;
export type ScodeNote = (typeof SCODE_NOTES)[number];

export interface ScodeFlags {
  readonly accuracy: AccuracyFlag;
  readonly interrupted: InterruptedFlag;
  /** The stored responses reached `maxResponses`. */
  readonly capped: boolean;
  /** Any response came from the on-screen keypad. */
  readonly pointer: boolean;
  readonly retake: boolean;
}

/** The notes of a result, in order. */
export function scodeNotes(flags: ScodeFlags): ScodeNote[] {
  const fires: Record<ScodeNote, boolean> = {
    accuracy: flags.accuracy.fires,
    interrupted: flags.interrupted.fires,
    capped: flags.capped,
    pointer: flags.pointer,
    retake: flags.retake,
  };
  return SCODE_NOTES.filter((note) => fires[note]);
}

/** True when a flag makes the intervals rough (indicative). */
export function isOutsideClaim(flags: ScodeFlags): boolean {
  return scodeNotes(flags).length > 0;
}
