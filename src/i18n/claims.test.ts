import { describe, expect, it } from "vitest";
import {
  DISCLAIMER_KEYS,
  findCatalogViolations,
  findUnnegatedTerms,
  findUnqualifiedTerms,
  isEstimateKey,
} from "./claims.ts";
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
      "a unique technique",
      "No IQ score is reported",
      "適合度チェック",
    ]) {
      expect(findUnnegatedTerms(text), text).toEqual([]);
    }
    // The estimate disclaimer names the qualified terms, so it is checked by the qualifier rule.
    for (const text of [ja["disclaimer.estimate"], en["disclaimer.estimate"]]) {
      expect(findUnqualifiedTerms(text), text).toEqual([]);
    }
  });

  it("limits negation to the sentence and the 40-character window", () => {
    expect(findUnnegatedTerms("This is not new. It is an IQ test.")).toHaveLength(1);
    expect(findUnnegatedTerms(`Not ${"x".repeat(40)} IQ`)).toHaveLength(1);
    expect(findUnnegatedTerms("臨床。ではなく")).toHaveLength(1);
  });

  it("catalogs", () => {
    expect(DISCLAIMER_KEYS).toContain("disclaimer.estimate");
    expect(DISCLAIMER_KEYS).not.toContain("disclaimer.noIq");
    expect(findCatalogViolations(Object.entries(ja))).toEqual([]);
    expect(findCatalogViolations(Object.entries(en))).toEqual([]);
  });

  it("reports terms outside disclaimer keys even when negated", () => {
    expect(findCatalogViolations([["method.status", "This is not an IQ."]])).toEqual([
      { key: "method.status", term: "IQ", reason: "outside-disclaimer" },
    ]);
  });

  it("qualified terms pass", () => {
    for (const text of [
      "推定 IQ（参考値）",
      "推定IQ（参考値）",
      "推定偏差値（参考値）",
      "estimated IQ (reference value)",
      "Estimated IQ: 110 (a reference only)",
    ]) {
      expect(findUnqualifiedTerms(text), text).toEqual([]);
    }
  });

  it("label required", () => {
    expect(findUnqualifiedTerms("推定 IQ は 110 です")).toHaveLength(1);
    expect(findUnqualifiedTerms("参考値です。推定 IQ は 110 です")).toHaveLength(1);
    expect(findUnqualifiedTerms("Reference value. Estimated IQ is 110.")).toHaveLength(1);
  });

  it("the label must be a reference value, not any use of the word", () => {
    expect(findUnqualifiedTerms("Estimated IQ of the reference group is 110")).toHaveLength(1);
    expect(findUnqualifiedTerms("Estimated IQ (reference sample): 110")).toHaveLength(1);
    expect(findUnqualifiedTerms("Estimated IQ of the reference group is 110 (reference value)")).toEqual([]);
    expect(findUnqualifiedTerms("Estimated IQ and deviation score (reference values)")).toEqual([]);
    expect(findUnqualifiedTerms("Estimated IQ: 110 (a reference only)")).toEqual([]);
    expect(findUnqualifiedTerms("Estimated IQ: 110 (reference only)")).toHaveLength(1);
  });

  it("adjacency", () => {
    expect(findUnqualifiedTerms("推定された IQ（参考値）")).toHaveLength(1);
    expect(findUnqualifiedTerms("推定　IQ（参考値）")).toHaveLength(1);
    expect(findUnqualifiedTerms("推定。IQ（参考値）")).toHaveLength(1);
    expect(findUnqualifiedTerms("Estimated. IQ (reference)")).toHaveLength(1);
    expect(findUnqualifiedTerms("This is not an estimated IQ")).toEqual([]);
  });

  it("others stay strict", () => {
    expect(findUnqualifiedTerms("推定 知能指数（参考値）")).toHaveLength(1);
    expect(findUnqualifiedTerms("estimated diagnosis (reference)")).toHaveLength(1);
  });

  it("catalog scope", () => {
    expect(isEstimateKey("norm.result.iq")).toBe(true);
    expect(isEstimateKey("method.norms")).toBe(true);
    expect(isEstimateKey("method.normsLimits")).toBe(true);
    expect(isEstimateKey("disclaimer.main")).toBe(true);
    expect(isEstimateKey("result.title")).toBe(false);
    expect(isEstimateKey("method.status")).toBe(false);
    expect(findCatalogViolations([["result.note", "推定 IQ（参考値）"]])).toEqual([
      { key: "result.note", term: "IQ", reason: "outside-disclaimer" },
    ]);
    for (const key of ["norm.result.iq", "method.norms"]) {
      expect(findCatalogViolations([[key, "IQ は 110 です"]])).toEqual([
        { key, term: "IQ", reason: "not-negated" },
      ]);
      expect(findCatalogViolations([[key, "推定 IQ（参考値）は 110 です"]])).toEqual([]);
    }
  });
});
