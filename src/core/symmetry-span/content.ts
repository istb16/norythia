import { rngFor, shuffled } from "../irt/rng.ts";
import type { Rng } from "../irt/types.ts";
import { patternAdmitsLeftHalf, type SspanItems, type SspanModel } from "./schemas.ts";

/**
 * What a symmetry span trial shows (#13): the order of set sizes, the squares
 * and the patterns. Everything is derived from the session's seed, so a
 * reload reproduces it and there is no content bank. A change here changes
 * what people see and must bump `DATA_VERSION` (tools/symmetry-span/generate.ts),
 * so saved sessions are discarded; `content.test.ts` pins the outputs.
 */

/** One symmetry judgment: an `size` × `size` pattern, row-major, true = black. */
export interface Pattern {
  readonly size: number;
  readonly cells: readonly boolean[];
  readonly symmetric: boolean;
}

/** One step of a trial: a pattern to judge, then a square (cell index row × cols + column). */
export interface TrialContent {
  readonly squares: readonly number[];
  readonly patterns: readonly Pattern[];
}

/** The set sizes of the items, ascending. */
export function setSizesOf(items: Pick<SspanItems, "setSizes">): number[] {
  return items.setSizes.map((s) => s.k);
}

/**
 * The set size of every trial, in order, by the model's rule: `fixed` uses
 * `fixedOrder`; `blocked` shuffles the set sizes within each of
 * `occurrencesPerSetSize` blocks; `shuffled` shuffles all trials. The random
 * orders come from the seed alone.
 */
export function trialOrder(
  items: Pick<SspanItems, "setSizes">,
  model: Pick<SspanModel, "trialOrder" | "fixedOrder" | "occurrencesPerSetSize">,
  seed: number,
): number[] {
  const sizes = setSizesOf(items);
  if (model.trialOrder === "fixed") return [...(model.fixedOrder ?? [])];
  if (model.trialOrder === "blocked") {
    return Array.from({ length: model.occurrencesPerSetSize }, (_, b) => shuffled(sizes, rngFor(seed, `order:block:${b}`))).flat();
  }
  const all = Array.from({ length: model.occurrencesPerSetSize }, () => sizes).flat();
  return shuffled(all, rngFor(seed, "order"));
}

/** An integer in 0..n − 1. */
function pick(rng: Rng, n: number): number {
  return Math.min(n - 1, Math.floor(rng() * n));
}

/**
 * `count` cells of the grid. Distinct cells are drawn without replacement
 * when `distinct`; otherwise each is drawn independently.
 */
export function drawSquares(rng: Rng, cells: number, count: number, distinct: boolean): number[] {
  if (!distinct) return Array.from({ length: count }, () => pick(rng, cells));
  const left = Array.from({ length: cells }, (_, i) => i);
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    const at = pick(rng, left.length);
    out.push(left[at] as number);
    left.splice(at, 1);
  }
  return out;
}

/** The black cells of the left half (columns 0..size/2 − 1) and whether every row of it mixes black and white. */
function leftHalfOk(cells: readonly boolean[], size: number, min: number, max: number): boolean {
  const half = size / 2;
  let black = 0;
  for (let r = 0; r < size; r++) {
    let row = 0;
    for (let c = 0; c < half; c++) if (cells[r * size + c]) row++;
    if (row === 0 || row === half) return false;
    black += row;
  }
  return black >= min && black <= max;
}

/**
 * The most left halves `drawPattern` draws for one pattern before it gives up.
 * A safety stop, not part of the design: a model that passes the schema can
 * still make an acceptable half so unlikely (a tiny `blackProbability`, a huge
 * `size`) that redrawing would freeze the tab. The shipped model accepts a
 * large share of its halves and never comes near this (`content.test.ts`).
 */
export const MAX_PATTERN_DRAWS = 10_000;

/**
 * One pattern (NORYTHIA's generator, research notes 「パターンの作り方」).
 * Symmetric: the left half is filled cell by cell, black with
 * `blackProbability`, redrawn until it has `minBlackHalf`..`maxBlackHalf`
 * black cells and no row of the half is all white or all black, then mirrored.
 * Asymmetric: a symmetric pattern with one of `asymPairs` (equal chance)
 * distinct mirror pairs whose right cell is inverted.
 * Throws when no half can be accepted, or none was after `MAX_PATTERN_DRAWS`.
 */
export function drawPattern(rng: Rng, pattern: SspanModel["pattern"], symmetric: boolean): Pattern {
  const { size, blackProbability, minBlackHalf, maxBlackHalf, asymPairs } = pattern;
  const half = size / 2;
  // The schema rejects these too; a model built in code must not hang the redraw loop.
  if (!patternAdmitsLeftHalf(pattern)) throw new Error("pattern admits no left half: rows cannot all mix black and white within the black bounds");
  const cells: boolean[] = Array.from({ length: size * size }, () => false);
  let draws = 0;
  do {
    if (draws++ >= MAX_PATTERN_DRAWS) throw new Error(`pattern: no acceptable left half in ${MAX_PATTERN_DRAWS} draws`);
    for (let r = 0; r < size; r++) for (let c = 0; c < half; c++) cells[r * size + c] = rng() < blackProbability;
  } while (!leftHalfOk(cells, size, minBlackHalf, maxBlackHalf));
  for (let r = 0; r < size; r++) for (let c = 0; c < half; c++) cells[r * size + (size - 1 - c)] = cells[r * size + c] as boolean;
  if (!symmetric) {
    const count = asymPairs[pick(rng, asymPairs.length)] as number;
    // A pair is identified by its left cell; its right cell is inverted.
    const pairs = drawSquares(rng, size * half, count, true);
    for (const p of pairs) {
      const r = Math.floor(p / half);
      const c = p % half;
      const right = r * size + (size - 1 - c);
      cells[right] = !cells[right];
    }
  }
  return { size, cells, symmetric };
}

/** `count` patterns, each symmetric with probability `symmetricShare`. */
export function drawPatterns(rng: Rng, pattern: SspanModel["pattern"], count: number): Pattern[] {
  return Array.from({ length: count }, () => drawPattern(rng, pattern, rng() < pattern.symmetricShare));
}

/** The number of mirror pairs whose two cells differ. */
export function mismatchedPairs(p: Pick<Pattern, "size" | "cells">): number {
  const half = p.size / 2;
  let n = 0;
  for (let r = 0; r < p.size; r++) for (let c = 0; c < half; c++) if (p.cells[r * p.size + c] !== p.cells[r * p.size + (p.size - 1 - c)]) n++;
  return n;
}

type ContentModel = Pick<SspanModel, "grid" | "squaresDistinct" | "pattern">;

/** Squares, then patterns, of `setSize` steps from one generator. */
function contentFrom(rng: Rng, model: ContentModel, setSize: number): TrialContent {
  const squares = drawSquares(rng, model.grid.rows * model.grid.cols, setSize, model.squaresDistinct);
  return { squares, patterns: drawPatterns(rng, model.pattern, setSize) };
}

/** The content of attempt `attempt` of test trial `index`: from `rngFor(seed, "trial:<index>:<attempt>")`. */
export function trialContent(model: ContentModel, seed: number, index: number, attempt: number, setSize: number): TrialContent {
  return contentFrom(rngFor(seed, `trial:${index}:${attempt}`), model, setSize);
}

/** The squares of square-only practice trial `index` (unscored). */
export function practiceSquares(model: ContentModel, seed: number, index: number, setSize: number): number[] {
  const cells = model.grid.rows * model.grid.cols;
  return drawSquares(rngFor(seed, `practice:squares:${index}`), cells, setSize, model.squaresDistinct);
}

/** The patterns of the judgment-only practice (unscored). */
export function practicePatterns(model: ContentModel, seed: number, count: number): Pattern[] {
  return drawPatterns(rngFor(seed, "practice:judgments"), model.pattern, count);
}

/** The content of combined practice trial `index` (unscored). */
export function practiceCombined(model: ContentModel, seed: number, index: number, setSize: number): TrialContent {
  return contentFrom(rngFor(seed, `practice:combined:${index}`), model, setSize);
}

/**
 * The trial score: the number of positions whose recalled cell is the target
 * of that position. A blank (−1) earns nothing and does not shift later
 * positions; a cell recalled at the wrong position earns nothing.
 */
export function serialScore(targets: readonly number[], recalled: readonly number[]): number {
  let score = 0;
  for (let i = 0; i < targets.length; i++) if (recalled[i] !== undefined && recalled[i] !== -1 && recalled[i] === targets[i]) score++;
  return score;
}
