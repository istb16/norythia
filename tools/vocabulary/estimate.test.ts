import { describe, expect, it } from "vitest";
import { rngFor } from "../../src/core/irt/rng.ts";
import {
  curvature,
  FREE,
  REFERENCE,
  fitEm,
  gradient,
  makeProblem,
  objective,
  passesH2,
  paramCount,
  simulate,
  zeroVarianceItem,
  type Responses,
} from "./estimate.ts";

/** A synthetic design (no real data): 6 items, 150 + 150 persons, item 0 missing in the free group. */
function design(J = 6, n1 = 150, n2 = 150): Responses {
  const n = n1 + n2;
  const x = new Int8Array(n * J);
  const group = new Uint8Array(n);
  for (let p = 0; p < n; p++) {
    group[p] = p < n1 ? FREE : REFERENCE;
    if (p < n1) x[p * J] = -1;
  }
  return { n, J, x, group };
}

const TRUE = (() => {
  const J = 6;
  const p = new Float64Array(paramCount(J));
  [0.8, 1.2, 1.5, 1.0, 0.9, 1.3].forEach((a, j) => {
    p[2 * j] = Math.log(a);
    p[2 * j + 1] = -1 + 0.4 * j;
  });
  p[2 * J] = 0.5;
  p[2 * J + 1] = Math.log(1.2);
  return p;
})();

describe("vocabulary estimator (synthetic data)", () => {
  const data = simulate(design(), TRUE, rngFor(1, "vocab-test"));

  it("keeps missing cells missing and the groups", () => {
    for (let p = 0; p < 150; p++) expect(data.x[p * 6]).toBe(-1);
    expect(data.x.filter((v) => v < 0)).toHaveLength(150);
    expect(zeroVarianceItem(data)).toBeNull();
  });

  it("has the analytic gradient of the objective", () => {
    const problem = makeProblem(data);
    const at = Float64Array.from(TRUE, (v, i) => v + 0.05 * Math.sin(i + 1));
    const g = gradient(problem, at);
    for (const i of [0, 3, 7, 12, 13]) {
      const up = Float64Array.from(at);
      const down = Float64Array.from(at);
      up[i] = (up[i] as number) + 1e-5;
      down[i] = (down[i] as number) - 1e-5;
      expect(g[i]).toBeCloseTo((objective(problem, up) - objective(problem, down)) / 2e-5, 3);
    }
  });

  it("converges, passes H2 and H4, and recovers the group mean roughly", () => {
    const problem = makeProblem(data);
    const fit = fitEm(problem);
    expect(passesH2(fit)).toBe(true);
    expect(curvature(problem, fit.params).negativeDefinite).toBe(true);
    expect(Math.abs((fit.params[12] as number) - 0.5)).toBeLessThan(0.35);
  });

  it("finds an item without variance", () => {
    const flat: Responses = { ...data, x: Int8Array.from(data.x, (v, k) => (k % 6 === 3 ? 1 : v)) };
    expect(zeroVarianceItem(flat)).toBe(3);
  });
});

describe("zeroVarianceItem, pair rule", () => {
  it("finds an item constant among the respondents of a pair with a missing item", () => {
    // Item 1 varies in the free group only; pairs with item 0 (missing there) see it constant.
    const J = 3;
    const rows = [
      [-1, 0, 1],
      [-1, 1, 0],
      [1, 1, 1],
      [0, 1, 0],
    ];
    const data = { n: 4, J, x: Int8Array.from(rows.flat()), group: Uint8Array.from([FREE, FREE, REFERENCE, REFERENCE]) };
    expect(zeroVarianceItem(data)).toBe(1);
  });
});

describe("1 − P for large a(θ − b)", () => {
  it("stays positive where 1 − prob rounds to 0", async () => {
    const { prob, qprob } = await import("./estimate.ts");
    expect(1 - prob(6, -6, 6)).toBe(0);
    expect(qprob(6, -6, 6)).toBeGreaterThan(0);
    expect(Math.log(qprob(6, -6, 6))).toBeCloseTo(Math.log(0.75) - 72, 6);
    expect(qprob(1, 0, 0.3) + prob(1, 0, 0.3)).toBeCloseTo(1, 15);
  });
});
