import type { ScodeNote } from "../../core/symbol-coding/conditions.ts";
import type { ScodeReading } from "../../core/symbol-coding/norms.ts";
import { missedConditions, type ScData, type ScStatus } from "../../core/symbol-coding/schemas.ts";
import { buildScodeShare, type ScodeShare } from "../../core/symbol-coding/share.ts";
import type { Position } from "../../core/symbol-coding/table.ts";
import type { ScorePoint } from "../../core/norms/norms.ts";
import { buildShareCard, iqRange, type ShareCard } from "../../core/share/card.ts";
import type { FormatVars, MessageKey, Translate } from "../../i18n/index.ts";
import { edgeText, formatDecimal, formatInteger, formatScore, formatTheta, type intervalText } from "../format.ts";
import { estimateCard, thetaCard } from "../shareCard.ts";
import { formatCount, womenShare } from "./method.ts";
import { taskVars } from "./paths.ts";

/** A table position as a signed z with two decimals, with the bound text ("−2.99 or below") at an open end. */
export function formatZ(position: Position, t: Translate): string {
  const value = formatTheta(position.z);
  if (position.kind === "high") return t("norm.result.atOrAbove", { value });
  if (position.kind === "low") return t("norm.result.atOrBelow", { value });
  return value;
}

/** The z's interval, for `intervalText`. */
export function zInterval(pooled: Pick<ScodeReading, "zLo" | "zHi">, t: Translate): Parameters<typeof intervalText>[0] {
  const bound = (p: Position) => ({ bound: p.kind === "high" ? "atOrAbove" : p.kind === "low" ? "atOrBelow" : null }) as const;
  return { lo: formatZ(pooled.zLo, t), hi: formatZ(pooled.zHi, t), edge: edgeText(bound(pooled.zLo), bound(pooled.zHi), t) };
}

/** An estimated score in the share text: the short bound form ("≥145") at a display bound, so the longest case fits the length limit. */
export function formatShareBound(point: ScorePoint, t: Translate): string {
  const value = formatScore(point.value);
  if (point.bound === "atOrAbove") return t("scode.share.atOrAbove", { value });
  if (point.bound === "atOrBelow") return t("scode.share.atOrBelow", { value });
  return value;
}

/** The text of one missed condition: its value and threshold. */
export function conditionText(t: Translate, condition: ScStatus["conditions"][number]): string {
  const key: MessageKey = `scode.condition.${condition.id}`;
  return t(key, { value: formatDecimal(condition.value, 4), threshold: formatDecimal(condition.threshold, 2) });
}

/** The reference sample's values for the limits and the details text. */
export function referenceVars(norms: NonNullable<ScData["scale"]["norms"]>): FormatVars {
  const r = norms.reference;
  return { n: formatInteger(r.n), ageMin: r.ageMin, ageMax: r.ageMax, ageMedian: formatCount(r.ageMedian), women: womenShare(r) };
}

/**
 * The share text of a result in the display language. With the value line,
 * the norm's limits, the not-comparable line and, when a flag is set, its
 * note follow it; the experimental line names the missed conditions by their
 * ids. The age band chosen on the details screen never enters it.
 */
export function shareFor(
  t: Translate,
  data: ScData,
  pooled: ScodeReading,
  options: {
    readonly includeZ: boolean;
    readonly includeEstimate: boolean;
    readonly notes: readonly ScodeNote[];
    readonly experimental: boolean;
  },
): ScodeShare {
  const z = formatZ(pooled.z, t);
  const norms = data.scale.norms;
  const outside = options.notes.length > 0;
  const edge = edgeText(pooled.iq.lo, pooled.iq.hi, t);
  const value =
    options.includeEstimate && norms
      ? edge !== null
        ? t("scode.share.value.edge", { iq: formatShareBound(pooled.iq.value, t), edge })
        : t(outside ? "scode.share.value.outside" : "scode.share.value", {
            iq: formatShareBound(pooled.iq.value, t),
            lo: formatShareBound(pooled.iq.lo, t),
            hi: formatShareBound(pooled.iq.hi, t),
          })
      : null;
  const qualifications = qualificationsFor(t, data, { hasValue: value !== null, notes: options.notes, experimental: options.experimental });
  const vars = taskVars(data);
  return buildScodeShare(
    {
      line: t("scode.share.line", vars),
      lineWithZ: t("scode.share.lineWithZ", { ...vars, z }),
      lineShort: t("scode.share.lineShort"),
      lineShortWithZ: t("scode.share.lineShortWithZ", { z }),
      value,
      qualifications,
      separator: t("scode.share.separator"),
    },
    options.includeZ,
  );
}

/** The lines that qualify a shared value, for the text and the image alike. */
function qualificationsFor(
  t: Translate,
  data: ScData,
  options: { readonly hasValue: boolean; readonly notes: readonly ScodeNote[]; readonly experimental: boolean },
): string[] {
  const norms = data.scale.norms;
  const qualifications: string[] = [];
  // The norm's limits, the comparison note and the flags' notes qualify the named value; without it none applies.
  if (options.hasValue && norms) {
    qualifications.push(t("scode.share.limits", { ageMin: norms.reference.ageMin, ageMax: norms.reference.ageMax }), t("scode.share.notComparable"));
    if (options.notes.length > 0) {
      qualifications.push(t("scode.share.notes", { notes: options.notes.map((n) => t(`scode.share.note.${n}`)).join(t("scode.share.noteSeparator")) }));
    }
  }
  if (options.experimental) {
    qualifications.push(t("scode.share.experimental", { ids: missedConditions(data.status).join(t("scode.share.idSeparator")) }));
  }
  return qualifications;
}

/**
 * The share image of a result (#47): the same boxes as the text, with the
 * result screen's labels and intervals (the long bound form, as the image has
 * no length limit) and the same qualifying lines as the text.
 */
export function cardFor(
  t: Translate,
  data: ScData,
  pooled: ScodeReading,
  options: {
    readonly includeZ: boolean;
    readonly includeEstimate: boolean;
    readonly notes: readonly ScodeNote[];
    readonly experimental: boolean;
  },
): ShareCard {
  const norms = data.scale.norms;
  const outside = options.notes.length > 0;
  const estimate =
    options.includeEstimate && norms ? estimateCard(t, t("scode.result.iq"), pooled.iq, outside, iqRange(norms)) : null;
  return buildShareCard({
    title: t("scode.share.image.title", taskVars(data)),
    estimate,
    theta: options.includeZ
      ? thetaCard(
          t,
          t("scode.result.scoreLabel"),
          { value: formatZ(pooled.z, t), ...zInterval(pooled, t) },
          outside,
        )
      : null,
    notes: qualificationsFor(t, data, { hasValue: estimate !== null, notes: options.notes, experimental: options.experimental }),
  });
}
