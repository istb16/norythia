import { describe, expect, it } from "vitest";
import { categoryCount, checkH3, collapseCategories } from "./collapse.ts";
import { MODEL } from "./rule.ts";

describe("the sparse-category rule (#13)", () => {
  it("uses the frozen minimum", () => {
    expect(MODEL.MIN_CATEGORY_COUNT).toBe(10);
  });

  it("merges the bottom upward, the top downward, then the interior into the category below", () => {
    // Scores 0..6: bottom 0 and 1 (2 + 3 < 10, then 5 + 12 ≥ 10), top 6 (4) into 5, interior 3 (7) into 2.
    const counts = [2, 3, 12, 7, 20, 15, 4];
    expect(collapseCategories(counts)).toEqual([0, 0, 0, 0, 1, 2, 2]);
    expect(categoryCount(collapseCategories(counts))).toBe(3);
  });

  it("restarts the interior scan after each merge", () => {
    // 1 (5) merges into 0 (20), then the new 1 (4) merges into 0 as well.
    expect(collapseCategories([20, 5, 4, 30, 30])).toEqual([0, 0, 0, 1, 2]);
  });

  it("leaves enough categories alone and maps a 25-score block", () => {
    const counts = Array.from({ length: 25 }, (_, s) => (s < 3 ? 0 : 40));
    const map = collapseCategories(counts);
    expect(map).toHaveLength(25);
    expect(map.slice(0, 4)).toEqual([0, 0, 0, 0]);
    expect(categoryCount(map)).toBe(22);
  });

  it("keeps a category of exactly the minimum: no merge when every count is at least 10", () => {
    const identity = Array.from({ length: 25 }, (_, s) => s);
    expect(collapseCategories(Array.from({ length: 25 }, () => 40))).toEqual(identity);
    expect(collapseCategories(Array.from({ length: 25 }, () => 10))).toEqual(identity);
    // The lowest, the highest and an interior count each exactly at the minimum.
    for (const at of [0, 24, 12]) {
      const counts = Array.from({ length: 25 }, (_, s) => (s === at ? 10 : 40));
      expect(collapseCategories(counts), `count 10 at score ${at}`).toEqual(identity);
      // One below the minimum merges.
      const below = counts.map((c, s) => (s === at ? 9 : c));
      expect(categoryCount(collapseCategories(below)), `count 9 at score ${at}`).toBe(24);
    }
  });

  it("H3 stops when a block keeps one category", () => {
    expect(() => checkH3([{ id: "2-mixed", categoryOf: collapseCategories([3, 4]) }])).toThrow(/^H3: block 2-mixed keeps 1 model category/);
    expect(() => checkH3([{ id: "2-mixed", categoryOf: [0, 1] }])).not.toThrow();
  });
});
