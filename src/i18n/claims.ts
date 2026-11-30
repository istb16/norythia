import { ja } from "./messages/ja.ts";

/**
 * Wording check shared by the catalogs, data texts, page meta, README and docs.
 * DOM-free so that `tools/` can import it.
 *
 * A term passes only when it is negated inside its own sentence: an English
 * negation within the 40 characters before it, or a Japanese negation within
 * the 40 characters after it.
 *
 * `IQ` and `偏差値` (QUALIFIABLE_TERMS) also pass as a labelled estimate: directly
 * preceded by 推定 / "estimated" and with 参考値 / "reference value" / "a reference only"
 * in the same sentence.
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

/** Terms that may also pass as a labelled estimate instead of being negated. */
export const QUALIFIABLE_TERMS: readonly string[] = ["IQ", "偏差値"];

const JA_QUALIFIER = /推定 ?$/;
const EN_QUALIFIER = /\bestimated\s+$/i;
const REFERENCE_LABEL = /参考値|\breference values?\b|\ba reference only\b/i;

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

/**
 * True when a qualifiable term is directly preceded by the qualifier and its
 * own sentence carries the reference label. Context from other sentences does
 * not count.
 */
export function isEstimateQualified(text: string, hit: TermHit): boolean {
  if (!QUALIFIABLE_TERMS.includes(hit.term)) {
    return false;
  }
  const [start, end] = sentenceBounds(text, hit.index, hit.match.length);
  const before = text.slice(start, hit.index);
  if (!JA_QUALIFIER.test(before) && !EN_QUALIFIER.test(before)) {
    return false;
  }
  return REFERENCE_LABEL.test(text.slice(start, end));
}

/** Occurrences that are neither negated nor a labelled estimate. */
export function findUnqualifiedTerms(text: string): TermHit[] {
  return findTerms(text).filter((hit) => !isNegated(text, hit) && !isEstimateQualified(text, hit));
}

/** Catalog keys where the labelled estimate may appear. */
export function isEstimateKey(key: string): boolean {
  return key.startsWith("norm.") || key.startsWith("method.norms") || key.startsWith("disclaimer.");
}

export type CatalogViolation = {
  readonly key: string;
  readonly term: string;
  readonly reason: "outside-disclaimer" | "not-negated";
};

/**
 * Checks catalog-like `[key, text]` entries in two scopes:
 * - estimate keys (`isEstimateKey`: `norm.*`, `method.norms*`, `disclaimer.*`):
 *   every term must be negated, or, for `QUALIFIABLE_TERMS`, a labelled
 *   estimate; a bare term fails;
 * - everywhere else no term may appear at all, qualified or negated.
 */
export function findCatalogViolations(
  entries: Iterable<readonly [key: string, text: string]>,
): CatalogViolation[] {
  const violations: CatalogViolation[] = [];
  for (const [key, text] of entries) {
    if (isEstimateKey(key)) {
      for (const hit of findUnqualifiedTerms(text)) {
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
