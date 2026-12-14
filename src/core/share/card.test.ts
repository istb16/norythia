import { describe, expect, it } from "vitest";
import { HASHTAG, SITE_URL } from "../../config.ts";
import { axisX, buildShareCard, cardTexts, iqRange, type CardAxis, type CardValue } from "./card.ts";

const axis: CardAxis = { value: 112, lo: 104, hi: 120, min: 55, max: 145, minLabel: "55", maxLabel: "145" };
const estimate = { label: "IQ label", value: "112", interval: "95%: 104 - 120", axis };
const theta: CardValue = { label: "θ label", value: "0.42", interval: "95%: 0.10 - 0.80" };

describe("share card (#47)", () => {
  it("shows the estimate large with θ beside it, θ alone, or neither", () => {
    const both = buildShareCard({ title: "T", estimate, theta, notes: ["n"] });
    expect(both.primary).toBe(estimate);
    expect(both.axis).toBe(axis);
    expect(both.secondary).toBe(theta);

    const thetaOnly = buildShareCard({ title: "T", estimate: null, theta, notes: [] });
    expect(thetaOnly.primary).toBe(theta);
    expect(thetaOnly.axis).toBeNull();
    expect(thetaOnly.secondary).toBeNull();

    const none = buildShareCard({ title: "T", estimate: null, theta: null, notes: [] });
    expect(none.primary).toBeNull();
    expect(none.secondary).toBeNull();
  });

  it("names the site by its host and the hashtag", () => {
    const card = buildShareCard({ title: "T", estimate: null, theta: null, notes: [] });
    expect(card.site).toBe(new URL(SITE_URL).host);
    expect(card.site).not.toMatch(/^https?:/);
    expect(card.hashtag).toBe(HASHTAG);
  });

  it("lists every text in reading order, notes included", () => {
    const card = buildShareCard({ title: "T", estimate, theta, notes: ["first", "second"] });
    expect(cardTexts(card)).toEqual([
      "NORYTHIA",
      "T",
      "IQ label",
      "112",
      "95%: 104 - 120",
      "55",
      "145",
      "θ label",
      "0.42",
      "95%: 0.10 - 0.80",
      "first",
      "second",
      card.site,
      HASHTAG,
    ]);
  });

  it("places values on the display range and clamps the ends", () => {
    expect(axisX(100, axis, 0, 900)).toBe(450);
    expect(axisX(55, axis, 100, 1000)).toBe(100);
    expect(axisX(145, axis, 100, 1000)).toBe(1000);
    expect(axisX(10, axis, 100, 1000)).toBe(100);
    expect(axisX(200, axis, 100, 1000)).toBe(1000);
    expect(axisX(1, { min: 1, max: 1 }, 0, 10)).toBe(5);
  });

  it("derives the IQ range from the score definition and the shown z", () => {
    expect(iqRange({ scores: { iq: { mean: 100, sd: 15 } }, display: { zMin: -3, zMax: 3 } })).toEqual({ min: 55, max: 145 });
  });
});
