import type { CorrectedEstimate } from "../../core/irt/correction.ts";
import type { NormedScore } from "../../core/norms/norms.ts";
import { MAX_FAILED_REFIT_SHARE } from "../../core/symmetry-span/acceptance.ts";
import { normedIq } from "../../core/symmetry-span/norms.ts";
import type { SspanData, SspanStatus } from "../../core/symmetry-span/schemas.ts";
import { buildSspanShare, type SspanShare } from "../../core/symmetry-span/share.ts";
import { buildShareCard, iqRange, type ShareCard } from "../../core/share/card.ts";
import type { FormatVars, MessageKey, Translate } from "../../i18n/index.ts";
import { edgeText, formatDecimal, formatScoreBound, formatThetaBound, thetaInterval } from "../format.ts";
import { estimateCard, thetaCard } from "../shareCard.ts";

/** The text of one missed condition: its value and threshold, and the failed-refit share when that caused the miss. */
export function conditionText(t: Translate, condition: SspanStatus["conditions"][number]): string {
  const key: MessageKey = `sspan.condition.${condition.id}`;
  const text = t(key, { value: formatDecimal(condition.value, 4), threshold: formatDecimal(condition.threshold, 2) });
  if (!("refits" in condition)) return text;
  const share = condition.refits.failed / condition.refits.total;
  if (share <= MAX_FAILED_REFIT_SHARE) return text;
  return `${text}${t("sspan.share.separator")}${t("sspan.condition.refits", {
    share: formatDecimal(share, 4),
    maxShare: formatDecimal(condition.maxFailedShare, 2),
  })}`;
}

/** The norm group's IQ-style value of the corrected θ, or null without norms. */
export function iqOf(data: SspanData, corrected: CorrectedEstimate): NormedScore | null {
  return data.scale.norms ? normedIq(corrected, data.scale.norms) : null;
}

/** The share text of a result in the display language. */
export function shareFor(
  t: Translate,
  data: SspanData,
  corrected: CorrectedEstimate,
  options: { readonly count: number; readonly includeTheta: boolean; readonly includeEstimate: boolean; readonly outside: boolean; readonly experimental: boolean },
): SspanShare {
  const theta = formatThetaBound(corrected.theta, t);
  const iq = options.includeEstimate ? iqOf(data, corrected) : null;
  const norms = data.scale.norms;
  const edge = iq ? edgeText(iq.lo, iq.hi, t) : null;
  const value =
    iq && norms
      ? edge !== null
        ? t("sspan.share.value.edge", { iq: formatScoreBound(iq.value, t), edge })
        : t(options.outside ? "sspan.share.value.outside" : "sspan.share.value", {
            iq: formatScoreBound(iq.value, t),
            lo: formatScoreBound(iq.lo, t),
            hi: formatScoreBound(iq.hi, t),
          })
      : null;
  // The norm's limits and the comparison note qualify the named value; without it neither applies.
  const ages: FormatVars = norms ? { ageMin: norms.reference.ageMin, ageMax: norms.reference.ageMax } : {};
  return buildSspanShare(
    {
      line: t("sspan.share.line", { count: options.count }),
      lineWithTheta: t("sspan.share.lineWithTheta", { count: options.count, theta }),
      lineShort: t("sspan.share.lineShort"),
      lineShortWithTheta: t("sspan.share.lineShortWithTheta", { theta }),
      value,
      qualifications: [
        ...(value ? [t("sspan.share.limits", ages), t("sspan.share.notComparable")] : []),
        ...(options.experimental ? [t("sspan.share.experimental")] : []),
      ],
      separator: t("sspan.share.separator"),
    },
    options.includeTheta,
  );
}

/**
 * The share image of a result (#47): the same boxes as the text, with the
 * result screen's labels and intervals, and the same qualifying lines as the
 * text. θ is never dropped here, as the image has no length limit.
 */
export function cardFor(
  t: Translate,
  data: SspanData,
  corrected: CorrectedEstimate,
  options: { readonly count: number; readonly includeTheta: boolean; readonly includeEstimate: boolean; readonly outside: boolean; readonly experimental: boolean },
): ShareCard {
  const norms = data.scale.norms;
  const iq = options.includeEstimate ? iqOf(data, corrected) : null;
  const estimate = iq && norms ? estimateCard(t, t("sspan.result.iq"), iq, options.outside, iqRange(norms)) : null;
  const ages: FormatVars = norms ? { ageMin: norms.reference.ageMin, ageMax: norms.reference.ageMax } : {};
  return buildShareCard({
    title: t("sspan.share.image.title", { count: options.count }),
    estimate,
    theta: options.includeTheta
      ? thetaCard(
          t,
          t("sspan.result.scoreLabel"),
          {
            value: formatThetaBound(corrected.theta, t),
            ...thetaInterval(corrected, t),
          },
          options.outside,
        )
      : null,
    notes: [
      ...(estimate ? [t("sspan.share.limits", ages), t("sspan.share.notComparable")] : []),
      ...(options.experimental ? [t("sspan.share.experimental")] : []),
    ],
  });
}
