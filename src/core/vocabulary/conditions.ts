/**
 * The flags of the vocabulary task (#13), from
 * docs/design/administration-conditions.md. A flag shows the interval as
 * indicative and adds a note; it never changes scoring. The timeout and
 * response time flags are the source study's exclusions that a single sitting
 * can judge, with its constants (`model.v1.json`'s `conditions`); the
 * interruption flag counts words seen hidden or reloaded and clock anomalies.
 * Every flag is advisory: it is computed in the browser from data stored in
 * the browser.
 */

/** The timeout flag: words that timed out, of all words, above `maxShare`. */
export interface TimeoutFlag {
  readonly timeouts: number;
  readonly total: number;
  readonly maxShare: number;
  readonly fires: boolean;
}

/** The response time flag: the mean response time of the answered words, below `minMs`. */
export interface FastFlag {
  readonly answered: number;
  /** Null when no word was answered. */
  readonly meanMs: number | null;
  readonly minMs: number;
  readonly fires: boolean;
}

/** The interruption flag: words seen hidden or reloaded while shown, and clock anomalies. */
export interface InterruptedFlag {
  readonly hidden: number;
  readonly clock: number;
  readonly fires: boolean;
}

/** The timeout flag. A share equal to `maxShare` does not fire. */
export function timeoutFlag(timeouts: number, total: number, maxShare: number): TimeoutFlag {
  return { timeouts, total, maxShare, fires: total > 0 && timeouts / total > maxShare };
}

/** The response time flag over the answered words' times. A mean equal to `minMs` does not fire; with no answered word it does not fire (the timeout flag does). */
export function fastFlag(times: readonly number[], minMs: number): FastFlag {
  const meanMs = times.length === 0 ? null : times.reduce((s, t) => s + t, 0) / times.length;
  return { answered: times.length, meanMs, minMs, fires: meanMs !== null && meanMs < minMs };
}

/** The interruption flag: fires from any count above 0. */
export function interruptedFlag(hidden: number, clock: number): InterruptedFlag {
  return { hidden, clock, fires: hidden > 0 || clock > 0 };
}

/** The notes the result screens show, in this order. */
export const VOCAB_NOTES = ["timeouts", "fast", "interrupted", "retake"] as const;
export type VocabNote = (typeof VOCAB_NOTES)[number];

export interface VocabFlags {
  readonly timeouts: TimeoutFlag;
  readonly fast: FastFlag;
  readonly interrupted: InterruptedFlag;
  readonly retake: boolean;
}

/** The notes of a result, in order. */
export function vocabNotes(flags: VocabFlags): VocabNote[] {
  const fires: Record<VocabNote, boolean> = {
    timeouts: flags.timeouts.fires,
    fast: flags.fast.fires,
    interrupted: flags.interrupted.fires,
    retake: flags.retake,
  };
  return VOCAB_NOTES.filter((note) => fires[note]);
}

/** True when a flag makes the interval indicative. */
export function isOutsideClaim(flags: VocabFlags): boolean {
  return vocabNotes(flags).length > 0;
}
