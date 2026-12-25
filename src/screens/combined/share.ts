import type { CompositeScale } from "../../core/composite/compute.ts";
import type { NormedScore } from "../../core/norms/norms.ts";
import { buildShareCard, iqRange, type CardValue, type ShareCard } from "../../core/share/card.ts";
import { HASHTAG, SITE_URL } from "../../config.ts";
import type { Translate } from "../../i18n/index.ts";
import { edgeText, formatScore, formatScoreBound } from "../format.ts";

/**
 * The share text and image of a mode's result (#18): its
 * value in the modes' own short words, as the result card shows
 * it (with the deviation-style value where the card has one), with the
 * caution line on the image. The post text holds the values alone (owner's
 * decision 2026-12-25); once a task was taken in its Detailed form it adds
 * each interval and the caution line. No task's value and no reference name:
 * those stay on the result screens.
 */
export interface CompositeShare {
  readonly text: string;
  readonly card: ShareCard;
}

/** The values shared: the deviation-style one is null where the result does not show it. */
export type ShareScores = { readonly iq: NormedScore; readonly deviation: NormedScore | null };

export type ShareOptions = {
  /** A mark makes the intervals a rough guide only. */
  readonly outside: boolean;
  /** A task of the result was taken in its Detailed form. */
  readonly detailed: boolean;
  /** The image's title; by default the composite's. */
  readonly title?: string;
};

function valueLine(t: Translate, key: "std.share.iq" | "std.share.deviation", score: NormedScore, { outside, detailed }: ShareOptions): string {
  if (!detailed) return t(`${key}Plain`, { value: formatScoreBound(score.value, t) });
  const edge = edgeText(score.lo, score.hi, t);
  if (edge !== null) return t(`${key}Edge`, { value: formatScoreBound(score.value, t), edge });
  return t(outside ? `${key}Outside` : key, {
    value: formatScoreBound(score.value, t),
    lo: formatScoreBound(score.lo, t),
    hi: formatScoreBound(score.hi, t),
  });
}

/** A value's interval as one line: "about 95%" normally, "rough" when a mark makes it a guide only. */
export function rangeText(t: Translate, score: NormedScore, outside: boolean): string {
  return (
    edgeText(score.lo, score.hi, t) ??
    t(outside ? "std.result.rangeOutside" : "std.result.range", { lo: formatScoreBound(score.lo, t), hi: formatScoreBound(score.hi, t) })
  );
}

function cardValue(t: Translate, label: string, score: NormedScore, outside: boolean): CardValue {
  return {
    label,
    value: formatScoreBound(score.value, t),
    interval: rangeText(t, score, outside),
  };
}

export function compositeShare(t: Translate, scores: ShareScores, scale: CompositeScale, options: ShareOptions, url: string = SITE_URL): CompositeShare {
  const { outside, detailed } = options;
  const { iq, deviation } = scores;
  const lines = [
    t("std.share.line"),
    valueLine(t, "std.share.iq", iq, options),
    ...(deviation ? [valueLine(t, "std.share.deviation", deviation, options)] : []),
    ...(detailed ? [t("std.share.caution")] : []),
  ];
  const range = iqRange(scale);
  const card = buildShareCard({
    title: options.title ?? t("std.share.image.title"),
    estimate: {
      ...cardValue(t, t("std.result.iq"), iq, outside),
      axis: {
        value: iq.value.value,
        lo: iq.lo.value,
        hi: iq.hi.value,
        min: range.min,
        max: range.max,
        minLabel: formatScore(range.min),
        maxLabel: formatScore(range.max),
      },
    },
    theta: deviation ? cardValue(t, t("std.result.deviation"), deviation, outside) : null,
    notes: [t("std.share.caution")],
  });
  return { text: `${lines.join("\n")}\n${url} ${HASHTAG}`, card };
}
