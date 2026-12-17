import { RETAKE_DAYS } from "../../config.ts";
import { formWords, missedConditions, type VocabData } from "../../core/vocabulary/schemas.ts";
import type { FormatVars, MessageKey, Translate } from "../../i18n/index.ts";
import { formatDecimal, formatPercent } from "../format.ts";
import { taskVars } from "./paths.ts";

/** The method sections of the vocabulary task in display order; the last three need norms. */
export const VOCAB_METHOD_SECTIONS = [
  "task",
  "short",
  "scoring",
  "timeCounts",
  "model",
  "estimation",
  "interval",
  "conditions",
  "reference",
  "status",
  "norms",
  "normsScale",
  "limits",
] as const;

export type VocabMethodSection = (typeof VOCAB_METHOD_SECTIONS)[number];

const NORM_SECTIONS: ReadonlySet<VocabMethodSection> = new Set(["norms", "normsScale", "limits"]);

/** The sections shown for these files: the norm sections only when the scale carries norms. */
export function vocabSections(data: Pick<VocabData, "scale">): VocabMethodSection[] {
  return VOCAB_METHOD_SECTIONS.filter((s) => data.scale.norms !== null || !NORM_SECTIONS.has(s));
}

/** The body key of a section; the status section depends on whether every condition was met. */
export function vocabBodyKey(section: VocabMethodSection, data: Pick<VocabData, "status">): MessageKey {
  if (section === "status") return missedConditions(data.status).length > 0 ? "vocab.method.status.missed" : "vocab.method.status.met";
  return `vocab.method.${section as Exclude<VocabMethodSection, "status">}`;
}

/**
 * Placeholder values for the `vocab.method.*` text, all taken from the loaded
 * files so the explanation cannot drift from the data. The norm values are
 * present only when the scale carries norms.
 */
export function vocabMethodVars(t: Translate, data: VocabData): FormatVars {
  const { model, correction, items, status } = data;
  const missed = missedConditions(status)
    .map((id) => t(`vocab.conditionName.${id}`))
    .join(t("vocab.conditionName.separator"));
  const base: FormatVars = {
    ...taskVars(data),
    guessing: formatDecimal(items.guessing),
    gridMin: model.quadrature.min,
    gridMax: model.quadrature.max,
    gridPoints: model.quadrature.points,
    thetaMin: correction.theta[0] ?? NaN,
    thetaMax: correction.theta[correction.theta.length - 1] ?? NaN,
    maxTimeoutShare: formatPercent(model.conditions.maxTimeoutShare),
    minMeanRt: model.conditions.minMeanRtMs,
    retakeDays: RETAKE_DAYS,
    n: items.parameterSource.n,
    missed,
    shortCount: formWords(items, "short").length,
  };
  const norms = data.scale.norms;
  if (!norms) return base;
  const { reference } = norms;
  return {
    ...base,
    normN: reference.n,
    mean: formatDecimal(reference.overall.mean),
    sd: formatDecimal(reference.overall.sd),
    iqMean: norms.scores.iq.mean,
    iqSd: norms.scores.iq.sd,
    allowance: reference.allowance,
    zMin: norms.display.zMin,
    zMax: norms.display.zMax,
    ageMin: reference.ageMin,
    ageMax: reference.ageMax,
  };
}
