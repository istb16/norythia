import { describe, expect, it } from "vitest";
import { DISCLAIMER_KEYS, findCatalogViolations, findUnnegatedTerms } from "./claims.ts";
import { en } from "./messages/en.ts";
import { ja } from "./messages/ja.ts";

describe("wording check", () => {
  it("must fail", () => {
    for (const text of [
      "This is an IQ test, no doubt",
      "IQ score: no waiting",
      "Not sure? Take the IQ test",
      "IQ を測定します",
      "診断結果を表示します",
    ]) {
      expect(findUnnegatedTerms(text), text).not.toEqual([]);
    }
  });

  it("must pass", () => {
    for (const text of [
      ja["disclaimer.main"],
      en["disclaimer.main"],
      ja["disclaimer.noIq"],
      en["disclaimer.noIq"],
      "a unique technique",
      "No IQ score is reported",
      "適合度チェック",
    ]) {
      expect(findUnnegatedTerms(text), text).toEqual([]);
    }
  });

  it("limits negation to the sentence and the 40-character window", () => {
    expect(findUnnegatedTerms("This is not new. It is an IQ test.")).toHaveLength(1);
    expect(findUnnegatedTerms(`Not ${"x".repeat(40)} IQ`)).toHaveLength(1);
    expect(findUnnegatedTerms("臨床。ではなく")).toHaveLength(1);
  });

  it("catalogs", () => {
    expect(DISCLAIMER_KEYS).toContain("disclaimer.noIq");
    expect(findCatalogViolations(Object.entries(ja))).toEqual([]);
    expect(findCatalogViolations(Object.entries(en))).toEqual([]);
  });

  it("reports terms outside disclaimer keys even when negated", () => {
    expect(findCatalogViolations([["method.status", "This is not an IQ."]])).toEqual([
      { key: "method.status", term: "IQ", reason: "outside-disclaimer" },
    ]);
  });
});
