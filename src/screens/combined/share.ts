import type { Composite, CompositeScale } from "../../core/composite/compute.ts";
import type { NormedScore } from "../../core/norms/norms.ts";
import { buildShareCard, iqRange, type CardValue, type ShareCard } from "../../core/share/card.ts";
import { HASHTAG, SITE_URL } from "../../config.ts";
import type { Locale, Translate } from "../../i18n/index.ts";
import { formatScore, formatScoreBound } from "../format.ts";

/**
 * The share text and image of the standard mode's result (#18): the
 * composite in the standard mode's own short words, as the result card shows
 * it (the deviation-style value too in the Japanese display), with the
 * caution line on the image. The post text holds the values alone (owner's
 * decision 2026-12-25); once a task was taken in its Detailed form it adds
 * each interval and the caution line. No task's value and no reference name:
 * those stay on the result screens.
 */
export interface CompositeShare {
  readonly text: string;
  readonly card: ShareCard;
}

export type ShareOptions = {
  /** A mark makes the intervals a rough guide only. */
  readonly outside: boolean;
  /** A task of the composite was taken in its Detailed form. */
  readonly detailed: boolean;
};

function valueLine(t: Translate, key: "std.share.iq" | "std.share.deviation", score: NormedScore, { outside, detailed }: ShareOptions): string {
  if (!detailed) return t(`${key}Plain`, { value: formatScoreBound(score.value, t) });
  return t(outside ? `${key}Outside` : key, {
    value: formatScoreBound(score.value, t),
    lo: formatScoreBound(score.lo, t),
    hi: formatScoreBound(score.hi, t),
  });
}

function cardValue(t: Translate, label: string, score: NormedScore, outside: boolean): CardValue {
  return {
    label,
    value: formatScoreBound(score.value, t),
    interval: t(outside ? "std.result.rangeOutside" : "std.result.range", { lo: formatScoreBound(score.lo, t), hi: formatScoreBound(score.hi, t) }),
  };
}

export function compositeShare(t: Translate, locale: Locale, composite: Composite, scale: CompositeScale, options: ShareOptions, url: string = SITE_URL): CompositeShare {
  const { outside, detailed } = options;
  const withDeviation = locale === "ja";
  const lines = [
    t("std.share.line"),
    valueLine(t, "std.share.iq", composite.iq, options),
    ...(withDeviation ? [valueLine(t, "std.share.deviation", composite.deviation, options)] : []),
    ...(detailed ? [t("std.share.caution")] : []),
  ];
  const range = iqRange(scale);
  const iq = composite.iq;
  const card = buildShareCard({
    title: t("std.share.image.title"),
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
    theta: withDeviation ? cardValue(t, t("std.result.deviation"), composite.deviation, outside) : null,
    notes: [t("std.share.caution")],
  });
  return { text: `${lines.join("\n")}\n${url} ${HASHTAG}`, card };
}
