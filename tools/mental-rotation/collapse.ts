import { HardStop } from "./dataset.ts";
import { MODEL } from "./rule.ts";

/**
 * The pre-registered sparse-category rule of the mental rotation task (#13),
 * the symmetry span's mechanical rule held as this task's own, applied before
 * estimation to the counts of raw block scores 0..24 of one block among the
 * selected persons. After every merge the counts are added and the
 * categories renumbered.
 *   1. Bottom: while there is more than one category and the lowest has fewer
 *      than `MODEL.MIN_CATEGORY_COUNT` responses, merge it into the next higher.
 *   2. Top: likewise for the highest, merged into the next lower.
 *   3. Interior: scan the interior categories from the lowest upward; merge
 *      the first one below the minimum into the category below it and restart
 *      the scan; stop when a scan finds none.
 * The result maps each raw score to its model category (`categoryOf`).
 */

/** `categoryOf` for the counts `counts[score]`. */
export function collapseCategories(counts: readonly number[], min: number = MODEL.MIN_CATEGORY_COUNT): number[] {
  const cats = counts.map((count, score) => ({ scores: [score], count }));
  const merge = (from: number, into: number) => {
    const a = cats[from] as (typeof cats)[number];
    const b = cats[into] as (typeof cats)[number];
    b.scores = [...b.scores, ...a.scores].sort((x, y) => x - y);
    b.count += a.count;
    cats.splice(from, 1);
  };
  while (cats.length > 1 && (cats[0]?.count ?? 0) < min) merge(0, 1);
  while (cats.length > 1 && (cats[cats.length - 1]?.count ?? 0) < min) merge(cats.length - 1, cats.length - 2);
  for (;;) {
    let found = -1;
    for (let i = 1; i < cats.length - 1; i++) {
      if ((cats[i]?.count ?? 0) < min) {
        found = i;
        break;
      }
    }
    if (found < 0) break;
    merge(found, found - 1);
  }
  const categoryOf = new Array<number>(counts.length).fill(0);
  cats.forEach((c, i) => {
    for (const s of c.scores) categoryOf[s] = i;
  });
  return categoryOf;
}

/** Number of model categories of a map. */
export function categoryCount(categoryOf: readonly number[]): number {
  return Math.max(...categoryOf) + 1;
}

/** H3: every block keeps at least two model categories. */
export function checkH3(maps: readonly { id: string; categoryOf: readonly number[] }[]): void {
  for (const { id, categoryOf } of maps) {
    if (categoryCount(categoryOf) < 2) throw new HardStop("H3", `block ${id} keeps ${categoryCount(categoryOf)} model category after the sparse-category rule`);
  }
}
