/**
 * Response-pattern rules of unproctored administration
 * (docs/design/administration-conditions.md). The constants are
 * `model.v1.json`'s `conditions`; nothing here changes scoring.
 *
 * Every flag is advisory: it is computed in the browser from data stored in
 * the browser, which the person using it can change or remove.
 */
import { OPTION_COUNT, type Model } from "../data/schemas.ts";
import type { SessionResponse } from "./engine.ts";
import { optionOrder } from "./options.ts";

/** A count of items and the count at which the rule flags. */
export interface PatternCount {
  readonly count: number;
  readonly threshold: number;
}

/** The longest run of one display position and the run at which the rule flags. */
export interface PatternRun {
  readonly run: number;
  readonly threshold: number;
}

/** What `computeResult` reports about the answering pattern. */
export interface Patterns {
  /** Answers (not timeouts) given in under `conditions.rapid.seconds`. */
  readonly rapid: PatternCount;
  /** Timed-out items. */
  readonly unanswered: PatternCount;
  /** Longest run of one display position; a timeout ends a run. */
  readonly samePosition: PatternRun;
}

/**
 * The same share of the form as `count` of `of`: ceil(n·count/of), in
 * integer arithmetic. 16 → 4, 24 → 6, 64 → 16 for 4 of 16.
 */
export function shareThreshold(n: number, count: number, of: number): number {
  return Math.floor((n * count + of - 1) / of);
}

/**
 * Bound on the chance of a run of at least `run` equal positions among `n`
 * independent uniform positions over `options` choices (a union bound):
 * (n − run + 1)·options^(1 − run).
 */
export function runChanceBound(n: number, run: number, options: number = OPTION_COUNT): number {
  return Math.max(0, n - run + 1) * options ** (1 - run);
}

/**
 * L(n): the smallest run length whose chance bound is at most `maxFalseFlag`.
 * 13 for n = 24 and 14 for n = 64 with p = 1e-6 and four options. Above n no
 * run is possible, so the result is at most n + 1.
 */
export function runThreshold(n: number, maxFalseFlag: number, options: number = OPTION_COUNT): number {
  let run = 1;
  while (run <= n && runChanceBound(n, run, options) > maxFalseFlag) run++;
  return run;
}

/** The display position of each response; null for a timeout. */
export function displayPositions(seed: number, responses: readonly SessionResponse[]): (number | null)[] {
  return responses.map((r) => {
    if (r.timedOut || r.optionIndex === null) return null;
    const position = optionOrder(seed, r.itemId).indexOf(r.optionIndex);
    return position < 0 ? null : position;
  });
}

/** Longest run of one position; a null ends the run. */
export function longestRun(positions: readonly (number | null)[]): number {
  let best = 0;
  let run = 0;
  let last: number | null = null;
  for (const p of positions) {
    if (p === null) {
      run = 0;
      last = null;
      continue;
    }
    run = p === last ? run + 1 : 1;
    last = p;
    if (run > best) best = run;
  }
  return best;
}

/** The pattern counts of the responses of a form of `n` items. */
export function detectPatterns(
  responses: readonly SessionResponse[],
  seed: number,
  conditions: Model["conditions"],
  n: number,
): Patterns {
  const rapidMs = conditions.rapid.seconds * 1000;
  return {
    rapid: {
      count: responses.filter((r) => !r.timedOut && r.rtMs < rapidMs).length,
      threshold: shareThreshold(n, conditions.rapid.count, conditions.rapid.of),
    },
    unanswered: {
      count: responses.filter((r) => r.timedOut).length,
      threshold: shareThreshold(n, conditions.unanswered.count, conditions.unanswered.of),
    },
    samePosition: {
      run: longestRun(displayPositions(seed, responses)),
      threshold: runThreshold(n, conditions.samePosition.maxFalseFlag),
    },
  };
}

/** The pattern flags derived from the counts. */
export function patternFlags(patterns: Patterns): { rapid: boolean; unanswered: boolean; samePosition: boolean } {
  return {
    rapid: patterns.rapid.count >= patterns.rapid.threshold,
    unanswered: patterns.unanswered.count >= patterns.unanswered.threshold,
    samePosition: patterns.samePosition.run >= patterns.samePosition.threshold,
  };
}

/** The notes the result screens show, in the order they show them. */
export const CLAIM_NOTES = ["extended", "timeout", "unanswered", "rapid", "samePosition", "retake"] as const;
export type ClaimNote = (typeof CLAIM_NOTES)[number];

/**
 * The notes for a result, in order: `extended`, then `timeout` or
 * `unanswered`, then `rapid`, `samePosition`, `retake`. `unanswered` implies
 * a timeout and carries the timeout note's content, so `timeout` is left out
 * when `unanswered` is set.
 */
export function claimNotes(flags: {
  readonly extended: boolean;
  readonly timedOut: boolean;
  readonly unanswered: boolean;
  readonly rapid: boolean;
  readonly samePosition: boolean;
  readonly retake: boolean;
}): ClaimNote[] {
  const notes: ClaimNote[] = [];
  if (flags.extended) notes.push("extended");
  if (flags.unanswered) notes.push("unanswered");
  else if (flags.timedOut) notes.push("timeout");
  if (flags.rapid) notes.push("rapid");
  if (flags.samePosition) notes.push("samePosition");
  if (flags.retake) notes.push("retake");
  return notes;
}
