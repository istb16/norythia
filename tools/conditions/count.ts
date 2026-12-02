import { shareThreshold } from "../../src/core/session/conditions.ts";
import type { Model } from "../../src/core/data/schemas.ts";

/**
 * Counting of the answering-pattern rules (#16) on the public data, as fixed
 * beforehand in docs/reference/research-notes.md, 「実施条件の規則（#16）」:
 * per participant over all of their trials, before any exclusion. A report
 * only; no result here changes the rule.
 */

/** One trial as the public files record it. */
export interface PublicTrial {
  /** Response time in seconds; an empty string when none was recorded. */
  readonly rt: string;
  /** True when the trial counts as unanswered under the dataset's definition. */
  readonly missing: boolean;
}

/** One participant: their trials and, where the authors recorded it, their fixed-count flags. */
export interface PublicParticipant {
  readonly trials: readonly PublicTrial[];
  /** The authors' fixed-count flags (`mars_rapid`, `mars_missing`); null where the rule equals the share rule. */
  readonly fixed: { readonly rapid: boolean; readonly unanswered: boolean } | null;
}

/** Trials with a recorded `rt` under the rapid limit (the #26 step 1 definition). */
export function rapidCount(trials: readonly PublicTrial[], seconds: number): number {
  return trials.filter((t) => t.rt !== "" && Number(t.rt) < seconds).length;
}

export function missingCount(trials: readonly PublicTrial[]): number {
  return trials.filter((t) => t.missing).length;
}

/** People caught by each rule and by either. */
export interface RuleCounts {
  readonly rapid: number;
  readonly unanswered: number;
  readonly either: number;
}

export interface Tally {
  /** Participants counted (everyone, before exclusion). */
  readonly people: number;
  /** Items of the form. */
  readonly items: number;
  /** Share-rule thresholds for this length: ceil(items·count/of). */
  readonly thresholds: { readonly rapid: number; readonly unanswered: number };
  /** NORYTHIA's share rule. */
  readonly share: RuleCounts;
  /** The fixed count of 4 (the authors' columns in ds-007; the same judgment as the share rule at 16 items). */
  readonly fixed: RuleCounts;
}

function counts(flags: readonly { rapid: boolean; unanswered: boolean }[]): RuleCounts {
  return {
    rapid: flags.filter((f) => f.rapid).length,
    unanswered: flags.filter((f) => f.unanswered).length,
    either: flags.filter((f) => f.rapid || f.unanswered).length,
  };
}

/**
 * Applies the share rule of `conditions` to every participant of a form of
 * `items` items, next to the fixed-count rule. A participant without
 * `fixed` takes the fixed count of `conditions` (4) on their own trials.
 */
export function tally(
  participants: readonly PublicParticipant[],
  items: number,
  conditions: Model["conditions"],
): Tally {
  const { rapid, unanswered } = conditions;
  const thresholds = {
    rapid: shareThreshold(items, rapid.count, rapid.of),
    unanswered: shareThreshold(items, unanswered.count, unanswered.of),
  };
  const share = participants.map((p) => ({
    rapid: rapidCount(p.trials, rapid.seconds) >= thresholds.rapid,
    unanswered: missingCount(p.trials) >= thresholds.unanswered,
  }));
  const fixed = participants.map(
    (p) =>
      p.fixed ?? {
        rapid: rapidCount(p.trials, rapid.seconds) >= rapid.count,
        unanswered: missingCount(p.trials) >= unanswered.count,
      },
  );
  return { people: participants.length, items, thresholds, share: counts(share), fixed: counts(fixed) };
}
