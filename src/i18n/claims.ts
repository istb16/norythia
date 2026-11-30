import { ja } from "./messages/ja.ts";

/**
 * Wording check shared by the catalogs, data texts, page meta, README and docs.
 * DOM-free so that `tools/` can import it.
 *
 * A term passes only when it is negated inside its own sentence: an English
 * negation within the 40 characters before it, or a Japanese negation within
 * the 40 characters after it.
 */
export type Term = { readonly label: string; readonly pattern: RegExp };

export const TERMS: readonly Term[] = [
  { label: "IQ", pattern: /\bIQ\b/g },
  { label: "diagnos*", pattern: /\bdiagnos\w*/gi },
  { label: "clinical", pattern: /\bclinical\b/gi },
  { label: "medical", pattern: /\bmedical\b/gi },
  { label: "genius", pattern: /\bgenius\b/gi },
  { label: "知能指数", pattern: /知能指数/g },
  { label: "診断", pattern: /診断/g },
  { label: "臨床", pattern: /臨床/g },
  { label: "医療", pattern: /医療/g },
  { label: "治療", pattern: /治療/g },
  { label: "天才", pattern: /天才/g },
  { label: "偏差値", pattern: /偏差値/g },
];

const NEGATION_WINDOW = 40;
const EN_NEGATION = /\b(?:not|never|no)\b/i;
const JA_NEGATIONS = ["ではなく", "ありません", "しない", "行わない", "禁止"];
const SENTENCE_END = /[.?!。\n]/;

/** Catalog keys under which a term may appear (and must still be negated). */
export const DISCLAIMER_KEYS: readonly string[] = Object.keys(ja).filter((key) =>
  key.startsWith("disclaimer."),
);

export type TermHit = { readonly term: string; readonly index: number; readonly match: string };

/** Every occurrence of a term, negated or not, in text order. */
export function findTerms(text: string): TermHit[] {
  const hits: TermHit[] = [];
  for (const { label, pattern } of TERMS) {
    for (const m of text.matchAll(pattern)) {
      hits.push({ term: label, index: m.index, match: m[0] });
    }
  }
  return hits.sort((x, y) => x.index - y.index);
}

function sentenceBounds(text: string, index: number, length: number): [number, number] {
  let start = index;
  while (start > 0 && !SENTENCE_END.test(text.charAt(start - 1))) {
    start -= 1;
  }
  let end = index + length;
  while (end < text.length && !SENTENCE_END.test(text.charAt(end))) {
    end += 1;
  }
  return [start, end];
}

function isNegated(text: string, hit: TermHit): boolean {
  const [start, end] = sentenceBounds(text, hit.index, hit.match.length);
  const before = text.slice(Math.max(start, hit.index - NEGATION_WINDOW), hit.index);
  if (EN_NEGATION.test(before)) {
    return true;
  }
  const afterStart = hit.index + hit.match.length;
  const after = text.slice(afterStart, Math.min(end, afterStart + NEGATION_WINDOW));
  return JA_NEGATIONS.some((neg) => after.includes(neg));
}

/** Occurrences of a term that are not negated within their sentence. */
export function findUnnegatedTerms(text: string): TermHit[] {
  return findTerms(text).filter((hit) => !isNegated(text, hit));
}

export type CatalogViolation = {
  readonly key: string;
  readonly term: string;
  readonly reason: "outside-disclaimer" | "not-negated";
};

/**
 * Checks catalog-like `[key, text]` entries: outside `DISCLAIMER_KEYS` no term
 * may appear at all; inside, every term must pass the negation rule.
 */
export function findCatalogViolations(
  entries: Iterable<readonly [key: string, text: string]>,
): CatalogViolation[] {
  const violations: CatalogViolation[] = [];
  for (const [key, text] of entries) {
    if (DISCLAIMER_KEYS.includes(key)) {
      for (const hit of findUnnegatedTerms(text)) {
        violations.push({ key, term: hit.term, reason: "not-negated" });
      }
    } else {
      for (const hit of findTerms(text)) {
        violations.push({ key, term: hit.term, reason: "outside-disclaimer" });
      }
    }
  }
  return violations;
}
