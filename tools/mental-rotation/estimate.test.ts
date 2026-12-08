import { describe, expect, it } from "vitest";
import { rngFor } from "../../src/core/irt/rng.ts";
import { curvature, eStep, fitEm, gradient, hessian, itemParams, itemQ, makeProblem, objective, passesH2, simulate, startParams, toResponses, zeroVarianceBlock, type Shape } from "./estimate.ts";
import { SEEDS } from "./rule.ts";

/** A four-block design like the real one, smaller: 2-alternative blocks with 6 categories, 8-alternative blocks with 4. */
const SHAPE: Shape = { m: [5, 5, 3, 3] };
const TRUE = (() => {
  const p = startParams(SHAPE);
  const set = (j: number, a: number, b: number[]) => {
    const o = [0, 6, 12, 16][j] as number;
    p[o] = Math.log(a);
    b.forEach((x, h) => (p[o + 1 + h] = x));
  };
  set(0, 1.4, [-1.8, -0.9, -0.1, 0.6, 1.5]);
  set(1, 0.9, [-1.5, -0.6, 0.2, 0.9, 1.9]);
  set(2, 1.1, [-1, 0.1, 1.2]);
  set(3, 0.7, [-1.3, 0, 1.1]);
  return p;
})();

describe("the GPCM estimator (#13)", () => {
  it("recovers the parameters of simulated four-block data, passing H2 and H4", () => {
    const data = simulate(SHAPE, TRUE, 3000, rngFor(SEEDS.SEED, "mrot:test:recovery"));
    const problem = makeProblem(SHAPE, data);
    const fit = fitEm(problem);
    expect(passesH2(fit)).toBe(true);
    const c = curvature(problem, fit.params);
    expect(c.negativeDefinite).toBe(true);
    for (let j = 0; j < 4; j++) {
      const got = itemParams(SHAPE, fit.params, j);
      const want = itemParams(SHAPE, TRUE, j);
      expect(Math.abs(Math.log(got.a / want.a))).toBeLessThan(0.15);
      got.b.forEach((b, h) => expect(Math.abs(b - (want.b[h] as number))).toBeLessThan(0.25));
    }
    // Every SE is finite and positive.
    for (const s of c.se as Float64Array) expect(s > 0 && Number.isFinite(s)).toBe(true);
  });

  describe("derivatives against numerical differences of the objective", () => {
    const small: Shape = { m: [3, 2, 1] };
    const truth = Float64Array.from([Math.log(1.3), -1, 0.2, 1.1, Math.log(0.8), -0.5, 0.7, Math.log(1.1), 0.3]);
    const problem = makeProblem(small, simulate(small, truth, 400, rngFor(SEEDS.SEED, "mrot:test:derivatives")));
    // Away from the optimum, so the gradient is far from zero.
    const at = Float64Array.from(truth, (x, i) => x + (i % 2 === 0 ? 0.3 : -0.2));
    const shifted = (x: ArrayLike<number>, moves: [number, number][]) => {
      const y = Float64Array.from(x);
      for (const [i, d] of moves) y[i] = (y[i] as number) + d;
      return y;
    };

    it("the gradient (Fisher's identity) equals the central difference of the objective", () => {
      const g = gradient(problem, at);
      const h = 1e-5;
      const scale = Math.max(...Array.from(g, Math.abs));
      expect(scale).toBeGreaterThan(1);
      g.forEach((gi, i) => {
        const num = (objective(problem, shifted(at, [[i, h]])) - objective(problem, shifted(at, [[i, -h]]))) / (2 * h);
        expect(Math.abs(gi - num), `parameter ${i}`).toBeLessThan(1e-5 * scale);
      });
    });

    it("the Hessian equals the second central difference of the objective (not of the gradient)", () => {
      const H = hessian(problem, at);
      const h = 1e-3;
      const f = (moves: [number, number][]) => objective(problem, shifted(at, moves));
      const scale = Math.max(...H.flatMap((row) => Array.from(row, Math.abs)));
      for (let i = 0; i < at.length; i++) {
        for (let k = i; k < at.length; k++) {
          const num = (f([[i, h], [k, h]]) - f([[i, h], [k, -h]]) - f([[i, -h], [k, h]]) + f([[i, -h], [k, -h]])) / (4 * h * h);
          expect(Math.abs(((H[i] as Float64Array)[k] as number) - num), `entry ${i},${k}`).toBeLessThan(1e-4 * scale);
        }
      }
    });

    it("each item's M-step Hessian equals the central difference of its gradient", () => {
      const { r } = eStep(problem, at);
      const h = 1e-6;
      [0, 4, 7].forEach((o, j) => {
        const eta = Array.from(at.slice(o, o + 1 + (small.m[j] as number)));
        const { hess, grad } = itemQ(problem, j, r, eta);
        const scale = Math.max(...hess.flatMap((row) => Array.from(row, Math.abs)));
        for (let i = 0; i < eta.length; i++) {
          const up = itemQ(problem, j, r, shifted(eta, [[i, h]])).grad;
          const down = itemQ(problem, j, r, shifted(eta, [[i, -h]])).grad;
          for (let k = 0; k < eta.length; k++) {
            expect(Math.abs(((hess[k] as Float64Array)[i] as number) - ((up[k] as number) - (down[k] as number)) / (2 * h)), `item ${j} entry ${k},${i}`).toBeLessThan(1e-5 * scale);
          }
        }
        // And its gradient is the central difference of its value.
        for (let i = 0; i < eta.length; i++) {
          const num = (itemQ(problem, j, r, shifted(eta, [[i, h]])).value - itemQ(problem, j, r, shifted(eta, [[i, -h]])).value) / (2 * h);
          expect(Math.abs((grad[i] as number) - num), `item ${j} gradient ${i}`).toBeLessThan(1e-4 * Math.max(1, Math.abs(num)));
        }
      });
    });

    it("the SE of ln a agrees with the spread of the estimates over simulated datasets", () => {
      const fits = Array.from({ length: 40 }, (_, k) => {
        const p = makeProblem(small, simulate(small, truth, 500, rngFor(SEEDS.SEED, `mrot:test:se:${k}`)));
        const fit = fitEm(p);
        expect(passesH2(fit)).toBe(true);
        return { lnA: fit.params[0] as number, se: (curvature(p, fit.params).se as Float64Array)[0] as number };
      });
      const mean = fits.reduce((s, f) => s + f.lnA, 0) / fits.length;
      const sd = Math.sqrt(fits.reduce((s, f) => s + (f.lnA - mean) ** 2, 0) / (fits.length - 1));
      const se = fits.reduce((s, f) => s + f.se, 0) / fits.length;
      // 40 replications: the SD itself has a relative SE of about 11%. A wrong scale (a factor 2 or √2) falls outside.
      expect(se / sd).toBeGreaterThan(0.7);
      expect(se / sd).toBeLessThan(1.4);
    }, 60_000);
  });

  it("pools equal response patterns without changing the objective", () => {
    const data = simulate(SHAPE, TRUE, 200, rngFor(SEEDS.SEED, "mrot:test:pool"));
    const problem = makeProblem(SHAPE, data);
    expect(problem.weights.reduce((s, w) => s + w, 0)).toBe(200);
    expect(problem.weights.length).toBeLessThan(200);
  });

  it("maps raw block scores through each block's categoryOf", () => {
    const maps = [
      [0, 0, 1],
      [0, 1, 1],
    ];
    const r = toResponses(
      [
        [0, 2],
        [2, 1],
      ],
      maps,
    );
    expect(Array.from(r.cat)).toEqual([0, 1, 1, 1]);
    expect(() => toResponses([[3, 0]], maps)).toThrow(/no category/);
  });

  it("finds a block whose category is the same for everyone, exactly", () => {
    expect(zeroVarianceBlock({ n: 3, cat: Uint8Array.from([0, 1, 1, 2, 0, 1]) }, 2)).toBe(null);
    expect(zeroVarianceBlock({ n: 3, cat: Uint8Array.from([0, 1, 1, 1, 0, 1]) }, 2)).toBe(1);
  });

  it("simulates the misfitting designs: A1 lowers the correlation between the 2- and 8-alternative blocks; A2 skews the sum", () => {
    const corr = (cat: Uint8Array, i: number, j: number, n: number) => {
      const xs = Array.from({ length: n }, (_, p) => cat[p * 4 + i] as number);
      const ys = Array.from({ length: n }, (_, p) => cat[p * 4 + j] as number);
      const mx = xs.reduce((s, x) => s + x, 0) / n;
      const my = ys.reduce((s, x) => s + x, 0) / n;
      const sxy = xs.reduce((s, x, k) => s + (x - mx) * ((ys[k] as number) - my), 0);
      return sxy / Math.sqrt(xs.reduce((s, x) => s + (x - mx) ** 2, 0) * ys.reduce((s, y) => s + (y - my) ** 2, 0));
    };
    const n = 4000;
    const none = simulate(SHAPE, TRUE, n, rngFor(SEEDS.SEED, "mrot:test:none"));
    const a1 = simulate(SHAPE, TRUE, n, rngFor(SEEDS.SEED, "mrot:test:a1"), { kind: "A1", second: [2, 3], correlation: 0.3 });
    expect(corr(a1.cat, 0, 2, n)).toBeLessThan(corr(none.cat, 0, 2, n) - 0.1);
    expect(Math.abs(corr(a1.cat, 0, 1, n) - corr(none.cat, 0, 1, n))).toBeLessThan(0.08);
    const a2 = simulate(SHAPE, TRUE, n, rngFor(SEEDS.SEED, "mrot:test:a2"), { kind: "A2", df: 4 });
    const sums = Array.from({ length: n }, (_, p) => [0, 1, 2, 3].reduce((s, j) => s + (a2.cat[p * 4 + j] as number), 0));
    const m = sums.reduce((s, x) => s + x, 0) / n;
    const skew = sums.reduce((s, x) => s + (x - m) ** 3, 0) / n / (sums.reduce((s, x) => s + (x - m) ** 2, 0) / n) ** 1.5;
    expect(skew).toBeLessThan(-0.3);
  });
});
