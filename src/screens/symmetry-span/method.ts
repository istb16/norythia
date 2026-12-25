import { RETAKE_DAYS } from "../../config.ts";
import { MAX_ATTEMPT } from "../../core/symmetry-span/engine.ts";
import { formLength, formModel, missedConditions, type SspanData } from "../../core/symmetry-span/schemas.ts";
import type { FormatVars, MessageKey, Translate } from "../../i18n/index.ts";
import { formatPercent } from "../format.ts";
import { estimationVars, thetaNormVars } from "../methodVars.ts";
import { taskVars } from "./paths.ts";

/** The method sections of the symmetry span task in display order; the last three need norms. */
export const SSPAN_METHOD_SECTIONS = [
  "task",
  "short",
  "scoring",
  "model",
  "estimation",
  "interval",
  "deadline",
  "conditions",
  "reference",
  "status",
  "norms",
  "normsScale",
  "limits",
] as const;

export type SspanMethodSection = (typeof SSPAN_METHOD_SECTIONS)[number];

const NORM_SECTIONS: ReadonlySet<SspanMethodSection> = new Set(["norms", "normsScale", "limits"]);

/** The sections shown for these files: the norm sections only when the scale carries norms. */
export function sspanSections(data: Pick<SspanData, "scale">): SspanMethodSection[] {
  return SSPAN_METHOD_SECTIONS.filter((s) => data.scale.norms !== null || !NORM_SECTIONS.has(s));
}

/** The body key of a section; the status section depends on whether every condition was met. */
export function sspanBodyKey(section: SspanMethodSection, data: Pick<SspanData, "status">): MessageKey {
  if (section === "status") return missedConditions(data.status).length > 0 ? "sspan.method.status.missed" : "sspan.method.status.met";
  return `sspan.method.${section as Exclude<SspanMethodSection, "status">}`;
}

/** Seconds from milliseconds ("1", "2.5"). */
function seconds(ms: number): string {
  return String(ms / 1000);
}

/**
 * Placeholder values for the `sspan.method.*` text, all taken from the loaded
 * files so the explanation cannot drift from the data. The norm values are
 * present only when the scale carries norms.
 */
export function sspanMethodVars(t: Translate, data: SspanData): FormatVars {
  const { model, correction, items, status } = data;
  const order =
    model.trialOrder === "fixed"
      ? t("sspan.method.order.fixed", { list: (model.fixedOrder ?? []).join(", ") })
      : t(`sspan.method.order.${model.trialOrder}`);
  const short = formModel(model, "short");
  const shortOrder =
    model.trialOrder === "fixed"
      ? t("sspan.method.order.fixed", { list: (short.fixedOrder ?? []).join(", ") })
      : t(`sspan.method.order.${model.trialOrder}`);
  const missed = missedConditions(status)
    .map((id) => t(`sspan.conditionName.${id}`))
    .join(t("sspan.conditionName.separator"));
  return {
    ...taskVars(data),
    order,
    shortOrder,
    shortCount: formLength(items, model, "short"),
    shortOccurrences: short.occurrencesPerSetSize,
    squareMs: model.timing.squareMs,
    gapMs: model.timing.gapMs,
    ...estimationVars(model.quadrature, correction.theta),
    practiceJudgments: model.processingLimit.practiceJudgments,
    sdKind: t(`sspan.method.sd.${model.processingLimit.sdKind}`),
    sdMultiplier: model.processingLimit.sdMultiplier,
    minSeconds: seconds(model.processingLimit.minMs),
    maxSeconds: seconds(model.processingLimit.maxMs),
    minAccuracy: formatPercent(model.conditions.processing.minAccuracy),
    maxAttempt: MAX_ATTEMPT,
    retakeDays: RETAKE_DAYS,
    n: items.parameterSource.n,
    missed,
    ...thetaNormVars(data.scale.norms),
  };
}
