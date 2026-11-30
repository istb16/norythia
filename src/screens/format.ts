import { CATALOGS, type MessageKey } from "../i18n/index.ts";

/** θ with a sign and 2 decimals ("+0.25", "-1.10", "0.00"). Rounding happens only here. */
export function formatTheta(theta: number): string {
  const rounded = Math.round(theta * 100) / 100;
  if (rounded === 0) return "0.00";
  return `${rounded > 0 ? "+" : ""}${rounded.toFixed(2)}`;
}

/** Interval bound with 2 decimals, signed like `formatTheta`. */
export const formatBound = formatTheta;

/** Milliseconds as seconds with one decimal. */
export function formatSeconds(ms: number): string {
  return (ms / 1000).toFixed(1);
}

/** Narrows a data-file string to a catalog key. */
export function isMessageKey(key: string): key is MessageKey {
  return Object.hasOwn(CATALOGS.ja, key);
}
