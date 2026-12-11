import { describe, expect, it } from "vitest";
import { HASHTAG, SITE_URL } from "../../config.ts";
import { MAX_WEIGHTED_LENGTH, weightedLength } from "../share/share.ts";
import { buildScodeShare, type ScodeShareParts } from "./share.ts";

const URL = "https://example.test";
const tail = `\n${URL} ${HASHTAG}`;

/** Parts of ASCII text with controlled lengths (each character weighs 1). */
function parts(sizes: { full: number; short: number; value: number | null; qualifications: number }, overrides: Partial<ScodeShareParts> = {}): ScodeShareParts {
  const text = (label: string, n: number) => label + "x".repeat(Math.max(0, n - label.length));
  return {
    line: text("FULL", sizes.full),
    lineWithZ: text("FULLZ", sizes.full + 10),
    lineShort: text("SHORT", sizes.short),
    lineShortWithZ: text("SHORTZ", sizes.short + 10),
    value: sizes.value === null ? null : text("VALUE", sizes.value),
    qualifications: [text("QUAL", sizes.qualifications)],
    separator: " ",
    ...overrides,
  };
}

/** The weighted length of a text made of line 1, the value, the qualifications and the tail. */
const lengthOf = (...lines: string[]) => weightedLength(`${lines.join("\n")}${tail}`);

describe("buildScodeShare", () => {
  it("uses the full line with the z when everything fits", () => {
    const p = parts({ full: 40, short: 20, value: 60, qualifications: 60 });
    const share = buildScodeShare(p, true, URL);
    expect(share).toMatchObject({ line: "full", z: true });
    expect(share.text).toBe(`${p.lineWithZ}\n${p.value}\n${p.qualifications[0]}${tail}`);
  });

  it("uses the full line without the z when asked for none", () => {
    const p = parts({ full: 40, short: 20, value: 60, qualifications: 60 });
    const share = buildScodeShare(p, false, URL);
    expect(share).toMatchObject({ line: "full", z: false });
    expect(share.text).toBe(`${p.line}\n${p.value}\n${p.qualifications[0]}${tail}`);
  });

  it("falls back in order: the short line with the z, then the short line without it, then no line 1", () => {
    const base = { short: 20, value: 60 };
    // Only the full line (with z, 50) is too long.
    let qualifications = 100;
    let p = parts({ full: 40, ...base, qualifications });
    while (lengthOf(p.lineWithZ, p.value as string, p.qualifications[0] as string) <= MAX_WEIGHTED_LENGTH) {
      qualifications += 1;
      p = parts({ full: 40, ...base, qualifications });
    }
    expect(lengthOf(p.lineShortWithZ, p.value as string, p.qualifications[0] as string)).toBeLessThanOrEqual(MAX_WEIGHTED_LENGTH);
    expect(buildScodeShare(p, true, URL)).toMatchObject({ line: "short", z: true });

    // The short line with the z (30) is too long, without it (20) fits.
    while (lengthOf(p.lineShortWithZ, p.value as string, p.qualifications[0] as string) <= MAX_WEIGHTED_LENGTH) {
      qualifications += 1;
      p = parts({ full: 40, ...base, qualifications });
    }
    expect(lengthOf(p.lineShort, p.value as string, p.qualifications[0] as string)).toBeLessThanOrEqual(MAX_WEIGHTED_LENGTH);
    const dropped = buildScodeShare(p, true, URL);
    expect(dropped).toMatchObject({ line: "short", z: false });
    expect(dropped.text).toContain(p.lineShort);
    expect(dropped.text).not.toContain("SHORTZ");

    // Even the short line without the z is too long: line 1 goes.
    while (lengthOf(p.lineShort, p.value as string, p.qualifications[0] as string) <= MAX_WEIGHTED_LENGTH) {
      qualifications += 1;
      p = parts({ full: 40, ...base, qualifications });
    }
    expect(lengthOf(p.value as string, p.qualifications[0] as string)).toBeLessThanOrEqual(MAX_WEIGHTED_LENGTH);
    const omitted = buildScodeShare(p, true, URL);
    expect(omitted).toMatchObject({ line: null, z: false });
    expect(omitted.text).toBe(`${p.value}\n${p.qualifications[0]}${tail}`);
  });

  it("without the z asked for, steps from the full line to the short line to none", () => {
    const base = { short: 20, value: 60 };
    let qualifications = 100;
    let p = parts({ full: 40, ...base, qualifications });
    while (lengthOf(p.line, p.value as string, p.qualifications[0] as string) <= MAX_WEIGHTED_LENGTH) {
      qualifications += 1;
      p = parts({ full: 40, ...base, qualifications });
    }
    expect(buildScodeShare(p, false, URL)).toMatchObject({ line: "short", z: false });
    while (lengthOf(p.lineShort, p.value as string, p.qualifications[0] as string) <= MAX_WEIGHTED_LENGTH) {
      qualifications += 1;
      p = parts({ full: 40, ...base, qualifications });
    }
    expect(buildScodeShare(p, false, URL)).toMatchObject({ line: null, z: false });
  });

  it("returns the last form, without line 1, even when it does not fit, and keeps every qualification", () => {
    const p = parts({ full: 40, short: 20, value: 100, qualifications: 400 });
    const share = buildScodeShare(p, true, URL);
    expect(weightedLength(share.text)).toBeGreaterThan(MAX_WEIGHTED_LENGTH);
    expect(share).toMatchObject({ line: null, z: false });
    expect(share.text).toBe(`${p.value}\n${p.qualifications[0]}${tail}`);
    expect(buildScodeShare(p, false, URL)).toMatchObject({ line: null, z: false });
  });

  it("joins the qualifications with the separator on one line", () => {
    const p = parts({ full: 20, short: 10, value: 20, qualifications: 10 }, { qualifications: ["A", "B", "C"], separator: " / " });
    expect(buildScodeShare(p, true, URL).text).toBe(`${p.lineWithZ}\n${p.value}\nA / B / C${tail}`);
  });

  describe("without the value line", () => {
    it("is line 1 with the z when asked, and the qualifications; the length is never trimmed", () => {
      const p = parts({ full: 40, short: 20, value: null, qualifications: 400 });
      const withZ = buildScodeShare(p, true, URL);
      expect(withZ).toMatchObject({ line: "full", z: true });
      expect(withZ.text).toBe(`${p.lineWithZ}\n${p.qualifications[0]}${tail}`);
      const without = buildScodeShare(p, false, URL);
      expect(without).toMatchObject({ line: "full", z: false });
      expect(without.text).toBe(`${p.line}\n${p.qualifications[0]}${tail}`);
    });

    it("drops the empty qualification line", () => {
      const p = parts({ full: 40, short: 20, value: null, qualifications: 0 }, { qualifications: [] });
      expect(buildScodeShare(p, false, URL).text).toBe(`${p.line}${tail}`);
    });
  });

  it("ends with the site address and the hashtag by default", () => {
    const p = parts({ full: 40, short: 20, value: null, qualifications: 10 });
    expect(buildScodeShare(p, false).text.endsWith(`\n${SITE_URL} ${HASHTAG}`)).toBe(true);
  });
});
