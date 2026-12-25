import type { CorrectedEstimate } from "../../core/irt/correction.ts";
import type { NormedScore } from "../../core/norms/norms.ts";
import { buildShareCard, iqRange, type ShareCard } from "../../core/share/card.ts";
import { MAX_FAILED_REFIT_SHARE } from "../../core/vocabulary/acceptance.ts";
import { normedIq } from "../../core/vocabulary/norms.ts";
import type { VocabData, VocabStatus } from "../../core/vocabulary/schemas.ts";
import { buildVocabShare, type VocabShare } from "../../core/vocabulary/share.ts";
import type { FormatVars, MessageKey, Translate } from "../../i18n/index.ts";
import { edgeText, formatDecimal, formatScoreBound, formatThetaBound, thetaInterval } from "../format.ts";
import { estimateCard, thetaCard } from "../shareCard.ts";

/** The text of one missed condition: its value and threshold, and the failed-refit share when that caused the miss. */
export function conditionText(t: Translate, condition: VocabStatus["conditions"][number]): string {
  const key: MessageKey = `vocab.condition.${condition.id}`;
  const text = t(key, { value: formatDecimal(condition.value, 4), threshold: formatDecimal(condition.threshold, 2) });
  if (!("refits" in condition)) return text;
  const share = condition.refits.failed / condition.refits.total;
  if (share <= MAX_FAILED_REFIT_SHARE) return text;
  return `${text}${t("vocab.conditionName.separator")}${t("vocab.condition.refits", {
    share: formatDecimal(share, 4),
    maxShare: formatDecimal(condition.maxFailedShare, 2),
  })}`;
}

/** The norm group's IQ-style value of the corrected θ, or null without norms. */
export function iqOf(data: VocabData, corrected: CorrectedEstimate): NormedScore | null {
  return data.scale.norms ? normedIq(corrected, data.scale.norms) : null;
}

type ShareOptions = { readonly count: number; readonly includeTheta: boolean; readonly includeEstimate: boolean; readonly outside: boolean; readonly experimental: boolean };

/** The norm's age range, for the limits line. */
function ages(data: VocabData): FormatVars {
  const norms = data.scale.norms;
  return norms ? { ageMin: norms.reference.ageMin, ageMax: norms.reference.ageMax } : {};
}

/** The share text of a result in the display language. */
export function shareFor(t: Translate, data: VocabData, corrected: CorrectedEstimate, options: ShareOptions): VocabShare {
  const theta = formatThetaBound(corrected.theta, t);
  const iq = options.includeEstimate ? iqOf(data, corrected) : null;
  const edge = iq ? edgeText(iq.lo, iq.hi, t) : null;
  const value =
    iq && data.scale.norms
      ? edge !== null
        ? t("vocab.share.value.edge", { iq: formatScoreBound(iq.value, t), edge })
        : t(options.outside ? "vocab.share.value.outside" : "vocab.share.value", {
            iq: formatScoreBound(iq.value, t),
            lo: formatScoreBound(iq.lo, t),
            hi: formatScoreBound(iq.hi, t),
          })
      : null;
  // The norm's limits and the comparison note qualify the named value; without it neither applies.
  return buildVocabShare(
    {
      line: t("vocab.share.line", { count: options.count }),
      lineWithTheta: t("vocab.share.lineWithTheta", { count: options.count, theta }),
      lineShort: t("vocab.share.lineShort"),
      lineShortWithTheta: t("vocab.share.lineShortWithTheta", { theta }),
      value,
      qualifications: [
        ...(value ? [t("vocab.share.limits", ages(data)), t("vocab.share.notComparable")] : []),
        ...(options.experimental ? [t("vocab.share.experimental")] : []),
      ],
      separator: t("vocab.share.separator"),
    },
    options.includeTheta,
  );
}

/**
 * The share image of a result (#47): the same boxes as the text, with the
 * result screen's labels and intervals, and the same qualifying lines as the
 * text. θ is never dropped here, as the image has no length limit.
 */
export function cardFor(t: Translate, data: VocabData, corrected: CorrectedEstimate, options: ShareOptions): ShareCard {
  const norms = data.scale.norms;
  const iq = options.includeEstimate ? iqOf(data, corrected) : null;
  const estimate = iq && norms ? estimateCard(t, t("vocab.result.iq"), iq, options.outside, iqRange(norms)) : null;
  return buildShareCard({
    title: t("vocab.share.image.title", { count: options.count }),
    estimate,
    theta: options.includeTheta
      ? thetaCard(
          t,
          t("vocab.result.scoreLabel"),
          {
            value: formatThetaBound(corrected.theta, t),
            ...thetaInterval(corrected, t),
          },
          options.outside,
        )
      : null,
    notes: [
      ...(estimate ? [t("vocab.share.limits", ages(data)), t("vocab.share.notComparable")] : []),
      ...(options.experimental ? [t("vocab.share.experimental")] : []),
    ],
  });
}
