/**
 * The flags of the symmetry span task (#13), from
 * docs/design/administration-conditions.md. A flag shows the interval as
 * indicative and adds a note; it never changes scoring. The threshold of the
 * processing flag is `model.v1.json`'s `conditions.processing.minAccuracy`,
 * the same figure as the norm group's selection rule. Every flag is
 * advisory: it is computed in the browser from data stored in the browser.
 */

/** The processing flag: judgment accuracy over the counted trials below `minAccuracy`. */
export interface ProcessingFlag {
  readonly correct: number;
  readonly total: number;
  readonly minAccuracy: number;
  readonly fires: boolean;
}

/** The interruption flag: restarts (every stored attempt number added up) and forfeited trials. */
export interface InterruptedFlag {
  readonly restarts: number;
  readonly forfeited: number;
  readonly fires: boolean;
}

/**
 * The processing flag over the judgments of the counted trials (a late
 * judgment is wrong, so it is not in `correct`). Accuracy equal to
 * `minAccuracy` does not fire; a total of 0 fires.
 */
export function processingFlag(trials: readonly { readonly processing: { readonly correct: number; readonly total: number } }[], minAccuracy: number): ProcessingFlag {
  const correct = trials.reduce((s, t) => s + t.processing.correct, 0);
  const total = trials.reduce((s, t) => s + t.processing.total, 0);
  return { correct, total, minAccuracy, fires: total === 0 || correct / total < minAccuracy };
}

/** The interruption flag: fires from one restart or one forfeited trial. */
export function interruptedFlag(restarts: number, forfeited: number): InterruptedFlag {
  return { restarts, forfeited, fires: restarts > 0 || forfeited > 0 };
}

/** The notes the result screens show, in this order. */
export const SSPAN_NOTES = ["processing", "interrupted", "retake"] as const;
export type SspanNote = (typeof SSPAN_NOTES)[number];

/** The notes of a result, in order. */
export function sspanNotes(flags: { readonly processing: ProcessingFlag; readonly interrupted: InterruptedFlag; readonly retake: boolean }): SspanNote[] {
  const notes: SspanNote[] = [];
  if (flags.processing.fires) notes.push("processing");
  if (flags.interrupted.fires) notes.push("interrupted");
  if (flags.retake) notes.push("retake");
  return notes;
}

/** True when a flag makes the interval indicative. */
export function isOutsideClaim(flags: Parameters<typeof sspanNotes>[0]): boolean {
  return sspanNotes(flags).length > 0;
}
