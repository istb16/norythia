import { describe, expect, it } from "vitest";
import {
  CLONES_PER_TEMPLATE,
  TEMPLATE_COUNT,
  cloneMean,
  licenseNotice,
  readFeatures,
  readStats,
  templates,
  toDifficulty,
} from "./dataset.ts";
import { generateBank } from "./generate.ts";

const items = generateBank().items.items;
const bankItem = (template: number, distractor: "md" | "pd") => {
  const item = items.find((i) => i.source.template === template && i.source.distractor === distractor);
  if (!item) throw new Error(`template ${template} ${distractor} missing`);
  return item;
};

describe("toDifficulty", () => {
  it("converts the intercept form: b = β / α", () => {
    // Zorowitz et al. (2023), model section: P = γ + (1 − γ)·logit⁻¹(α·θ − β).
    // stats.csv row item_id 13: beta 1.611, alpha 1.198. With b = β it would be 1.611.
    expect(toDifficulty(1.198, 1.611)).toBeCloseTo(1.345, 3);
    expect(toDifficulty(1.198, 1.611)).not.toBeCloseTo(1.611, 3);
    expect(toDifficulty(2, -1)).toBe(-0.5);
    expect(() => toDifficulty(0, 1)).toThrow();
  });
});

describe("dataset", () => {
  it("reads every row with the expected columns", () => {
    expect(readFeatures()).toHaveLength(TEMPLATE_COUNT * CLONES_PER_TEMPLATE);
    expect(readStats()).toHaveLength(TEMPLATE_COUNT * CLONES_PER_TEMPLATE);
  });

  it("has 64 templates with 1 to 4 elements", () => {
    const list = templates();
    expect(list).toHaveLength(64);
    expect(list.slice(0, 3).map((t) => t.template)).toEqual([6, 10, 11]);
    // Template 10 has three elements, the third of them static.
    expect(list[1]?.elements).toEqual([
      { color: 1, shape: 0, posTri: 0, posRow: 0, posCol: 0, size: 0 },
      { color: 0, shape: 2, posTri: 0, posRow: 0, posCol: 0, size: 0 },
      { color: 0, shape: 0, posTri: 0, posRow: 0, posCol: 0, size: 0 },
    ]);
    for (const t of list) {
      expect(t.elements.length).toBeGreaterThanOrEqual(1);
      expect(t.elements.length).toBeLessThanOrEqual(4);
    }
  });

  it("keeps the licence block of NOTICE.md", () => {
    const notice = licenseNotice();
    expect(notice.startsWith("MIT License\n")).toBe(true);
    expect(notice).toContain("Copyright (c) 2019-2022 Daw Lab");
    expect(notice).toContain("Permission is hereby granted");
    expect(notice).not.toContain("```");
  });
});

describe("bank parameters", () => {
  it("uses the MD clones for template 11", () => {
    const item = bankItem(11, "md");
    expect(item.source).toEqual({ template: 11, distractor: "md", cloneIds: [13, 14, 15] });
    expect(item.a).toBe(1.177);
    expect(item.b).toBe(1.585);
    expect(item.c).toBe(0.25);
  });

  it("uses the PD clones for template 10", () => {
    const item = bankItem(10, "pd");
    expect(item.source).toEqual({ template: 10, distractor: "pd", cloneIds: [10, 11, 12] });
    expect(item.a).toBe(1.1);
    expect(item.b).toBe(-0.997);
  });

  it("keeps the two distractor types of one template apart", () => {
    expect(cloneMean(11, "pd")).toEqual({ a: 1.294, b: -0.247, cloneIds: [16, 17, 18] });
    expect(cloneMean(11, "md")).toEqual({ a: 1.177, b: 1.585, cloneIds: [13, 14, 15] });
  });
});
