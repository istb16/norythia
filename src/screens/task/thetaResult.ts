import type { CorrectedEstimate } from "../../core/irt/correction.ts";
import { normedIq, type NormedScore, type TaskNorms } from "../../core/norms/norms.ts";
import { buildShareCard, iqRange, type ShareCard } from "../../core/share/card.ts";
import { buildTaskShare, type TaskShare } from "../../core/share/taskShare.ts";
import type { MessageKey, Translate } from "../../i18n/index.ts";
import { edgeText, formatDecimal, formatScoreBound, formatThetaBound, thetaInterval } from "../format.ts";
import { estimateCard, thetaCard } from "../shareCard.ts";

/** The catalog prefixes of the tasks that show a θ and one IQ-style value of their own norm group. */
export type ThetaPrefix = "sspan" | "mrot" | "vocab";

/** What a task's result reads of its data: the norms of its one reference group, or null. */
export interface ThetaTaskData {
  readonly scale: { readonly norms: (TaskNorms & { readonly reference: { readonly ageMin: number; readonly ageMax: number } }) | null };
}

/** An acceptance condition as `status.v1.json` stores it. */
type Condition = {
  readonly id: "A1" | "A2" | "A3" | "A4";
  readonly value: number;
  readonly threshold: number;
  readonly refits?: { readonly total: number; readonly failed: number };
  readonly maxFailedShare?: number;
};

export type ThetaShareOptions = {
  /** Trials or items of the form taken. */
  readonly count: number;
  readonly includeTheta: boolean;
  readonly includeEstimate: boolean;
  readonly outside: boolean;
  readonly experimental: boolean;
};

/** The norm group's IQ-style value of the corrected θ, or null without norms. */
export function iqOf(data: ThetaTaskData, corrected: CorrectedEstimate): NormedScore | null {
  return data.scale.norms ? normedIq(corrected, data.scale.norms) : null;
}

/**
 * The text of one missed condition: its value and threshold, and the
 * failed-refit share, after `separator`, when it is above the condition's
 * limit and so caused the miss.
 */
export function thetaConditionText(t: Translate, prefix: ThetaPrefix, condition: Condition, separator: MessageKey): string {
  const text = t(`${prefix}.condition.${condition.id}`, { value: formatDecimal(condition.value, 4), threshold: formatDecimal(condition.threshold, 2) });
  const { refits, maxFailedShare } = condition;
  if (refits === undefined || maxFailedShare === undefined) return text;
  const share = refits.failed / refits.total;
  if (share <= maxFailedShare) return text;
  return `${text}${t(separator)}${t(`${prefix}.condition.refits`, { share: formatDecimal(share, 4), maxShare: formatDecimal(maxFailedShare, 2) })}`;
}

/** The lines that qualify a shared value, for the text and the image alike. */
function qualifications(t: Translate, prefix: ThetaPrefix, data: ThetaTaskData, hasValue: boolean, experimental: boolean): string[] {
  const norms = data.scale.norms;
  return [
    // The norm's limits and the comparison note qualify the named value; without it neither applies.
    ...(hasValue && norms
      ? [t(`${prefix}.share.limits`, { ageMin: norms.reference.ageMin, ageMax: norms.reference.ageMax }), t(`${prefix}.share.notComparable`)]
      : []),
    ...(experimental ? [t(`${prefix}.share.experimental`)] : []),
  ];
}

/** The share text of a result in the display language. */
export function thetaShare(t: Translate, prefix: ThetaPrefix, data: ThetaTaskData, corrected: CorrectedEstimate, options: ThetaShareOptions): TaskShare {
  const { count, outside } = options;
  const theta = formatThetaBound(corrected.theta, t);
  const iq = options.includeEstimate ? iqOf(data, corrected) : null;
  const edge = iq ? edgeText(iq.lo, iq.hi, t) : null;
  let value: string | null = null;
  if (iq && edge !== null) {
    value = t(`${prefix}.share.value.edge`, { iq: formatScoreBound(iq.value, t), edge });
  } else if (iq) {
    value = t(outside ? `${prefix}.share.value.outside` : `${prefix}.share.value`, {
      iq: formatScoreBound(iq.value, t),
      lo: formatScoreBound(iq.lo, t),
      hi: formatScoreBound(iq.hi, t),
    });
  }
  return buildTaskShare(
    {
      line: t(`${prefix}.share.line`, { count }),
      lineWithTheta: t(`${prefix}.share.lineWithTheta`, { count, theta }),
      lineShort: t(`${prefix}.share.lineShort`),
      lineShortWithTheta: t(`${prefix}.share.lineShortWithTheta`, { theta }),
      value,
      qualifications: qualifications(t, prefix, data, value !== null, options.experimental),
      separator: t(`${prefix}.share.separator`),
    },
    options.includeTheta,
  );
}

/**
 * The share image of a result (#47): the same boxes as the text, with the
 * result screen's labels and intervals, and the same qualifying lines as the
 * text. θ is never dropped here, as the image has no length limit.
 */
export function thetaShareCard(t: Translate, prefix: ThetaPrefix, data: ThetaTaskData, corrected: CorrectedEstimate, options: ThetaShareOptions): ShareCard {
  const norms = data.scale.norms;
  const iq = options.includeEstimate ? iqOf(data, corrected) : null;
  const estimate = iq && norms ? estimateCard(t, t(`${prefix}.result.iq`), iq, options.outside, iqRange(norms)) : null;
  return buildShareCard({
    title: t(`${prefix}.share.image.title`, { count: options.count }),
    estimate,
    theta: options.includeTheta
      ? thetaCard(t, t(`${prefix}.result.scoreLabel`), { value: formatThetaBound(corrected.theta, t), ...thetaInterval(corrected, t) }, options.outside)
      : null,
    notes: qualifications(t, prefix, data, estimate !== null, options.experimental),
  });
}
