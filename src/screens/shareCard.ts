import type { NormedScore } from "../core/norms/norms.ts";
import type { CardAxis, CardInput, CardValue } from "../core/share/card.ts";
import type { Translate } from "../i18n/index.ts";
import { formatScore, formatScoreBound } from "./format.ts";

/**
 * The share image's estimate (#47) in the result screen's own words: the
 * named label, the value and the interval text of the result screen, and the
 * value's place on the display range.
 */
export function estimateCard(
  t: Translate,
  label: string,
  iq: NormedScore,
  outside: boolean,
  range: { readonly min: number; readonly max: number },
): NonNullable<CardInput["estimate"]> {
  const axis: CardAxis = {
    value: iq.value.value,
    lo: iq.lo.value,
    hi: iq.hi.value,
    min: range.min,
    max: range.max,
    minLabel: formatScore(range.min),
    maxLabel: formatScore(range.max),
  };
  return {
    label,
    value: formatScoreBound(iq.value, t),
    interval: t(outside ? "norm.result.interval.outside" : "norm.result.interval", {
      lo: formatScoreBound(iq.lo, t),
      hi: formatScoreBound(iq.hi, t),
    }),
    axis,
  };
}

/** The share image's θ (or z) line, already formatted, with the result screen's interval text. */
export function thetaCard(
  t: Translate,
  label: string,
  point: { readonly value: string; readonly lo: string; readonly hi: string },
  outside: boolean,
): CardValue {
  return {
    label,
    value: point.value,
    interval: t(outside ? "result.interval.outside" : "result.interval", { lo: point.lo, hi: point.hi }),
  };
}
