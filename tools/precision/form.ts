// The fixed-form order that the app used until #44, kept for the #42 precision
// study (`common.ts`), whose block designs reproduce with it.
import { rngFor, shuffled } from "../../src/core/irt/rng.ts";

/** What the form order needs from an item. */
export interface FormItem {
  id: string;
  b: number;
}

/** Ascending by difficulty; equal difficulties by id (code-unit order, not locale). */
function byDifficulty(x: FormItem, y: FormItem): number {
  if (x.b !== y.b) return x.b - y.b;
  return x.id < y.id ? -1 : x.id > y.id ? 1 : 0;
}

/**
 * The fixed-form order of the item ids for one session.
 *
 * The items sorted by `(b, id)` are cut into `blockSize` strata of equal size.
 * The form is a run of `items.length / blockSize` blocks; each block takes one
 * item from every stratum, dealt by a generator derived only from the seed, and
 * shows them in ascending `(b, id)` order. Every stretch of the form therefore
 * covers the whole difficulty range and starts easy, while which items share a
 * block varies between sessions. A reload reproduces the order from the seed.
 *
 * Throws when the item count is not a multiple of `blockSize`.
 */
export function formOrder(items: readonly FormItem[], seed: number, blockSize: number): string[] {
  if (!Number.isInteger(blockSize) || blockSize < 1 || items.length % blockSize !== 0) {
    throw new RangeError(`item count ${items.length} is not a multiple of the block size ${blockSize}`);
  }
  const blockCount = items.length / blockSize;
  const sorted = [...items].sort(byDifficulty);
  const rng = rngFor(seed, "form");

  const blocks: FormItem[][] = Array.from({ length: blockCount }, () => []);
  for (let s = 0; s < blockSize; s++) {
    const stratum = shuffled(sorted.slice(s * blockCount, (s + 1) * blockCount), rng);
    stratum.forEach((item, block) => blocks[block]?.push(item));
  }
  return blocks.flatMap((block) => block.sort(byDifficulty).map((item) => item.id));
}
