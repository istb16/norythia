import { RETAKE_DAYS } from "../../config.ts";
import { correctCount } from "../../core/mental-rotation/content.ts";
import { formBlocks, formLength, missedConditions, type MrotData } from "../../core/mental-rotation/schemas.ts";
import { BLOCK_MAX } from "../../core/mental-rotation/totals.ts";
import type { FormatVars, MessageKey, Translate } from "../../i18n/index.ts";
import { formatDecimal, formatPercent } from "../format.ts";
import { taskVars } from "./paths.ts";

/** The method sections of the mental rotation task in display order; the last three need norms. */
export const MROT_METHOD_SECTIONS = [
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

export type MrotMethodSection = (typeof MROT_METHOD_SECTIONS)[number];

const NORM_SECTIONS: ReadonlySet<MrotMethodSection> = new Set(["norms", "normsScale", "limits"]);

/** The sections shown for these files: the norm sections only when the scale carries norms. */
export function mrotSections(data: Pick<MrotData, "scale">): MrotMethodSection[] {
  return MROT_METHOD_SECTIONS.filter((s) => data.scale.norms !== null || !NORM_SECTIONS.has(s));
}

/** The body key of a section; the status section depends on whether every condition was met. */
export function mrotBodyKey(section: MrotMethodSection, data: Pick<MrotData, "status">): MessageKey {
  if (section === "status") return missedConditions(data.status).length > 0 ? "mrot.method.status.missed" : "mrot.method.status.met";
  return `mrot.method.${section as Exclude<MrotMethodSection, "status">}`;
}

/** The smallest and largest number of alternatives and their correct counts, from the items file. */
export function alternativeVars(data: Pick<MrotData, "items">): FormatVars {
  const counts = data.items.blocks.map((b) => b.alternatives);
  const small = Math.min(...counts);
  const large = Math.max(...counts);
  return {
    alternativesSmall: small,
    alternativesLarge: large,
    correctSmall: correctCount({ alternatives: small }),
    correctLarge: correctCount({ alternatives: large }),
  };
}

/**
 * Placeholder values for the `mrot.method.*` text, all taken from the loaded
 * files so the explanation cannot drift from the data. The norm values are
 * present only when the scale carries norms.
 */
export function mrotMethodVars(t: Translate, data: MrotData): FormatVars {
  const { model, correction, items, status, figures } = data;
  const missed = missedConditions(status)
    .map((id) => t(`mrot.conditionName.${id}`))
    .join(t("mrot.conditionName.separator"));
  const base: FormatVars = {
    ...taskVars(data),
    ...alternativeVars(data),
    cubes: figures.figures[0]?.cubes.length ?? NaN,
    figures: figures.figures.length,
    practice: model.practice.trials,
    blockMax: BLOCK_MAX,
    gridMin: model.quadrature.min,
    gridMax: model.quadrature.max,
    gridPoints: model.quadrature.points,
    thetaMin: correction.theta[0] ?? NaN,
    thetaMax: correction.theta[correction.theta.length - 1] ?? NaN,
    sdTheta: formatDecimal(correction.method.figureMargin.sdTheta),
    minAccuracy: formatPercent(model.conditions.attemptedAccuracy.min),
    clockTolerance: model.clockToleranceMs,
    minStep: model.minStepMs,
    retakeDays: RETAKE_DAYS,
    n: items.parameterSource.n,
    missed,
    shortBlockCount: formBlocks(items, "short").length,
    shortCount: formLength(items, "short"),
    shortBlockNames: formBlocks(items, "short")
      .map((b) => t("mrot.method.short.block", { alternatives: b.alternatives }))
      .join(t("mrot.method.short.separator")),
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
