import { describe, expect, it } from "vitest";
import { correctEstimate } from "../../src/core/irt/correction.ts";
import { rngFor } from "../../src/core/irt/rng.ts";
import { conditionMet } from "../../src/core/mental-rotation/acceptance.ts";
import { enumerateVectors, mixedProbs, shiftMixture, tailPoints, vectorProbs, type Mixture } from "../../src/core/mental-rotation/exact.ts";
import { eapFromBlockScores, makeBlockEap, type BlockItem } from "../../src/core/mental-rotation/totals.ts";
import { categoryProbs, makeGrid } from "../../src/core/symmetry-span/gpcm.ts";
import { normal } from "./estimate.ts";
import { biasAt, buildTable, checkH7, correctedAll, coverageAt, marginal, midpoints, roundDown, roundUp, tableNodes, type Table } from "./tables.ts";
import { SEEDS, TABLE } from "./rule.ts";

const QUAD = { min: -6, max: 6, points: 121 };
/** A fixed design: 9, 9, 6 and 6 categories (2,916 vectors). */
const steps = (m: number) => Array.from({ length: 25 }, (_, s) => Math.min(m, Math.floor((s * (m + 1)) / 25)));
const ITEMS: BlockItem[] = [
  { id: "2-mixed", categoryOf: steps(8), a: 0.9, b: [-2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5] },
  { id: "2-paired", categoryOf: steps(8), a: 0.7, b: [-1.8, -1.2, -0.7, -0.2, 0.3, 0.8, 1.2, 1.9] },
  { id: "8-mixed", categoryOf: steps(5), a: 1.1, b: [-1.5, -0.6, 0, 0.6, 1.5] },
  { id: "8-paired", categoryOf: steps(5), a: 0.8, b: [-1.2, -0.4, 0.2, 0.9, 1.6] },
];
const en = enumerateVectors(ITEMS, QUAD);
const NONE = shiftMixture(0, 41, 4);
const MARGIN = shiftMixture(0.25, 41, 4);
const nodes = tableNodes();
const plain = buildTable(en, NONE, nodes);
const wide = buildTable(en, MARGIN, nodes);

describe("the exact table of the mental rotation task (#13)", () => {
  it("has 81 nodes and 80 midpoints", () => {
    expect(nodes).toHaveLength(81);
    expect(nodes[0]).toBe(TABLE.THETA_MIN);
    expect(nodes[80]).toBe(TABLE.THETA_MAX);
    expect(midpoints(nodes)).toHaveLength(80);
  });

  it("H7: coverage 0.9499 at one node stops, 0.95 passes (compared at 4 decimals)", () => {
    const rows = nodes.map((theta) => ({ theta, coverage: 0.97 }));
    expect(checkH7(rows)).toEqual({ theta: -4, coverage: 0.97 });
    expect(() => checkH7(rows.map((r, i) => (i === 7 ? { ...r, coverage: 0.9499 } : r)))).toThrow(/^H7: exact coverage 0.9499 at θ -3.3 is below 0.95/);
    expect(checkH7(rows.map((r, i) => (i === 7 ? { ...r, coverage: 0.95 } : r))).coverage).toBe(0.95);
    expect(checkH7(rows.map((r, i) => (i === 7 ? { ...r, coverage: 0.94996 } : r))).coverage).toBe(0.94996);
  });

  it("rounds the curves: mean to nearest, lower down, upper up", () => {
    expect(roundDown(0.00029999999)).toBe(0.0002);
    expect(roundDown(0.0003)).toBe(0.0003);
    expect(roundUp(0.00030000001)).toBe(0.0004);
    expect(roundUp(-0.0003)).toBe(-0.0003);
    for (let i = 0; i < nodes.length; i++) {
      expect(plain.table.lower[i]).toBeLessThanOrEqual(plain.raw.lower[i] as number);
      expect(plain.table.upper[i]).toBeGreaterThanOrEqual(plain.raw.upper[i] as number);
    }
  });

  it("σ_Δ = 0 reproduces the table without a margin exactly", () => {
    const direct: Table = { theta: [...nodes], mean: [], lower: [], upper: [] };
    for (const t of nodes) {
      const p = vectorProbs(en, t);
      const tp = tailPoints(en, p, TABLE.TAIL);
      direct.lower.push(roundDown(tp.lower));
      direct.upper.push(roundUp(tp.upper));
    }
    expect(plain.table.lower).toEqual(direct.lower);
    expect(plain.table.upper).toEqual(direct.upper);
  });

  it("with σ_Δ > 0 the interval is never narrower and is wider at most nodes; the mean curve is identical", () => {
    expect(wide.table.mean).toEqual(plain.table.mean);
    expect(wide.raw.mean).toEqual(plain.raw.mean);
    // Tail points are EAP values of a discrete set, so a single tail can stay on the same value.
    let wider = 0;
    nodes.forEach((_, i) => {
      expect(wide.raw.lower[i] as number).toBeLessThanOrEqual(plain.raw.lower[i] as number);
      expect(wide.raw.upper[i] as number).toBeGreaterThanOrEqual(plain.raw.upper[i] as number);
      const before = (plain.raw.upper[i] as number) - (plain.raw.lower[i] as number);
      const after = (wide.raw.upper[i] as number) - (wide.raw.lower[i] as number);
      if (after > before) wider += 1;
    });
    expect(wider).toBeGreaterThan(60);
  });

  it("A3 and A4 are bit-identical with and without the margin", () => {
    const a = correctedAll(en, plain.table);
    const b = correctedAll(en, wide.table);
    expect(b.map((c) => c.theta)).toEqual(a.map((c) => c.theta));
    expect(marginal(en, b, QUAD).reliability).toBe(marginal(en, a, QUAD).reliability);
    for (const t of TABLE.BIAS_THETA) expect(biasAt(en, b, t)).toBe(biasAt(en, a, t));
  });

  it("applying the mixture twice gives a different table from applying it once", () => {
    // Twice: the data arise at θ + Δ₁ + Δ₂.
    const twice: Mixture = {
      shifts: MARGIN.shifts.flatMap((d1) => MARGIN.shifts.map((d2) => d1 + d2)),
      weights: MARGIN.weights.flatMap((w1) => MARGIN.weights.map((w2) => w1 * w2)),
    };
    const doubled = buildTable(en, twice, nodes);
    expect(doubled.table.lower).not.toEqual(wide.table.lower);
    expect(doubled.table.upper).not.toEqual(wide.table.upper);
    // About 2 s alone; a busy runner can pass the default 5 s.
  }, 30_000);

  it("the margin alone changes the H7 result of a table without it", () => {
    const corrected = correctedAll(en, plain.table);
    const all = [...nodes, ...midpoints(nodes)];
    expect(() => checkH7(all.map((theta) => ({ theta, coverage: coverageAt(en, corrected, theta, NONE) })))).not.toThrow();
    const big = shiftMixture(0.6, 41, 4);
    expect(() => checkH7(all.map((theta) => ({ theta, coverage: coverageAt(en, corrected, theta, big) })))).toThrow(/^H7/);
    // The table built with that margin passes under it.
    const fitted = correctedAll(en, buildTable(en, big, nodes).table);
    expect(() => checkH7(all.map((theta) => ({ theta, coverage: coverageAt(en, fitted, theta, big) })))).not.toThrow();
  });

  it("A3: marginal reliability equals a direct sum over the grid and the vectors; 0.70 is met and 0.6999 is not", () => {
    const corrected = correctedAll(en, plain.table);
    const grid = makeGrid(QUAD.min, QUAD.max, QUAD.points);
    const w = grid.map((t) => Math.exp(-0.5 * t * t));
    const total = w.reduce((s, x) => s + x, 0);
    let mse = 0;
    let m2 = 0;
    grid.forEach((t, q) => {
      const p = vectorProbs(en, t);
      m2 += ((w[q] as number) / total) * t * t;
      corrected.forEach((c, v) => (mse += ((w[q] as number) / total) * (p[v] as number) * (c.theta.value - t) ** 2));
    });
    expect(marginal(en, corrected, QUAD).reliability).toBeCloseTo(1 - mse / m2, 10);
    expect(conditionMet({ id: "A3", value: 0.7 })).toBe(true);
    expect(conditionMet({ id: "A3", value: 0.6999 })).toBe(false);
  });

  it("A4: an identity table (θ* = EAP) has a bias above 0.10; the built table has a small one", () => {
    const identity: Table = { theta: [...nodes], mean: [...nodes], lower: [...nodes], upper: [...nodes] };
    const id = correctedAll(en, identity);
    expect(Math.max(...TABLE.BIAS_THETA.map((t) => Math.abs(biasAt(en, id, t))))).toBeGreaterThan(0.1);
    const built = correctedAll(en, plain.table);
    expect(Math.max(...TABLE.BIAS_THETA.map((t) => Math.abs(biasAt(en, built, t))))).toBeLessThan(0.05);
  });

  it("Monte Carlo confirms the exact coverage under the margin at three θ values", () => {
    const corrected = correctedAll(en, wide.table);
    const engine = makeBlockEap(ITEMS, QUAD);
    const rng = rngFor(SEEDS.SEED, "mrot:test:montecarlo");
    const draws = 4000;
    for (const theta of [-1.5, 0, 1.2]) {
      let hits = 0;
      for (let r = 0; r < draws; r++) {
        const at = theta + 0.25 * normal(rng);
        const scores = ITEMS.map((item) => {
          const p = categoryProbs(item.a, item.b, at);
          let u = rng();
          let x = 0;
          while (x < p.length - 1 && u >= (p[x] as number)) u -= p[x++] as number;
          return item.categoryOf.indexOf(x);
        });
        const eap = eapFromBlockScores(engine, ITEMS, { "2-mixed": scores[0], "2-paired": scores[1], "8-mixed": scores[2], "8-paired": scores[3] });
        const c = correctEstimate(eap, wide.table, wide.table.theta);
        if ((c.lo.bound === "atOrBelow" || c.lo.value <= theta) && (c.hi.bound === "atOrAbove" || theta <= c.hi.value)) hits += 1;
      }
      const exact = coverageAt(en, corrected, theta, MARGIN);
      // The mixture's 41 points approximate the continuous normal shift; 4 SEs of the Monte Carlo share.
      expect(Math.abs(hits / draws - exact)).toBeLessThan(4 * Math.sqrt((exact * (1 - exact)) / draws) + 0.005);
    }
    expect(mixedProbs(en, 0, MARGIN).reduce((s, x) => s + x, 0)).toBeCloseTo(1, 12);
  });
});
