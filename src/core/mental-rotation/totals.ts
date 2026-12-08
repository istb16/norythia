import { eapFromTotals, makeTotalsEap, posteriorFromTotals, type Quadrature, type TotalsEap } from "../symmetry-span/eap.ts";

/**
 * Per-block totals of the mental rotation task (#13). The four blocks are
 * four GPCM items, one occurrence each, told apart by their id and never by
 * their size (all four range 0..24). A sitting's block scores are mapped
 * through each block's own `categoryOf`, found by id, and the EAP takes the
 * per-block model categories as totals with a count of one per block
 * (`posteriorFromTotals`, src/core/symmetry-span/eap.ts). Shared by the tools
 * and the app; no DOM, no React, no tools/ or Node imports.
 */

/** The block ids in the order of the item file (alternatives × type). */
export const BLOCK_IDS = Object.freeze(["2-mixed", "2-paired", "8-mixed", "8-paired"] as const);
export type BlockId = (typeof BLOCK_IDS)[number];

/** The highest block score of every block (24 trials × 1, or 6 trials × 4). */
export const BLOCK_MAX = 24;

/** One block as an item: its id, raw-score map, discrimination and thresholds (m = b.length). */
export interface BlockItem {
  readonly id: BlockId;
  /** Model category of each raw block score 0..BLOCK_MAX. */
  readonly categoryOf: readonly number[];
  readonly a: number;
  readonly b: readonly number[];
}

/** The model category of block `item` for raw score `score`; a RangeError outside 0..BLOCK_MAX or past the end of `categoryOf`. */
export function blockCategory(item: Pick<BlockItem, "id" | "categoryOf">, score: number): number {
  if (!Number.isInteger(score) || score < 0 || score > BLOCK_MAX) {
    throw new RangeError(`block ${item.id}: score ${score} is not in 0..${BLOCK_MAX}`);
  }
  if (score >= item.categoryOf.length) {
    throw new RangeError(`block ${item.id}: categoryOf has only ${item.categoryOf.length} entries, none for score ${score}`);
  }
  return item.categoryOf[score] as number;
}

/**
 * Totals of model categories and counts per item (in `items` order) of a
 * sitting given as raw block scores keyed by block id. Every item's block
 * must have a score; a score for a block without an item is an error.
 */
export function blockTotals(items: readonly Pick<BlockItem, "id" | "categoryOf">[], scores: Readonly<Partial<Record<BlockId, number>>>): { totals: number[]; counts: number[] } {
  for (const id of Object.keys(scores)) {
    if (!items.some((i) => i.id === id)) throw new RangeError(`no item for block ${id}`);
  }
  const totals = items.map((item) => {
    const score = scores[item.id];
    if (score === undefined) throw new RangeError(`no score for block ${item.id}`);
    return blockCategory(item, score);
  });
  return { totals, counts: items.map(() => 1) };
}

/** A posterior engine for the blocks on the quadrature grid. */
export function makeBlockEap(items: readonly BlockItem[], quadrature: Quadrature): TotalsEap {
  return makeTotalsEap(items, quadrature);
}

/** Posterior mean and SD of θ from raw block scores keyed by block id. */
export function posteriorFromBlockScores(engine: TotalsEap, items: readonly BlockItem[], scores: Readonly<Partial<Record<BlockId, number>>>): { mean: number; sd: number } {
  const { totals, counts } = blockTotals(items, scores);
  return posteriorFromTotals(engine, totals, counts);
}

/** The EAP of θ from raw block scores keyed by block id. */
export function eapFromBlockScores(engine: TotalsEap, items: readonly BlockItem[], scores: Readonly<Partial<Record<BlockId, number>>>): number {
  const { totals, counts } = blockTotals(items, scores);
  return eapFromTotals(engine, totals, counts);
}
