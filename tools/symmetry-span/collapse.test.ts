import { describe, expect, it } from "vitest";
import { categoryCount, checkH3, collapseCategories } from "./collapse.ts";
import { HardStop } from "./dataset.ts";

describe("sparse-category rule", () => {
  it("merges an empty bottom category into the next higher", () => {
    expect(collapseCategories([0, 20, 30])).toEqual([0, 0, 1]);
    expect(collapseCategories([0, 3, 30, 40])).toEqual([0, 0, 0, 1]);
  });

  it("merges a near-empty top category into the next lower", () => {
    expect(collapseCategories([40, 30, 9])).toEqual([0, 1, 1]);
    expect(collapseCategories([40, 30, 5, 4])).toEqual([0, 1, 1, 1]);
  });

  it("merges one sparse interior category into the category below it", () => {
    expect(collapseCategories([30, 9, 30, 30])).toEqual([0, 0, 1, 2]);
  });

  it("merges adjacent sparse interiors one at a time, restarting the scan", () => {
    // [10, 6, 6, 10] → [16, 6, 10] → [22, 10].
    expect(collapseCategories([10, 6, 6, 10])).toEqual([0, 0, 0, 1]);
  });

  it("leaves counts at the minimum untouched", () => {
    expect(collapseCategories([10, 10, 10, 10, 10, 10])).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it("stops with one category when nothing reaches the minimum, and H3 fires", () => {
    const map = collapseCategories([3, 2, 4]);
    expect(map).toEqual([0, 0, 0]);
    expect(categoryCount(map)).toBe(1);
    expect(() => checkH3([{ k: 2, categoryOf: map }])).toThrow(HardStop);
    expect(() => checkH3([{ k: 2, categoryOf: map }])).toThrow(/^H3: set size 2/);
    expect(() => checkH3([{ k: 2, categoryOf: [0, 0, 1] }])).not.toThrow();
  });
});
