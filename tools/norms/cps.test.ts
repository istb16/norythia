import { describe, expect, it } from "vitest";
import type { Sheet } from "./xlsx.ts";
import {
  EDUCATION_LEVELS,
  checkLayout,
  LEVEL_MAP,
  US_AGE_BANDS,
  categoryFor,
  cellWeights,
  educationByAge,
  readTable,
  rowCounts,
} from "./cps.ts";

const sheet = readTable();

describe("CPS 2022 table", () => {
  it("pinned cells", () => {
    expect(rowCounts(sheet, 9)).toMatchObject({ None: 43, "High school graduate3": 10065, "Bachelor's degree": 3305 });
    expect(rowCounts(sheet, 12)).toMatchObject({ "Some college, no degree": 3409, "Master's degree": 2567 });
    expect(rowCounts(sheet, 18)).toMatchObject({ "Associate's degree, academic": 1318, "Doctoral degree": 374 });
  });

  it("merged totals", () => {
    const counts = educationByAge(sheet);
    expect(counts).toEqual({
      "18-24": { highSchoolOrLess: 14524, someCollege: 9113, associate: 1714, bachelor: 3305, graduate: 324 },
      "25-34": { highSchoolOrLess: 14774, someCollege: 6960, associate: 4533, bachelor: 12734, graduate: 5584 },
      "35-44": { highSchoolOrLess: 14345, someCollege: 5860, associate: 4415, bachelor: 11181, graduate: 7387 },
      "45-54": { highSchoolOrLess: 14464, someCollege: 5297, associate: 4272, bachelor: 9692, graduate: 6405 },
      "55-64": { highSchoolOrLess: 17180, someCollege: 6130, associate: 4894, bachelor: 8899, graduate: 5073 },
      "65+": { highSchoolOrLess: 0, someCollege: 0, associate: 0, bachelor: 0, graduate: 0 },
    });
    const totals = Object.values(counts).map((c) => Object.values(c).reduce((s, x) => s + x, 0));
    expect(totals).toEqual([28980, 44585, 43188, 40130, 42176, 0]);
    const weights = cellWeights(counts);
    expect(weights).toHaveLength(US_AGE_BANDS.length * EDUCATION_LEVELS.length);
    expect(weights.reduce((s, c) => s + c.weight, 0)).toBeCloseTo(1, 12);
  });

  it("rejects a row whose total does not match its cells", () => {
    const bad: Sheet = new Map(sheet);
    bad.set("B9", String(Number(sheet.get("B9")) + 1000));
    expect(() => rowCounts(bad, 9)).toThrow(/row 9 sums to/);
    // Rounding-sized differences are tolerated.
    const near: Sheet = new Map(sheet);
    near.set("B9", String(Number(sheet.get("B9")) + 5));
    expect(() => rowCounts(near, 9)).not.toThrow();
    // A cell that is not a count is rejected too.
    const text: Sheet = new Map(sheet);
    text.set("C9", "n/a");
    expect(() => rowCounts(text, 9)).toThrow(/not a count/);
  });

  it("rejects a shifted or different table", () => {
    expect(() => checkLayout(sheet)).not.toThrow();

    const title: Sheet = new Map(sheet);
    title.set("A2", "Table 2. Something else");
    expect(() => checkLayout(title)).toThrow(/A2/);

    const units: Sheet = new Map(sheet);
    units.set("A3", "(Numbers in millions.)");
    expect(() => checkLayout(units)).toThrow(/A3/);

    const header: Sheet = new Map(sheet);
    header.set("C6", "Some other column");
    expect(() => checkLayout(header)).toThrow(/unexpected attainment columns/);

    const swapped: Sheet = new Map(sheet);
    swapped.set("C6", sheet.get("D6") ?? "");
    swapped.set("D6", sheet.get("C6") ?? "");
    expect(() => checkLayout(swapped)).toThrow(/unexpected attainment columns/);

    const missing: Sheet = new Map(sheet);
    missing.delete("Q6");
    expect(() => checkLayout(missing)).toThrow(/Q6/);
  });

  it("mapping", () => {
    const labels = "CDEFGHIJKLMNOPQ".split("").map((c) => sheet.get(`${c}6`)?.trim() ?? "");
    expect(labels).toEqual(Object.keys(LEVEL_MAP));
    for (const label of labels) expect(EDUCATION_LEVELS).toContain(categoryFor(label));
    expect(new Set(labels.map(categoryFor))).toEqual(new Set(EDUCATION_LEVELS));
    expect(() => categoryFor("Some other degree")).toThrow(/unknown/);
  });
});

describe("age bands", () => {
  it("keeps 65 and over apart from 55–64 and gives it no US weight", async () => {
    const { ageBandFor } = await import("./calibration.ts");
    expect(ageBandFor(55)).toBe("55-64");
    expect(ageBandFor(64)).toBe("55-64");
    expect(ageBandFor(65)).toBe("65+");
    expect(ageBandFor(74)).toBe("65+");
    const weights = cellWeights(educationByAge(sheet));
    const older = weights.filter((c) => c.band === "65+");
    expect(older).toHaveLength(EDUCATION_LEVELS.length);
    expect(older.every((c) => c.weight === 0)).toBe(true);
    expect(US_AGE_BANDS.find((b) => b.id === "55-64")?.ageMax).toBe(64);
  });
});
