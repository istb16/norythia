import type { MrotNote } from "../../core/mental-rotation/conditions.ts";
import type { ClaimNote } from "../../core/session/conditions.ts";
import type { ScodeNote } from "../../core/symbol-coding/conditions.ts";
import type { SspanNote } from "../../core/symmetry-span/conditions.ts";
import type { VocabNote } from "../../core/vocabulary/conditions.ts";

/** Why the composite's interval is a guide only, in the order shown; each has one plain sentence (`std.result.reason.*`). */
export const OUTSIDE_REASONS = ["buttons", "paused", "timeouts", "fast", "accuracy", "position", "limit", "continued", "retake"] as const;
export type OutsideReason = (typeof OUTSIDE_REASONS)[number];

/** Each task's marks as the composite's reasons; the marks themselves and their rules stay with the tasks. */
export const MATRIX_REASONS = {
  extended: "continued",
  timeout: "timeouts",
  unanswered: "timeouts",
  rapid: "fast",
  samePosition: "position",
  retake: "retake",
} as const satisfies Record<ClaimNote, OutsideReason>;
export const SSPAN_REASONS = { processing: "accuracy", interrupted: "paused", retake: "retake" } as const satisfies Record<SspanNote, OutsideReason>;
export const MROT_REASONS = { accuracy: "accuracy", interrupted: "paused", retake: "retake" } as const satisfies Record<MrotNote, OutsideReason>;
export const SCODE_REASONS = {
  accuracy: "accuracy",
  interrupted: "paused",
  capped: "limit",
  pointer: "buttons",
  retake: "retake",
} as const satisfies Record<ScodeNote, OutsideReason>;
export const VOCAB_REASONS = { timeouts: "timeouts", fast: "fast", interrupted: "paused", retake: "retake" } as const satisfies Record<VocabNote, OutsideReason>;

/** The reasons of every task together, each once, in the order shown. */
export function outsideReasons(parts: Iterable<{ readonly reasons: readonly OutsideReason[] }>): OutsideReason[] {
  const all = new Set([...parts].flatMap((part) => part.reasons));
  return OUTSIDE_REASONS.filter((reason) => all.has(reason));
}
