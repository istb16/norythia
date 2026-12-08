import { describe, expect, it } from "vitest";
import { HASHTAG } from "../../config.ts";
import { MAX_WEIGHTED_LENGTH, weightedLength } from "../share/share.ts";
import { buildMrotShare, type MrotShareParts } from "./share.ts";

const URL = "https://example.test/";
const rep = (c: string, n: number) => c.repeat(n);

/** Without line 1 the text is 185 long (value 50, qualifications 100, URL and tag 33, two line breaks), so line 1 fits up to 94. */
function parts(over: Partial<MrotShareParts> = {}): MrotShareParts {
  return {
    line: rep("l", 90),
    lineWithTheta: rep("t", 90),
    lineShort: rep("s", 90),
    lineShortWithTheta: rep("u", 90),
    value: rep("v", 50),
    qualifications: [rep("q", 49), rep("r", 50)],
    separator: " ",
    ...over,
  };
}
const tooLong = 95;

describe("buildMrotShare with a value line", () => {
  it("uses the full line with θ when it fits", () => {
    const r = buildMrotShare(parts(), true, URL);
    expect(r).toMatchObject({ line: "full", theta: true });
    expect(r.text.startsWith(rep("t", 90))).toBe(true);
    expect(weightedLength(r.text)).toBeLessThanOrEqual(MAX_WEIGHTED_LENGTH);
  });

  it("drops to the short line with θ, then the short line without θ, then line 1", () => {
    const step1 = buildMrotShare(parts({ lineWithTheta: rep("t", tooLong) }), true, URL);
    expect(step1).toMatchObject({ line: "short", theta: true });
    expect(step1.text.startsWith(rep("u", 90))).toBe(true);
    const step2 = buildMrotShare(parts({ lineWithTheta: rep("t", tooLong), lineShortWithTheta: rep("u", tooLong) }), true, URL);
    expect(step2).toMatchObject({ line: "short", theta: false });
    expect(step2.text.startsWith(rep("s", 90))).toBe(true);
    const step3 = buildMrotShare(
      parts({ lineWithTheta: rep("t", tooLong), lineShortWithTheta: rep("u", tooLong), lineShort: rep("s", tooLong) }),
      true,
      URL,
    );
    expect(step3).toMatchObject({ line: null, theta: false });
    expect(step3.text.startsWith(rep("v", 50))).toBe(true);
    expect(weightedLength(step3.text)).toBeLessThanOrEqual(MAX_WEIGHTED_LENGTH);
  });

  it("without θ tries the full line, then the short line, then line 1", () => {
    expect(buildMrotShare(parts(), false, URL)).toMatchObject({ line: "full", theta: false });
    expect(buildMrotShare(parts({ line: rep("l", tooLong) }), false, URL)).toMatchObject({ line: "short", theta: false });
    expect(buildMrotShare(parts({ line: rep("l", tooLong), lineShort: rep("s", tooLong) }), false, URL)).toMatchObject({ line: null, theta: false });
  });

  it("always keeps the value and every qualification, in order, and ends with the URL and tag", () => {
    const r = buildMrotShare(
      parts({ lineWithTheta: rep("t", tooLong), lineShortWithTheta: rep("u", tooLong), lineShort: rep("s", tooLong) }),
      true,
      URL,
    );
    expect(r.text).toBe(`${rep("v", 50)}\n${rep("q", 49)} ${rep("r", 50)}\n${URL} ${HASHTAG}`);
  });

  it("returns the last candidate even when it does not fit", () => {
    const r = buildMrotShare(parts({ value: rep("v", 200) }), true, URL);
    expect(r).toMatchObject({ line: null, theta: false });
    expect(weightedLength(r.text)).toBeGreaterThan(MAX_WEIGHTED_LENGTH);
    expect(r.text.startsWith(rep("v", 200))).toBe(true);
  });
});

describe("buildMrotShare without a value line", () => {
  it("is line 1 and the qualifications, with θ only when asked, and never shortened", () => {
    const p = parts({ value: null, line: rep("l", 200), lineWithTheta: rep("t", 200) });
    const without = buildMrotShare(p, false, URL);
    expect(without).toMatchObject({ line: "full", theta: false });
    expect(without.text).toBe(`${rep("l", 200)}\n${rep("q", 49)} ${rep("r", 50)}\n${URL} ${HASHTAG}`);
    const withTheta = buildMrotShare(p, true, URL);
    expect(withTheta).toMatchObject({ line: "full", theta: true });
    expect(withTheta.text.startsWith(rep("t", 200))).toBe(true);
  });
});
