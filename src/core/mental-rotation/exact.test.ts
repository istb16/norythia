import { describe, expect, it } from "vitest";
import { categoryProbs } from "../symmetry-span/gpcm.ts";
import { enumerateVectors, meanEap, mixedProbs, shiftMixture, tailPoints, vectorProbs } from "./exact.ts";
import { eapFromBlockScores, makeBlockEap, type BlockItem } from "./totals.ts";

const QUAD = { min: -6, max: 6, points: 121 };
const map = (cut: number[]) => Array.from({ length: 25 }, (_, s) => cut.filter((c) => s >= c).length);
const ITEMS: BlockItem[] = [
  { id: "2-mixed", categoryOf: map([10, 20]), a: 1.3, b: [-0.6, 0.8] },
  { id: "2-paired", categoryOf: map([12]), a: 0.7, b: [0.2] },
  { id: "8-mixed", categoryOf: map([8, 16]), a: 1, b: [-1, 1] },
  { id: "8-paired", categoryOf: map([6, 12, 18]), a: 0.9, b: [-0.8, 0, 0.9] },
];

describe("exact-table helpers (#13)", () => {
  const en = enumerateVectors(ITEMS, QUAD);

  it("enumerates every category vector once, sorted by EAP, each EAP that of the app's per-block totals", () => {
    expect(en.radix).toEqual([3, 2, 3, 4]);
    expect(en.eap.length).toBe(72);
    const seen = new Set<string>();
    const engine = makeBlockEap(ITEMS, QUAD);
    for (let v = 0; v < en.eap.length; v++) {
      const c = Array.from(en.cats.subarray(v * 4, v * 4 + 4));
      seen.add(c.join());
      if (v > 0) expect(en.eap[v] as number).toBeGreaterThanOrEqual(en.eap[v - 1] as number);
      // A raw score in each category reproduces the EAP through the app's path.
      const score = (j: number) => (ITEMS[j] as BlockItem).categoryOf.indexOf(c[j] as number);
      expect(eapFromBlockScores(engine, ITEMS, { "2-mixed": score(0), "2-paired": score(1), "8-mixed": score(2), "8-paired": score(3) })).toBeCloseTo(en.eap[v] as number, 14);
    }
    expect(seen.size).toBe(72);
  });

  it("gives each vector the product of its blocks' category probabilities, summing to 1", () => {
    const theta = 0.37;
    const p = vectorProbs(en, theta);
    expect(p.reduce((s, x) => s + x, 0)).toBeCloseTo(1, 12);
    const dists = ITEMS.map((i) => categoryProbs(i.a, i.b, theta));
    for (let v = 0; v < en.eap.length; v++) {
      const want = [0, 1, 2, 3].reduce((s, j) => s * ((dists[j] as number[])[en.cats[v * 4 + j] as number] as number), 1);
      expect(p[v]).toBeCloseTo(want, 15);
    }
  });

  it.each([
    ["three", ITEMS.slice(0, 3), [3, 2, 3]],
    ["two", [ITEMS[3] as BlockItem, ITEMS[0] as BlockItem], [4, 3]],
  ])("with %s blocks (the loop for any number of blocks), each vector has the product of its category probabilities", (_, items, radix) => {
    const small = enumerateVectors(items, QUAD);
    expect(small.radix).toEqual(radix);
    const J = items.length;
    for (const theta of [-1.1, 0.6]) {
      const p = vectorProbs(small, theta);
      expect(p).toHaveLength(radix.reduce((s, r) => s * r, 1));
      expect(p.reduce((s, x) => s + x, 0)).toBeCloseTo(1, 12);
      const dists = items.map((i) => categoryProbs(i.a, i.b, theta));
      for (let v = 0; v < p.length; v++) {
        const want = dists.reduce((s, d, j) => s * (d[small.cats[v * J + j] as number] as number), 1);
        expect(p[v]).toBeCloseTo(want, 15);
      }
    }
  });

  it("the unrolled path for four blocks equals the loop: a fifth block with one category changes nothing", () => {
    // The fifth block's only category has probability 1, so with five blocks the loop must give the four-block values.
    const five = { ...en, items: [...ITEMS, { a: 1, b: [] }], radix: [...en.radix, 1], cats: Uint8Array.from({ length: en.eap.length * 5 }, (_, k) => (k % 5 === 4 ? 0 : (en.cats[Math.floor(k / 5) * 4 + (k % 5)] as number))) };
    for (const theta of [-2, 0.37, 1.5]) {
      const four = vectorProbs(en, theta);
      const loop = vectorProbs(five, theta);
      for (let v = 0; v < four.length; v++) expect(loop[v]).toBeCloseTo(four[v] as number, 16);
    }
  });

  it("finds the tail points by brute force over the sorted vectors", () => {
    const p = vectorProbs(en, -0.4);
    const { lower, upper } = tailPoints(en, p, 0.025);
    const pairs = Array.from(en.eap, (e, v) => ({ e, p: p[v] as number }));
    const below = (x: number) => pairs.filter((q) => q.e <= x).reduce((s, q) => s + q.p, 0);
    const above = (x: number) => pairs.filter((q) => q.e >= x).reduce((s, q) => s + q.p, 0);
    const values = [...new Set(Array.from(en.eap))];
    expect(lower).toBe(Math.min(...values.filter((x) => below(x) > 0.025)));
    expect(upper).toBe(Math.max(...values.filter((x) => above(x) > 0.025)));
    expect(meanEap(en, p)).toBeCloseTo(pairs.reduce((s, q) => s + q.e * q.p, 0), 14);
  });

  it("sums a whole run of tied EAPs before comparing, from either end", () => {
    // Equal a across blocks: the EAP depends only on the category sum, so many vectors tie.
    const equal = ITEMS.map((i) => ({ ...i, a: 1 }));
    const tied = enumerateVectors(equal, QUAD);
    const distinct = [...new Set(Array.from(tied.eap))];
    expect(distinct.length).toBeLessThan(tied.eap.length);
    for (const theta of [-1.2, 0, 0.8]) {
      const p = vectorProbs(tied, theta);
      const below = (x: number) => Array.from(tied.eap).reduce((s, e, v) => (e <= x ? s + (p[v] as number) : s), 0);
      const above = (x: number) => Array.from(tied.eap).reduce((s, e, v) => (e >= x ? s + (p[v] as number) : s), 0);
      for (const tail of [0.025, 0.2]) {
        const { lower, upper } = tailPoints(tied, p, tail);
        expect(lower).toBe(Math.min(...distinct.filter((x) => below(x) > tail)));
        expect(upper).toBe(Math.max(...distinct.filter((x) => above(x) > tail)));
      }
    }
  });

  it("a hand-made tie: each end takes the whole run, and a tail no run exceeds gives NaN", () => {
    const hand = { items: [], radix: [], cats: new Uint8Array(0), eap: Float64Array.from([-1, 0, 0, 0, 1]) };
    // The lower end passes 0.25 only with all three tied 0s counted (0.2 + 0.06); skipping their probabilities would give 1.
    const p = Float64Array.from([0.2, 0.02, 0.02, 0.02, 0.74]);
    expect(tailPoints(hand, p, 0.25)).toEqual({ lower: 0, upper: 1 });
    expect(tailPoints(hand, p, 0.75)).toEqual({ lower: 1, upper: 0 });
    expect(tailPoints(hand, Float64Array.from([0.25, 0.125, 0.125, 0, 0.5]), 0.5)).toEqual({ lower: 1, upper: 0 });
    // Probabilities summing to exactly 1 never exceed a tail of 1 or more.
    const quarter = Float64Array.from([0.25, 0.25, 0, 0.25, 0.25]);
    for (const tail of [1, 1.5]) {
      const r = tailPoints(hand, quarter, tail);
      expect(r.lower).toBeNaN();
      expect(r.upper).toBeNaN();
    }
    const real = tailPoints(en, vectorProbs(en, 0), 1.5);
    expect(real.lower).toBeNaN();
    expect(real.upper).toBeNaN();
  });

  it("the shift mixture: σ = 0 is a single shift of 0; otherwise 41 equally spaced points across ±4σ with normal weights", () => {
    expect(shiftMixture(0, 41, 4)).toEqual({ shifts: [0], weights: [1] });
    const m = shiftMixture(0.2, 41, 4);
    expect(m.shifts).toHaveLength(41);
    expect(m.shifts[0]).toBeCloseTo(-0.8, 14);
    expect(m.shifts[40]).toBeCloseTo(0.8, 14);
    expect(m.shifts[20]).toBeCloseTo(0, 14);
    expect(m.weights.reduce((s, x) => s + x, 0)).toBeCloseTo(1, 14);
    expect(m.weights[20]).toBe(Math.max(...m.weights));
    expect(() => shiftMixture(-0.1, 41, 4)).toThrow(RangeError);
    expect(() => shiftMixture(Number.NaN, 41, 4)).toThrow(RangeError);
  });

  it("mixes the vector probabilities over the shifts; σ = 0 reproduces the probabilities at θ", () => {
    expect(Array.from(mixedProbs(en, 0.5, shiftMixture(0, 41, 4)))).toEqual(Array.from(vectorProbs(en, 0.5)));
    const m = shiftMixture(0.3, 41, 4);
    const mixed = mixedProbs(en, 0.5, m);
    const want = new Float64Array(en.eap.length);
    m.shifts.forEach((d, k) => vectorProbs(en, 0.5 + d).forEach((x, v) => (want[v] = (want[v] as number) + (m.weights[k] as number) * x)));
    for (let v = 0; v < want.length; v++) expect(mixed[v]).toBeCloseTo(want[v] as number, 15);
  });
});
