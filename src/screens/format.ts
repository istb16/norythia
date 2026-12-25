import type { NormReference } from "../core/data/schemas.ts";
import type { ThetaPoint } from "../core/irt/correction.ts";
import type { ScorePoint } from "../core/norms/norms.ts";
import type { MessageKey, Translate } from "../i18n/index.ts";

/** θ with a sign and 2 decimals ("+0.25", "-1.10", "0.00"). Rounding happens only here. */
export function formatTheta(theta: number): string {
  const rounded = Math.round(theta * 100) / 100;
  if (rounded === 0) return "0.00";
  return `${rounded > 0 ? "+" : ""}${rounded.toFixed(2)}`;
}

/** A data value with a fixed number of decimals (2 by default), for explanatory text. */
export function formatDecimal(value: number, digits = 2): string {
  const fixed = value.toFixed(digits);
  return Number(fixed) === 0 ? (0).toFixed(digits) : fixed;
}

/** A whole number with thousands separators ("311,175"); ja and en group alike. */
export function formatInteger(value: number): string {
  return value.toLocaleString("en-US", { maximumFractionDigits: 0 });
}

/** An estimated score as an integer ("115", "-3"; never "-0"). */
export function formatScore(value: number): string {
  const rounded = Math.round(value);
  return String(rounded === 0 ? 0 : rounded);
}

/** An estimated score, with the bound text ("145 or above") when it sits at a display bound. */
export function formatScoreBound(point: ScorePoint, t: Translate): string {
  const value = formatScore(point.value);
  if (point.bound === "atOrAbove") return t("norm.result.atOrAbove", { value });
  if (point.bound === "atOrBelow") return t("norm.result.atOrBelow", { value });
  return value;
}

/**
 * What stands in for an interval whose two ends are the same open end
 * ("145 or above to 145 or above" says nothing): that the value is the highest
 * or lowest this test can show. Null for every other interval.
 */
export function edgeText(lo: Pick<ScorePoint, "bound">, hi: Pick<ScorePoint, "bound">, t: Translate): string | null {
  if (lo.bound === null || lo.bound !== hi.bound) return null;
  return t(`norm.result.edge.${lo.bound}`);
}

/** The interval line of a θ or z result, or the edge text in its place. */
export function intervalText(
  interval: { readonly lo: string; readonly hi: string; readonly edge: string | null },
  outside: boolean,
  t: Translate,
): string {
  return interval.edge ?? t(outside ? "result.interval.outside" : "result.interval", { lo: interval.lo, hi: interval.hi });
}

/** A corrected θ's interval, for `intervalText`. */
export function thetaInterval(corrected: { readonly lo: ThetaPoint; readonly hi: ThetaPoint }, t: Translate): Parameters<typeof intervalText>[0] {
  return { lo: formatThetaBound(corrected.lo, t), hi: formatThetaBound(corrected.hi, t), edge: edgeText(corrected.lo, corrected.hi, t) };
}

/** A θ point, with the bound text ("+4.00 or above") when it stands for everything beyond it. */
export function formatThetaBound(point: ThetaPoint, t: Translate): string {
  const value = formatTheta(point.value);
  if (point.bound === "atOrAbove") return t("norm.result.atOrAbove", { value });
  if (point.bound === "atOrBelow") return t("norm.result.atOrBelow", { value });
  return value;
}

/** Milliseconds as seconds with one decimal. */
export function formatSeconds(ms: number): string {
  return (ms / 1000).toFixed(1);
}

/** A share as a percentage with no decimals ("85%"). */
export function formatPercent(share: number): string {
  return `${Math.round(share * 100)}%`;
}

/** The catalog name of a reference ("Japanese adults", 「米国の成人」). */
export function referenceName(t: Translate, reference: Pick<NormReference, "id">): string {
  const key: MessageKey = `norm.ref.${reference.id}.name`;
  return t(key);
}
