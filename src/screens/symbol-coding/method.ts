import { RETAKE_DAYS } from "../../config.ts";
import { DIGITS, glyphSetCount } from "../../core/symbol-coding/content.ts";
import { missedConditions, type ScData } from "../../core/symbol-coding/schemas.ts";
import { INTERVAL } from "../../core/symbol-coding/table.ts";
import type { FormatVars, MessageKey, Translate } from "../../i18n/index.ts";
import { formatDecimal, formatInteger, formatPercent } from "../format.ts";
import { taskVars } from "./paths.ts";

/** The method sections of the symbol coding task in display order; the last four need norms. */
const SCODE_METHOD_SECTIONS = [
  "task",
  "scoring",
  "timeCounts",
  "interval",
  "conditions",
  "reference",
  "status",
  "norms",
  "normsScale",
  "ageBands",
  "limits",
] as const;

export type ScodeMethodSection = (typeof SCODE_METHOD_SECTIONS)[number];

const NORM_SECTIONS: ReadonlySet<ScodeMethodSection> = new Set(["interval", "reference", "norms", "normsScale", "ageBands", "limits"]);

/** The sections shown for these files: those that read the norms only when the scale carries them. */
export function scodeSections(data: Pick<ScData, "scale">): ScodeMethodSection[] {
  return SCODE_METHOD_SECTIONS.filter((s) => data.scale.norms !== null || !NORM_SECTIONS.has(s));
}

/** The body key of a section; the status section depends on whether every condition was met. */
export function scodeBodyKey(section: ScodeMethodSection, data: Pick<ScData, "status">): MessageKey {
  if (section === "status") return missedConditions(data.status).length > 0 ? "scode.method.status.missed" : "scode.method.status.met";
  return `scode.method.${section as Exclude<ScodeMethodSection, "status">}`;
}

/** The reference sample's share of women, as a percentage. */
export function womenShare(reference: { readonly n: number; readonly women: number }): string {
  return formatPercent(reference.women / reference.n);
}

/** A number of the data shown as it is when whole, else with one decimal. */
export function formatCount(value: number): string {
  return Number.isInteger(value) ? String(value) : formatDecimal(value, 1);
}

/**
 * Placeholder values for the `scode.method.*` text, all taken from the loaded
 * files so the explanation cannot drift from the data. The norm values are
 * present only when the scale carries norms.
 */
export function scodeMethodVars(t: Translate, data: ScData): FormatVars {
  const { model, status } = data;
  const missed = missedConditions(status)
    .map((id) => t(`scode.conditionName.${id}`))
    .join(t("scode.conditionName.separator"));
  const base: FormatVars = {
    ...taskVars(data),
    digits: DIGITS.length,
    glyphSets: glyphSetCount(data.glyphs),
    practice: model.practiceTrials,
    maxResponses: model.maxResponses,
    minAccuracy: formatPercent(model.conditions.accuracy.min),
    clockTolerance: model.clockToleranceMs,
    minStep: model.minStepMs,
    retakeDays: RETAKE_DAYS,
    missed,
  };
  const norms = data.scale.norms;
  if (!norms) return base;
  const { reference, error } = norms;
  return {
    ...base,
    halfWidth: formatDecimal(error.halfWidth),
    semRaw: formatDecimal(error.semRaw),
    sdRef: formatDecimal(error.sdRef),
    published: formatDecimal(error.published, 3),
    zCrit: formatDecimal(INTERVAL.Z_CRIT),
    rounding: formatDecimal(INTERVAL.ROUNDING, 1),
    normN: formatInteger(reference.n),
    iqMean: norms.scores.iq.mean,
    iqSd: norms.scores.iq.sd,
    zMin: norms.display.zMin,
    zMax: norms.display.zMax,
    allowance: reference.allowance,
    bands: norms.ageBands.length,
    ageMin: reference.ageMin,
    ageMax: reference.ageMax,
    ageMedian: formatCount(reference.ageMedian),
    women: womenShare(reference),
  };
}
