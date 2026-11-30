import { describe, expect, it } from "vitest";
import { decodeXml, readSheet } from "./xlsx.ts";

const TABLE = new URL("../../docs/reference/datasets/ds-005/table-1-1.xlsx", import.meta.url);

describe("readSheet", () => {
  it("reads the stored table", () => {
    const sheet = readSheet(TABLE, "attain01_2022");
    expect(sheet.get("A2")).toBe(
      "Table 1. Educational Attainment of the Population 18 Years and Over, by Age, Sex, Race, and Hispanic Origin: 2022",
    );
    expect(sheet.get("A7")).toBe("Both Sexes");
    expect(sheet.get("B6")).toBe("Total");
    expect(sheet.get("C6")).toBe("None");
    expect(sheet.get("L6")).toBe("Associate's degree, occupational");
    expect(sheet.get("Q6")).toBe("Doctoral degree");
    expect(sheet.get("A9")?.trim()).toBe("18 to 24 years");
    expect(sheet.get("B9")).toBe("28981");
    expect(sheet.get("N9")).toBe("3305");
  });

  it("throws for an unknown sheet", () => {
    expect(() => readSheet(TABLE, "no such sheet")).toThrow(/not found/);
  });
});

describe("decodeXml", () => {
  it("decodes predefined entities and character references", () => {
    expect(decodeXml("a &amp; b &lt;c&gt; &quot;d&quot; &apos;e&apos; &#65;&#x42;")).toBe(`a & b <c> "d" 'e' AB`);
  });
});
