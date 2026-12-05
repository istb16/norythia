import { describe, expect, it } from "vitest";
import { buildXlsx, buildZip } from "../zip-fixture.ts";
import { decodeXml, forEachCell, readSheet, readZipEntry, sharedStrings, sheetPath, zipEntries } from "./xlsx.ts";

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

describe("the zip part on a buffer", () => {
  it("reads stored and deflated members of a zip held in memory, and an .xlsx inside it", () => {
    const inner = buildXlsx("Data", [
      ["id", "value"],
      ["1", "a & b"],
      ["#N/A", ""],
    ]);
    const outer = buildZip([
      { name: "dir/readme.txt", data: "hello", deflate: true },
      { name: "dir/book.xlsx", data: inner },
    ]);
    const entries = zipEntries(outer);
    expect([...entries.keys()]).toEqual(["dir/readme.txt", "dir/book.xlsx"]);
    expect(entries.get("dir/book.xlsx")?.method).toBe(0);
    expect(readZipEntry(outer, entries, "dir/readme.txt").toString("utf8")).toBe("hello");
    const book = readZipEntry(outer, entries, "dir/book.xlsx");
    expect(book.equals(inner)).toBe(true);
    const bookEntries = zipEntries(book);
    const cells = new Map<string, string>();
    const xml = readZipEntry(book, bookEntries, sheetPath(book, bookEntries, "Data")).toString("utf8");
    forEachCell(xml, sharedStrings(book, bookEntries), (ref, value) => cells.set(ref, value));
    expect(Object.fromEntries(cells)).toEqual({ A1: "id", B1: "value", A2: "1", B2: "a & b", A3: "#N/A" });
  });

  it("rejects a missing member and a size that does not match the directory", () => {
    const zip = buildZip([{ name: "a.txt", data: "abc" }]);
    const entries = zipEntries(zip);
    expect(() => readZipEntry(zip, entries, "b.txt")).toThrow(/b\.txt not found/);
    const entry = entries.get("a.txt");
    if (!entry) throw new Error("no entry");
    entry.size = 4;
    expect(() => readZipEntry(zip, entries, "a.txt")).toThrow(/3 bytes, expected 4/);
  });
});

describe("decodeXml", () => {
  it("decodes predefined entities and character references", () => {
    expect(decodeXml("a &amp; b &lt;c&gt; &quot;d&quot; &apos;e&apos; &#65;&#x42;")).toBe(`a & b <c> "d" 'e' AB`);
  });
});
