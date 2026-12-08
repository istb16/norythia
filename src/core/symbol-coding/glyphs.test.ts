import { describe, expect, it } from "vitest";
import {
  canonical,
  canonicalForms,
  difference,
  eligibleForms,
  exclusionMasks,
  inFamily,
  isConnected,
  maskOf,
  orientations,
  SEGMENTS,
  segmentIndex,
  segmentsOf,
  spansBox,
  SYMMETRIES,
  transform,
  type Segment,
} from "./glyphs.ts";

const PLUS: Segment[] = [[1, 0, 1, 1], [1, 1, 1, 2], [0, 1, 1, 1], [1, 1, 2, 1]];
const L: Segment[] = [[0, 0, 0, 1], [0, 1, 0, 2], [0, 2, 1, 2], [1, 2, 2, 2]];

describe("the lattice", () => {
  it("has 6 horizontal, 6 vertical and 8 diagonal segments", () => {
    expect(SEGMENTS).toHaveLength(20);
    const kind = ([x1, y1, x2, y2]: Segment) => (y1 === y2 ? "h" : x1 === x2 ? "v" : "d");
    expect(SEGMENTS.filter((s) => kind(s) === "h")).toHaveLength(6);
    expect(SEGMENTS.filter((s) => kind(s) === "v")).toHaveLength(6);
    expect(SEGMENTS.filter((s) => kind(s) === "d")).toHaveLength(8);
  });

  it("finds a segment in either endpoint order and refuses points that are not adjacent", () => {
    expect(segmentIndex(1, 1, 0, 0)).toBe(segmentIndex(0, 0, 1, 1));
    expect(() => segmentIndex(0, 0, 2, 0)).toThrow();
    expect(() => maskOf([[0, 0, 1, 0], [1, 0, 0, 0]])).toThrow(/twice/);
  });

  it("maps segments to segments under each of the eight symmetries, which are distinct", () => {
    const all = (1 << 20) - 1;
    for (let g = 0; g < SYMMETRIES.length; g++) expect(transform(all, g)).toBe(all);
    // L is symmetric about the anti-diagonal; the L with a slanted foot is not.
    expect(new Set(orientations(maskOf(L))).size).toBe(4);
    expect(new Set(orientations(maskOf([[0, 0, 0, 1], [0, 1, 0, 2], [0, 2, 1, 2], [1, 2, 2, 1]]))).size).toBe(8);
    expect(new Set(orientations(maskOf(PLUS))).size).toBe(1);
  });
});

describe("the family", () => {
  it("requires four connected segments that reach every side", () => {
    expect(inFamily(maskOf(L))).toBe(true);
    expect(inFamily(maskOf(PLUS))).toBe(true);
    // Two separate lines.
    const apart = maskOf([[0, 0, 1, 0], [1, 0, 2, 0], [0, 2, 1, 2], [1, 2, 2, 2]]);
    expect(isConnected(apart)).toBe(false);
    // Not reaching the bottom row.
    const short = maskOf([[0, 0, 1, 0], [1, 0, 2, 0], [0, 1, 1, 1], [1, 0, 1, 1]]);
    expect(spansBox(short)).toBe(false);
    // Three segments.
    expect(inFamily(maskOf(L.slice(0, 3)))).toBe(false);
  });

  it("has 99 canonical forms, each its own canonical form and in the family", () => {
    const forms = canonicalForms();
    expect(forms).toHaveLength(99);
    for (const m of forms) {
      expect(inFamily(m)).toBe(true);
      expect(canonical(m)).toBe(m);
      for (const o of orientations(m)) expect(canonical(o)).toBe(m);
    }
    expect([...forms].sort((a, b) => a - b)).toEqual(forms);
  });
});

describe("difference", () => {
  it("is 0 for a glyph and any of its images, symmetric, and counts the segments in one but not the other", () => {
    const l = maskOf(L);
    for (const o of orientations(l)) expect(difference(l, o)).toBe(0);
    const p = maskOf(PLUS);
    expect(difference(l, p)).toBe(difference(p, l));
    // L and the + share no segment under any symmetry.
    expect(difference(l, p)).toBe(8);
    // L and Γ-with-a-tail differ in one segment each way.
    const near = maskOf([[0, 0, 0, 1], [0, 1, 0, 2], [0, 2, 1, 2], [1, 2, 2, 1]]);
    expect(difference(l, near)).toBe(2);
  });
});

describe("the exclusion list", () => {
  it("takes canonical forms only and removes them from the eligible forms", () => {
    const l = canonical(maskOf(L));
    const list = [{ segments: segmentsOf(l), resembles: "L" }];
    expect(exclusionMasks(list)).toEqual(new Set([l]));
    expect(eligibleForms(list)).toHaveLength(98);
    expect(eligibleForms(list)).not.toContain(l);
  });

  it("refuses an entry that is not canonical, not in the family, or listed twice", () => {
    const l = canonical(maskOf(L));
    const other = orientations(l).find((o) => o !== l) as number;
    expect(() => exclusionMasks([{ segments: segmentsOf(other), resembles: "L" }])).toThrow(/canonical/);
    expect(() => exclusionMasks([{ segments: L.slice(0, 3), resembles: "?" }])).toThrow(/family/);
    expect(() => exclusionMasks([{ segments: segmentsOf(l), resembles: "L" }, { segments: segmentsOf(l), resembles: "Γ" }])).toThrow(/twice/);
  });
});
