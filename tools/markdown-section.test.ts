import { describe, expect, it } from "vitest";
import { markdownSection } from "./markdown-section.ts";

const DOC = ["# Title", "", "## A", "a1", "### A.1", "a2", "## B", "b1", "", "## C", "c1", ""].join("\n");

describe("markdownSection", () => {
  it("stops at the next heading of the same or a higher level, keeping deeper ones", () => {
    expect(markdownSection(DOC, "## A", false)).toBe("\na1\n### A.1\na2");
    expect(markdownSection(DOC, "## A", true)).toBe("## A\na1\n### A.1\na2\n");
    expect(markdownSection(DOC, "### A.1", false)).toBe("\na2");
  });

  it("runs to the end of the text for the last section", () => {
    expect(markdownSection(DOC, "## C", false)).toBe("\nc1\n");
    expect(markdownSection(DOC, "## C", true)).toBe("## C\nc1\n");
  });

  it("removes the whole section with includeHeading", () => {
    expect(DOC.replace(markdownSection(DOC, "## B", true), "")).toBe(["# Title", "", "## A", "a1", "### A.1", "a2", "## C", "c1", ""].join("\n"));
  });

  it("throws for a missing heading", () => {
    expect(() => markdownSection(DOC, "## D", false)).toThrow("no section ## D");
  });
});
