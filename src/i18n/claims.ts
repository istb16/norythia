import { en } from "./messages/en.ts";
import { ja } from "./messages/ja.ts";

/**
 * Wording check shared by the catalogs, data texts, page meta, README and docs.
 * DOM-free so that `tools/` can import it.
 *
 * A block (a whole catalog text, one meta content, or one paragraph, list item
 * or table row of a document) is checked in two steps.
 *
 * Rule 1, value guard (`findValueUses`): a score term, a short form or a goal
 * phrase never stands near a value (a digit or `{`), and negation never excuses
 * it. A full label (`推定 IQ（参考値・NAME基準）`) near a value must be followed,
 * in order, by a value and a `区間` / "interval" with two bounds. The window is
 * the whole block (`"block"`: catalogs, share lines, meta) or the sentence and
 * its neighbours (`"adjacent"`: README, AGENTS, docs).
 *
 * Rule 2, terms: allowed phrases are masked (`maskAllowed`); every remaining
 * term must be negated inside its own sentence: an English negation within the
 * 40 characters before it, or a Japanese negation within the 40 characters
 * after it. Short forms are masked only in the general scope; in the value
 * scope they are reported as `short-form`.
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

/** Terms the value guard covers (the medical words stay under the negation rule). */
const SCORE_TERMS: ReadonlySet<string> = new Set(["IQ", "知能指数", "偏差値"]);

const NEGATION_WINDOW = 40;
const EN_NEGATION = /\b(?:not|never|no)\b/i;
const JA_NEGATIONS = ["ではなく", "ありません", "しない", "行わない", "禁止"];
const SENTENCE_END = /[.?!。\n]/;

export type Scope = "general" | "value";
export type Window = "block" | "adjacent";

/** Reference population names; the full labels accept only these or `{reference}`. */
export const REFERENCE_NAMES = {
  ja: { jp: "日本の成人", us: "米国の成人" },
  en: { jp: "Japanese adults", us: "US adults" },
} as const;

const NAME_JA = `(?:${REFERENCE_NAMES.ja.jp}|${REFERENCE_NAMES.ja.us}|\\{reference\\})`;
const NAME_EN = `(?:${REFERENCE_NAMES.en.jp}|${REFERENCE_NAMES.en.us}|\\{reference\\})`;

/**
 * The name of the standard mode (#18, owner's decision 2026-12-17): the
 * service's way of taking every task with the composite is called the
 * estimated IQ test. Masked in every scope like the goal phrases, and like
 * them never next to a value. It names the estimate it shows and makes no
 * claim of standardization or of a clinical use.
 */
export const PRODUCT_NAMES: readonly RegExp[] = [/推定IQテスト/g, /\bEstimated IQ Test\b/g];

/** Formula phrases: masked in every scope and exempt from the value guard. None yet. */
export const FORMULA_PHRASES: readonly RegExp[] = [];

export const ALLOWED_PHRASES = {
  /** Every scope. */
  full: [
    new RegExp(`推定 IQ（参考値・${NAME_JA}基準）`, "g"),
    new RegExp(`推定偏差値（参考値・${NAME_JA}基準）`, "g"),
    new RegExp(`\\b[Ee]stimated IQ \\(reference only, ${NAME_EN}\\)`, "g"),
  ],
  /** General scope only. */
  short: [/推定 IQ（参考値）/g, /推定偏差値（参考値）/g, /\b[Ee]stimated IQ \(reference only\)/g],
  /** Every scope. */
  goal: [/IQ テストを目指/g, /\baims? to become an IQ test\b/g, ...PRODUCT_NAMES],
  formula: FORMULA_PHRASES,
} as const;

/**
 * The norm of a test other than the figural task (#13): its name, its catalog
 * prefix, its full labels and the keys that may set its label beside another
 * family's. Kept apart from `REFERENCE_NAMES`, so the deviation phrase and
 * every check that loops over the adult references never see it.
 */
export type NormFamily = {
  readonly id: string;
  /** Catalog keys with this prefix are the family's keys. */
  readonly keyPrefix: string;
  readonly names: { readonly ja: string; readonly en: string };
  /**
   * The full labels with the family's name: the IQ-style label only (no
   * deviation wording, no short form). They count as full labels only in
   * the family's own catalog keys and in the repository documents.
   */
  readonly full: readonly RegExp[];
  /** The family's keys that may hold its label together with another group's, because they state that the two are not comparable. */
  readonly juxtapositionKeys: readonly string[];
};

function normFamily(
  id: string,
  keyPrefix: string,
  names: NormFamily["names"],
  juxtapositionKeys: readonly string[],
  full: readonly RegExp[] = [
    new RegExp(`推定 IQ（参考値・${names.ja}基準）`, "g"),
    new RegExp(`\\b[Ee]stimated IQ \\(reference only, ${escapeName(names.en)}\\)`, "g"),
  ],
): NormFamily {
  return { id, keyPrefix, names, full, juxtapositionKeys };
}

/**
 * The approximate composite of the combined mode (#18, owner's decision
 * 2026-12-17): its name is not a reference population, so its labels are its
 * own, and the Japanese display also has its deviation-style label.
 */
const COMPOSITE_NAMES = { ja: "課題を合成したおおよその値", en: "approximate composite of the tasks" } as const;

function escapeName(name: string): string {
  return name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** The norm families: the symmetry span task's first, then the mental rotation task's, the symbol coding task's, the vocabulary task's and the composite's (#18). */
export const NORM_FAMILIES: readonly NormFamily[] = [
  normFamily("symmetry-span", "sspan.", { ja: "ポーランドの若年成人", en: "Polish young adults" }, ["sspan.details.notComparable"]),
  normFamily("mental-rotation", "mrot.", { ja: "ドイツ語圏のオンライン標本", en: "German-speaking online sample" }, ["mrot.details.notComparable"]),
  normFamily("symbol-coding", "scode.", { ja: "英語圏のオンライン標本", en: "English-speaking online sample" }, ["scode.details.notComparable"]),
  normFamily("vocabulary", "vocab.", { ja: "英国のオンライン標本", en: "UK online sample" }, ["vocab.details.notComparable"]),
  normFamily("composite", "composite.", COMPOSITE_NAMES, ["composite.assumptions"], [
    new RegExp(`推定 IQ（参考値・${COMPOSITE_NAMES.ja}）`, "g"),
    new RegExp(`推定偏差値（参考値・${COMPOSITE_NAMES.ja}）`, "g"),
    new RegExp(`\\b[Ee]stimated IQ \\(reference only, ${COMPOSITE_NAMES.en}\\)`, "g"),
  ]),
];

const SPAN_FAMILY = NORM_FAMILIES[0] as NormFamily;

/**
 * The simple and the normal mode's plain texts (#18, owner's decision 2026-12-17): on the
 * top page and in both modes (`std.*` keys) the estimates are named
 * with the short labels alone, without a reference population's name; the
 * names, assumptions and limits stay on the detailed pages. Kept out of
 * `NORM_FAMILIES`, so the documents never take these labels as full ones.
 */
export const STANDARD_FAMILY: NormFamily = {
  id: "standard",
  keyPrefix: "std.",
  names: { ja: "ノーマルモード", en: "normal mode" },
  full: [/推定 IQ/g, /推定偏差値/g, /\b[Ee]stimated IQ\b/g],
  juxtapositionKeys: [],
};

/**
 * The lines of the standard mode's post text that give a value without its
 * interval (owner's decision 2026-12-25): the short label and the value alone.
 * Only these keys are excused from the interval, and only for that label.
 */
export const PLAIN_VALUE_KEYS: readonly string[] = ["std.share.iqPlain", "std.share.deviationPlain"];

/** The family whose prefix a catalog key has, or null. */
export function familyOfKey(key: string): NormFamily | null {
  if (key.startsWith(STANDARD_FAMILY.keyPrefix)) return STANDARD_FAMILY;
  return NORM_FAMILIES.find((f) => key.startsWith(f.keyPrefix)) ?? null;
}

/** The full labels of every family together (the documents' check). */
export const FAMILY_FULL: readonly RegExp[] = NORM_FAMILIES.flatMap((f) => f.full);

/** The norm name of the symmetry span task (#13); an alias of the first family's. */
export const SPAN_NORM_NAMES = SPAN_FAMILY.names as { readonly ja: "ポーランドの若年成人"; readonly en: "Polish young adults" };

/** The full labels with the span norm name; an alias of the first family's. */
export const SPAN_NORM_FULL: readonly RegExp[] = SPAN_FAMILY.full;

/** True for a catalog key of the symmetry span task, which is checked with `SPAN_NORM_FULL`. */
export function isSpanKey(key: string): boolean {
  return key.startsWith(SPAN_FAMILY.keyPrefix);
}

/** `sspan.*` keys that may hold the span label together with an adult-norm label; an alias of the first family's. */
export const SPAN_JUXTAPOSITION_KEYS: readonly string[] = SPAN_FAMILY.juxtapositionKeys;

/** Phrases masked before Rule 2 in the given scope. */
function maskedGroups(scope: Scope, extraFull: readonly RegExp[]): readonly RegExp[] {
  const { full, short, goal, formula } = ALLOWED_PHRASES;
  return scope === "general"
    ? [...full, ...extraFull, ...short, ...goal, ...formula]
    : [...full, ...extraFull, ...goal, ...formula];
}

/** Replaces allowed phrases (and `extraFull`, as full labels) with spaces of equal length, so offsets stay. */
export function maskAllowed(text: string, scope: Scope, extraFull: readonly RegExp[] = []): string {
  let out = text;
  for (const pattern of maskedGroups(scope, extraFull)) {
    out = out.replace(pattern, (m) => " ".repeat(m.length));
  }
  return out;
}

/** The statement a general text needs before it may use a short form. */
export const NAMING_STATEMENT =
  /基準の名前(?:を添えて|つきで|とともに)|with the name of (?:its|the) reference population/i;

export function isGeneralEstimateKey(key: string): boolean {
  return (
    key.startsWith("disclaimer.") ||
    key === "norm.top.note" ||
    key === "method.norms" ||
    key.startsWith("norm.details.what.")
  );
}

/** Catalog keys read in the general scope (short forms allowed, naming rule required). */
export const GENERAL_ESTIMATE_KEYS: readonly string[] = Object.keys(ja).filter(isGeneralEstimateKey);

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

// ---------------------------------------------------------------- blocks

export type Block = {
  /** The block text, a contiguous slice of the document (pipes become spaces). */
  readonly text: string;
  /** Offset of `text` in the document, for line numbers. */
  readonly offset: number;
};

const LIST_MARKER = /^\s*(?:[-*+]|\d+[.)])\s+/;

/**
 * Splits Markdown into paragraphs, list items and table rows. List markers,
 * heading marks, table pipes and fence lines are dropped; offsets are kept.
 */
export function splitBlocks(markdown: string): Block[] {
  const blocks: Block[] = [];
  let current: { start: number; end: number } | null = null;
  const flush = (): void => {
    if (current) {
      blocks.push({ text: markdown.slice(current.start, current.end), offset: current.start });
      current = null;
    }
  };
  let pos = 0;
  for (const raw of markdown.split("\n")) {
    const lineStart = pos;
    pos += raw.length + 1;
    const line = raw.endsWith("\r") ? raw.slice(0, -1) : raw;
    const trimmed = line.trim();
    const lead = line.length - line.trimStart().length;
    if (trimmed === "" || /^(?:```|~~~)/.test(trimmed) || /^(?:-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      flush();
      continue;
    }
    if (trimmed.startsWith("|")) {
      flush();
      if (/^[\s|:-]+$/.test(trimmed) && trimmed.includes("-")) {
        continue;
      }
      const replaced = line.replace(/\|/g, " ");
      const replacedLead = replaced.length - replaced.trimStart().length;
      blocks.push({ text: replaced.trim(), offset: lineStart + replacedLead });
      continue;
    }
    const heading = /^#{1,6}\s+/.exec(trimmed);
    if (heading) {
      flush();
      current = { start: lineStart + lead + heading[0].length, end: lineStart + line.length };
      flush();
      continue;
    }
    const marker = LIST_MARKER.exec(line);
    if (marker) {
      flush();
      current = { start: lineStart + marker[0].length, end: lineStart + line.length };
      continue;
    }
    if (current) {
      current.end = lineStart + line.length;
    } else {
      current = { start: lineStart + lead, end: lineStart + line.length };
    }
  }
  flush();
  return blocks;
}

// ------------------------------------------------------------ value guard

/** A sentence ends at 。！？ or a newline, or at . ? ! followed by whitespace or the end. */
function isValueBoundary(text: string, i: number): boolean {
  const ch = text.charAt(i);
  if ("。！？\n".includes(ch)) {
    return true;
  }
  if (".?!".includes(ch)) {
    return i + 1 >= text.length || /\s/.test(text.charAt(i + 1));
  }
  return false;
}

/** The sentence around a match, as `[start, end)` without its terminator. */
export function valueSentenceBounds(text: string, index: number, length: number): [number, number] {
  let start = index;
  while (start > 0 && !isValueBoundary(text, start - 1)) {
    start -= 1;
  }
  let end = index + length;
  while (end < text.length && !isValueBoundary(text, end)) {
    end += 1;
  }
  return [start, end];
}

/** Non-empty sentences of a text, in order. */
function valueSentences(text: string): [number, number][] {
  const out: [number, number][] = [];
  let start = 0;
  for (let i = 0; i <= text.length; i += 1) {
    if (i === text.length || isValueBoundary(text, i)) {
      if (text.slice(start, i).trim() !== "") {
        out.push([start, i]);
      }
      start = i + 1;
    }
  }
  return out;
}

const VALUE = /[0-9０-９{]/;
const NUMBER = "[−-]?[0-9０-９]+(?:[.．][0-9０-９]+)?";
const PLACEHOLDER = "\\{[A-Za-z0-9_]+\\}";

const escapeRegExp = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The catalog templates that the interval bound forms are built from. */
export const BOUND_TEMPLATES: readonly string[] = [
  ja["norm.result.atOrAbove"],
  ja["norm.result.atOrBelow"],
  en["norm.result.atOrAbove"],
  en["norm.result.atOrBelow"],
];

const BOUND_FORMS = BOUND_TEMPLATES.map((t) => escapeRegExp(t).replace("\\{value\\}", NUMBER));
const BOUND = `(?:${[...BOUND_FORMS, NUMBER, PLACEHOLDER].join("|")})`;
const INTERVAL = new RegExp(
  `(区間)[:：]?\\s*${BOUND}\\s*〜\\s*${BOUND}|(\\binterval):?\\s*${BOUND}\\s+to\\s+${BOUND}`,
  "gi",
);

/**
 * What stands in for an interval whose two ends are the same open end: the
 * catalog's edge texts, or their placeholder in a template.
 */
export const EDGE_TEXTS: readonly string[] = [
  ja["norm.result.edge.atOrAbove"],
  ja["norm.result.edge.atOrBelow"],
  en["norm.result.edge.atOrAbove"],
  en["norm.result.edge.atOrBelow"],
];
const EDGE = new RegExp([...EDGE_TEXTS.map(escapeRegExp), "\\{edge\\}"].join("|"), "g");

type Phrase = { readonly start: number; readonly end: number; readonly full: boolean; readonly formula: boolean };

function phraseMatches(block: string, extraFull: readonly RegExp[] = []): Phrase[] {
  const out: Phrase[] = [];
  const groups: [string, readonly RegExp[]][] = [...Object.entries(ALLOWED_PHRASES), ["full", extraFull]];
  for (const [group, patterns] of groups) {
    for (const pattern of patterns) {
      for (const m of block.matchAll(pattern)) {
        out.push({
          start: m.index,
          end: m.index + m[0].length,
          full: group === "full",
          formula: group === "formula",
        });
      }
    }
  }
  return out.sort((a, b) => a.start - b.start);
}

function blank(text: string, pattern: RegExp): string {
  return text.replace(pattern, (m) => " ".repeat(m.length));
}

/**
 * True when the span holds a value and, after it, a non-negated interval with
 * two bounds, or the edge text in its place. Only the order is checked, not
 * that the interval belongs to the value.
 */
function hasValueThenInterval(block: string, copy: string, from: number, to: number): boolean {
  const span = copy.slice(from, to);
  const valueAt = span.search(VALUE);
  if (valueAt < 0) {
    return false;
  }
  for (const m of span.matchAll(INTERVAL)) {
    if (m.index <= valueAt) {
      continue;
    }
    const keyword = m[1] ?? m[2] ?? "";
    if (!isNegated(block, { term: "interval", index: from + m.index, match: keyword })) {
      return true;
    }
  }
  for (const m of span.matchAll(EDGE)) {
    if (m.index > valueAt) return true;
  }
  return false;
}

function termOf(match: string): string {
  return match.includes("偏差値") ? "偏差値" : "IQ";
}

type Subject = TermHit & { readonly full: boolean; readonly end: number };

/**
 * Rule 1. Reports score terms and allowed phrases that stand near a value;
 * negation never excuses them. See the header comment.
 */
export function findValueUses(block: string, window: Window = "adjacent", extraFull: readonly RegExp[] = []): TermHit[] {
  const phrases = phraseMatches(block, extraFull);
  const subjects: Subject[] = [];
  for (const p of phrases) {
    if (!p.formula) {
      const match = block.slice(p.start, p.end);
      subjects.push({ term: termOf(match), index: p.start, match, full: p.full, end: p.end });
    }
  }
  for (const hit of findTerms(block)) {
    if (SCORE_TERMS.has(hit.term) && !phrases.some((p) => hit.index >= p.start && hit.index < p.end)) {
      subjects.push({ ...hit, full: false, end: hit.index + hit.match.length });
    }
  }
  subjects.sort((a, b) => a.index - b.index);

  let copy = block;
  for (const p of phrases) {
    copy = copy.slice(0, p.start) + " ".repeat(p.end - p.start) + copy.slice(p.end);
  }
  copy = blank(blank(copy, /#\d+/g), /https?:\/\/\S+/g);

  const plain = ({ term, index, match }: Subject): TermHit => ({ term, index, match });
  const fulls = subjects.filter((s) => s.full);
  const spanEnd = (from: number, limit: number): number => {
    const next = fulls.find((f) => f.index >= from);
    return next && next.index < limit ? next.index : limit;
  };
  const hits: TermHit[] = [];

  if (window === "block") {
    if (!VALUE.test(copy)) {
      return [];
    }
    for (const s of subjects) {
      if (!s.full || !hasValueThenInterval(block, copy, s.end, spanEnd(s.end, copy.length))) {
        hits.push(plain(s));
      }
    }
    return hits;
  }

  // Sentence spans come from a copy where each phrase keeps a placeholder
  // character, so a sentence holding only a phrase is not dropped as empty.
  let spans = copy;
  for (const p of phrases) {
    spans = spans.slice(0, p.start) + "_".repeat(p.end - p.start) + spans.slice(p.end);
  }
  const sentences = valueSentences(spans);
  const has = sentences.map(([start, end]) => VALUE.test(copy.slice(start, end)));
  for (const s of subjects) {
    const i = sentences.findIndex(([start, end]) => s.index >= start && s.index < end);
    if (i < 0) {
      continue;
    }
    if (!s.full) {
      if (has[i - 1] || has[i] || has[i + 1]) {
        hits.push(plain(s));
      }
    } else if (has[i]) {
      const limit = spanEnd(s.end, sentences[i]?.[1] ?? copy.length);
      if (!hasValueThenInterval(block, copy, s.end, limit)) {
        hits.push(plain(s));
      }
    }
  }
  return hits;
}

/** Short-form matches (the nameless labels), in text order. */
function shortFormHits(block: string): TermHit[] {
  const hits: TermHit[] = [];
  for (const pattern of ALLOWED_PHRASES.short) {
    for (const m of block.matchAll(pattern)) {
      hits.push({ term: termOf(m[0]), index: m.index, match: m[0] });
    }
  }
  return hits.sort((a, b) => a.index - b.index);
}

/** Short forms in a block that lacks the naming statement. */
export function findShortFormsWithoutNaming(block: string): TermHit[] {
  return NAMING_STATEMENT.test(block) ? [] : shortFormHits(block);
}

/**
 * Violations of both rules for one block: value uses, then (value scope) short
 * forms, then the terms left after masking that are not negated. The full
 * labels of every norm family (`FAMILY_FULL`) are always full labels here:
 * this is the check of README, AGENTS and the docs.
 */
export function findUnqualifiedTerms(
  block: string,
  scope: Scope = "general",
  window: Window = "adjacent",
): TermHit[] {
  const all = [
    ...findValueUses(block, window, FAMILY_FULL),
    ...(scope === "value" ? shortFormHits(block) : []),
    ...findUnnegatedTerms(maskAllowed(block, scope, FAMILY_FULL)),
  ];
  const seen = new Set<string>();
  return all
    .sort((a, b) => a.index - b.index)
    .filter((hit) => {
      const key = `${hit.index}:${hit.term}`;
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });
}

/** Catalog keys where the labelled estimate may appear. */
export function isEstimateKey(key: string): boolean {
  return key.startsWith("norm.") || key.startsWith("method.norms") || key.startsWith("disclaimer.");
}

export type CatalogViolation = {
  readonly key: string;
  readonly term: string;
  readonly reason: "outside-disclaimer" | "not-negated" | "value" | "short-form" | "juxtaposed";
};

/**
 * True when a text holds labels of two different groups: the adult norms
 * (`ALLOWED_PHRASES.full`) and each norm family are one group each.
 */
export function juxtaposesNorms(text: string): boolean {
  const has = (patterns: readonly RegExp[]) => patterns.some((p) => text.search(p) >= 0);
  const groups = [ALLOWED_PHRASES.full, ...NORM_FAMILIES.map((f) => f.full)];
  return groups.filter(has).length >= 2;
}

/**
 * Checks catalog-like `[key, text]` entries (window `block`):
 * - value uses (`value`) in every key;
 * - short forms (`short-form`) outside `GENERAL_ESTIMATE_KEYS` (so in every
 *   key of a norm family, which is always read in the value scope);
 * - then, after masking the allowed phrases: under estimate keys
 *   (`isEstimateKey`) every remaining term must be negated; everywhere else no
 *   term may remain.
 * A family's full labels count as full labels only in its own keys (the key
 * prefix, `NORM_FAMILIES`); there a block may not hold labels of two groups
 * (`juxtaposed`) unless its key is in the family's `juxtapositionKeys`, where
 * the full labels of every family count. The keys in `PLAIN_VALUE_KEYS` may
 * give a value after the short label without an interval.
 */
export function findCatalogViolations(
  entries: Iterable<readonly [key: string, text: string]>,
): CatalogViolation[] {
  const violations: CatalogViolation[] = [];
  for (const [key, text] of entries) {
    const family = familyOfKey(key);
    // A juxtaposition key states that the labels are not comparable, so it may name every family's label.
    const extraFull = family ? (family.juxtapositionKeys.includes(key) ? FAMILY_FULL : family.full) : [];
    const scope: Scope = family === null && isGeneralEstimateKey(key) ? "general" : "value";
    const guarded = PLAIN_VALUE_KEYS.includes(key) ? STANDARD_FAMILY.full.reduce((s, p) => blank(s, p), text) : text;
    for (const hit of findValueUses(guarded, "block", extraFull)) {
      violations.push({ key, term: hit.term, reason: "value" });
    }
    if (scope === "value") {
      for (const hit of shortFormHits(text)) {
        violations.push({ key, term: hit.term, reason: "short-form" });
      }
    }
    if (family && juxtaposesNorms(text) && !family.juxtapositionKeys.includes(key)) {
      violations.push({ key, term: "IQ", reason: "juxtaposed" });
    }
    const masked = maskAllowed(text, scope, extraFull);
    if (isEstimateKey(key)) {
      for (const hit of findUnnegatedTerms(masked)) {
        violations.push({ key, term: hit.term, reason: "not-negated" });
      }
    } else {
      for (const hit of findTerms(masked)) {
        violations.push({ key, term: hit.term, reason: "outside-disclaimer" });
      }
    }
  }
  return violations;
}
