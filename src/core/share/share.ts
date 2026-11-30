import { HASHTAG, SITE_URL } from "../../config.ts";

/** Weighted length limit of a post on X. */
export const MAX_WEIGHTED_LENGTH = 280;

/** Every URL counts as this many, whatever its length. */
export const URL_WEIGHT = 23;

const INTENT_BASE = "https://x.com/intent/tweet?text=";

const URL_PATTERN = /https?:\/\/[^\s]+/g;

/** Code point ranges that count 1; everything else (CJK, emoji, …) counts 2. */
const LIGHT_RANGES: readonly (readonly [number, number])[] = [
  [0x0000, 0x10ff],
  [0x2000, 0x200d],
  [0x2010, 0x201f],
  [0x2032, 0x2037],
];

/**
 * `"{line}\n{url} #NORYTHIA"`, or `"{line}\n{second}\n{url} #NORYTHIA"` with a
 * second line. Both lines are translated text; no score unless the caller put
 * one in them.
 */
export function buildShareText(line: string, second: string | null = null, url: string = SITE_URL): string {
  const lines = second === null ? [line] : [line, second];
  return `${lines.join("\n")}\n${url} ${HASHTAG}`;
}

function charWeight(codePoint: number): number {
  return LIGHT_RANGES.some(([lo, hi]) => codePoint >= lo && codePoint <= hi) ? 1 : 2;
}

/** Length as X counts it: URLs 23, CJK and other wide characters 2, the rest 1. */
export function weightedLength(text: string): number {
  let total = 0;
  const rest = text.replace(URL_PATTERN, () => {
    total += URL_WEIGHT;
    return "";
  });
  for (const ch of rest) {
    total += charWeight(ch.codePointAt(0) ?? 0);
  }
  return total;
}

export function isOverLimit(text: string): boolean {
  return weightedLength(text) > MAX_WEIGHTED_LENGTH;
}

export function buildIntentUrl(text: string): string {
  return INTENT_BASE + encodeURIComponent(text);
}
