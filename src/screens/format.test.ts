import { describe, expect, it } from "vitest";
import { format, type Translate } from "../i18n/index.ts";
import { en } from "../i18n/messages/en.ts";
import { formatDecimal, formatInteger, formatScore, formatScoreBound, formatThetaBound, edgeText, intervalText } from "./format.ts";

const t: Translate = (key, vars) => format(en[key], vars);

describe("formatDecimal", () => {
  it("never shows a negative zero", () => {
    expect(formatDecimal(-0.004)).toBe("0.00");
    expect(formatDecimal(-0)).toBe("0.00");
    expect(formatDecimal(-0.004, 1)).toBe("0.0");
  });

  it("keeps the sign and digits otherwise", () => {
    expect(formatDecimal(-0.006)).toBe("-0.01");
    expect(formatDecimal(1.234)).toBe("1.23");
    expect(formatDecimal(0.5, 3)).toBe("0.500");
  });
});

describe("edgeText", () => {
  it("stands in only for an interval whose two ends are the same open end", () => {
    const at = (bound: "atOrAbove" | "atOrBelow" | null) => ({ bound });
    expect(edgeText(at("atOrAbove"), at("atOrAbove"), t)).toBe(en["norm.result.edge.atOrAbove"]);
    expect(edgeText(at("atOrBelow"), at("atOrBelow"), t)).toBe(en["norm.result.edge.atOrBelow"]);
    expect(edgeText(at("atOrBelow"), at("atOrAbove"), t)).toBeNull();
    expect(edgeText(at(null), at("atOrAbove"), t)).toBeNull();
    expect(edgeText(at(null), at(null), t)).toBeNull();
  });

  it("replaces the interval line, and only then", () => {
    expect(intervalText({ lo: "1", hi: "2", edge: null }, false, t)).toBe("About 95% interval: 1 to 2");
    expect(intervalText({ lo: "1", hi: "2", edge: null }, true, t)).toBe("Indicative interval: 1 to 2");
    expect(intervalText({ lo: "1", hi: "1", edge: "edge" }, true, t)).toBe("edge");
  });
});

describe("formatScore", () => {
  it("never shows a negative zero", () => {
    expect(formatScore(-0.4)).toBe("0");
    expect(formatScore(-0)).toBe("0");
  });

  it("rounds to an integer", () => {
    expect(formatScore(114.6)).toBe("115");
    expect(formatScore(-3.2)).toBe("-3");
  });
});

describe("formatScoreBound", () => {
  it("adds the bound text at either display bound and none for a plain value", () => {
    expect(formatScoreBound({ value: 145, bound: "atOrAbove" }, t)).toBe(
      format(en["norm.result.atOrAbove"], { value: "145" }),
    );
    expect(formatScoreBound({ value: 55, bound: "atOrBelow" }, t)).toBe(
      format(en["norm.result.atOrBelow"], { value: "55" }),
    );
    expect(formatScoreBound({ value: 103, bound: null }, t)).toBe("103");
    expect(formatScoreBound({ value: -0.2, bound: null }, t)).toBe("0");
  });
});

describe("formatThetaBound", () => {
  it("adds the bound text at a table end and none for a plain value", () => {
    expect(formatThetaBound({ value: 4, bound: "atOrAbove" }, t)).toBe("+4.00 or above");
    expect(formatThetaBound({ value: -4, bound: "atOrBelow" }, t)).toBe("-4.00 or below");
    expect(formatThetaBound({ value: 0.254, bound: null }, t)).toBe("+0.25");
    expect(formatThetaBound({ value: -0.001, bound: null }, t)).toBe("0.00");
  });
});

describe("formatInteger", () => {
  it("groups thousands and leaves small numbers alone", () => {
    expect(formatInteger(311175)).toBe("311,175");
    expect(formatInteger(25579)).toBe("25,579");
    expect(formatInteger(1000)).toBe("1,000");
    expect(formatInteger(999)).toBe("999");
    expect(formatInteger(0)).toBe("0");
  });
});
