import { rngFor, shuffled } from "../irt/rng.ts";
import { GLYPH_COUNT, type ScGlyphs } from "./schemas.ts";

/**
 * What the symbol coding task shows (#13), all from the session's seed, so a
 * reload rebuilds it and nothing but the seed is stored:
 *
 * - the glyph set: one of the sets of `glyphs.v1.json`, each equally likely
 *   (`rngFor(seed, "glyphs")`), the same for the practice and the test;
 * - the mapping: a seeded permutation of the set's nine glyphs (`rngFor(seed,
 *   "mapping")`); digit d (1–9) is paired with glyph `mapping[d − 1]`. The
 *   legend shows the digits 1–9 in order, each over its glyph, throughout;
 * - the sequence of the timed part: the digit whose glyph trial i shows,
 *   drawn uniformly from 1–9 with no immediate repeat (`rngFor(seed,
 *   "sequence")`; the first uniformly from all nine, each next one uniformly
 *   from the eight others). It has no end and is generated as far as needed;
 * - the practice: nine trials, one per digit in a seeded order
 *   (`rngFor(seed, "practice")`), under the same mapping as the test
 *   (rule.ts `PROCEDURE.PRACTICE_MAPPING`).
 *
 * A change here changes what people see and must raise the task's
 * `DATA_VERSION` (tools/symbol-coding/generate.ts), so saved sessions are
 * discarded; `content.test.ts` pins the outputs.
 */

/** The digits of the task, 1 to `GLYPH_COUNT`. */
export const DIGITS: readonly number[] = Array.from({ length: GLYPH_COUNT }, (_, i) => i + 1);

/** The glyph index (0–8) paired with each digit: `mapping(seed)[d − 1]` is the glyph of digit d. */
export function mapping(seed: number): number[] {
  return shuffled(
    DIGITS.map((d) => d - 1),
    rngFor(seed, "mapping"),
  );
}

/** An integer in 0..n − 1. */
function pick(rng: () => number, n: number): number {
  return Math.min(n - 1, Math.floor(rng() * n));
}

/** The number of glyph sets a sitting is drawn from. */
export function glyphSetCount(file: Pick<ScGlyphs, "extraSets">): number {
  return 1 + file.extraSets.length;
}

/** The nine glyphs of a sitting with this seed. */
export function sittingGlyphs(file: Pick<ScGlyphs, "glyphs" | "extraSets">, seed: number): ScGlyphs["glyphs"] {
  const sets = [file.glyphs, ...file.extraSets.map((s) => s.glyphs)];
  return sets[pick(rngFor(seed, "glyphs"), sets.length)] as ScGlyphs["glyphs"];
}

const sequences = new Map<number, number[]>();
const MAX_CACHED_SEEDS = 16;

/**
 * The first `n` digits of the timed sequence of a sitting with this seed.
 * Every prefix of a longer sequence is the shorter one, so any length can be
 * asked for.
 */
export function sequence(seed: number, n: number): number[] {
  if (!Number.isInteger(n) || n < 0) throw new RangeError(`sequence: ${n} is not a length`);
  let cached = sequences.get(seed);
  if (!cached) {
    if (sequences.size >= MAX_CACHED_SEEDS) sequences.clear();
    cached = [];
    sequences.set(seed, cached);
  }
  if (cached.length < n) {
    // The stream is drawn from the start each time it grows, so the digits never depend on how it was asked for.
    const rng = rngFor(seed, "sequence");
    const out: number[] = [];
    const length = Math.max(n, 2 * cached.length, 128);
    let previous = 0;
    while (out.length < length) {
      const options = DIGITS.filter((d) => d !== previous);
      const digit = options[pick(rng, options.length)] as number;
      out.push(digit);
      previous = digit;
    }
    cached.splice(0, cached.length, ...out);
  }
  return cached.slice(0, n);
}

/** The digit trial `index` of the timed part asks for. */
export function digitAt(seed: number, index: number): number {
  return sequence(seed, index + 1)[index] as number;
}

/** The digits of the nine practice trials, one per digit, in a seeded order. */
export function practiceDigits(seed: number): number[] {
  return shuffled(DIGITS, rngFor(seed, "practice"));
}

/**
 * The digit a key event stands for, or null. "1"–"9" from the top row or the
 * numpad, and the full-width digits "１"–"９", by `key`; while an input
 * method is composing (`key` "Process" or `isComposing`), the physical key by
 * `code` (`Digit1`–`Digit9`, `Numpad1`–`Numpad9`). A key with Ctrl, Alt or
 * Meta held, a repeated key and every other key give null.
 */
export function digitOfKey(event: {
  readonly key: string;
  readonly code?: string;
  readonly isComposing?: boolean;
  readonly repeat?: boolean;
  readonly ctrlKey?: boolean;
  readonly altKey?: boolean;
  readonly metaKey?: boolean;
}): number | null {
  if (event.ctrlKey === true || event.altKey === true || event.metaKey === true || event.repeat === true) return null;
  if (event.key === "Process" || event.isComposing === true) {
    const m = /^(?:Digit|Numpad)([1-9])$/.exec(event.code ?? "");
    return m ? Number(m[1]) : null;
  }
  if (/^[1-9]$/.test(event.key)) return Number(event.key);
  if (/^[１-９]$/.test(event.key)) return event.key.charCodeAt(0) - "０".charCodeAt(0);
  return null;
}
