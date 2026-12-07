import { describe, expect, it } from "vitest";
import { rngFor } from "../../src/core/irt/rng.ts";
import { curvature, fitEm, gradient, makeProblem, objective, offsets, passesH2, simulate, startParams, toResponses } from "./estimate.ts";
import type { Person } from "./dataset.ts";

const shape = { m: [2, 3, 4, 5] };
const truth = Float64Array.from([
  Math.log(1.2), -2, -1,
  Math.log(0.9), -1.5, -0.5, 0.5,
  Math.log(0.8), -1, -0.2, 0.4, 1.2,
  Math.log(0.7), -0.5, 0, 0.5, 1, 1.8,
]);
const layout = { itemOf: [0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3], occurrenceOf: [0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1, 2] };

describe("GPCM estimator", () => {
  it("starts from a = 1 and thresholds evenly spaced on [−1, 1]", () => {
    expect(Array.from(startParams({ m: [1, 3] }))).toEqual([0, 0, 0, -1, 0, 1]);
    expect(offsets(shape)).toEqual({ at: [0, 3, 7, 12], size: 18 });
  });

  it("recovers the parameters of simulated data with four set sizes and three occurrences", () => {
    const data = simulate(shape, truth, layout, 4000, rngFor(5, "recovery"));
    const problem = makeProblem(shape, data);
    const fit = fitEm(problem);
    expect(passesH2(fit)).toBe(true);
    const c = curvature(problem, fit.params);
    expect(c.negativeDefinite).toBe(true);
    truth.forEach((t, i) => {
      const se = (c.se as Float64Array)[i] as number;
      expect(Math.abs((fit.params[i] as number) - t), `parameter ${i}`).toBeLessThan(4 * se);
    });
  }, 60_000);

  it("has an analytic gradient equal to the numerical one, and zero at the optimum", () => {
    const data = simulate(shape, truth, layout, 300, rngFor(5, "gradient"));
    const problem = makeProblem(shape, data);
    const at = Float64Array.from(truth, (x, i) => x + 0.1 * Math.sin(i + 1));
    const g = gradient(problem, at);
    const h = 1e-5;
    for (let i = 0; i < at.length; i++) {
      const up = Float64Array.from(at);
      const down = Float64Array.from(at);
      up[i] = (up[i] as number) + h;
      down[i] = (down[i] as number) - h;
      expect(g[i] as number).toBeCloseTo((objective(problem, up) - objective(problem, down)) / (2 * h), 4);
    }
    const fit = fitEm(problem);
    expect(fit.gradMax).toBeLessThan(1e-4);
    // EM never lowers the penalised log-likelihood: the optimum beats the start.
    expect(fit.value).toBeGreaterThan(objective(problem, startParams(shape)));
  });

  it("without a prior, reaches a higher marginal likelihood (no penalty) than the MAP", () => {
    const data = simulate(shape, truth, layout, 500, rngFor(5, "ml"));
    const map = fitEm(makeProblem(shape, data));
    const mlProblem = makeProblem(shape, data, null);
    const ml = fitEm(mlProblem);
    expect(ml.converged).toBe(true);
    expect(objective(mlProblem, ml.params)).toBeGreaterThanOrEqual(objective(mlProblem, map.params) - 1e-9);
  }, 60_000);

  it("reports a failed fit when EM is cut short (H2)", () => {
    const data = simulate(shape, truth, layout, 300, rngFor(5, "short"));
    const fit = fitEm(makeProblem(shape, data), { maxIter: 2 });
    expect(fit.converged).toBe(false);
    expect(passesH2(fit)).toBe(false);
  });

  it("simulates the misfitting designs: shifted third occurrence and two abilities", () => {
    const a2 = simulate(shape, truth, layout, 2000, rngFor(5, "a2"), { kind: "A2", occurrence: 3, shift: 1 });
    const none = simulate(shape, truth, layout, 2000, rngFor(5, "a2"));
    const meanAt = (d: typeof a2, t: number) => {
      let s = 0;
      for (let p = 0; p < d.n; p++) s += d.cat[p * 12 + t] as number;
      return s / d.n;
    };
    // The third occurrence of set size 5 (trial 12) is harder under A2.
    expect(meanAt(a2, 11)).toBeLessThan(meanAt(none, 11) - 0.3);
    const a1 = simulate(shape, truth, layout, 20, rngFor(5, "a1"), { kind: "A1", second: [2, 3], correlation: 0.3 });
    expect(a1.cat.length).toBe(240);
  });

  it("builds responses through the category maps and rejects a different order", () => {
    const person = (id: string, sizes: number[], score: number): Person => ({
      session: "online",
      subjectid: id,
      trials: sizes.map((setSize, i) => ({ session: "online", subjectid: id, trial: i + 1, setSize, scoreCumulative: Math.min(score, setSize), scoreEvents: Math.min(score, setSize), judgmentsCorrect: setSize, judgmentsLate: 0, deadlineMs: 2000 })),
    });
    const order = [2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5];
    const maps = [[0, 0, 1], [0, 1, 2, 3], [0, 1, 2, 3, 4], [0, 1, 2, 3, 4, 5]];
    const r = toResponses([person("1", order, 1), person("2", order, 5)], maps);
    expect(Array.from(r.cat.slice(0, 4))).toEqual([0, 0, 0, 1]);
    expect(Array.from(r.cat.slice(12, 16))).toEqual([1, 1, 1, 3]);
    expect(r.occurrenceOf).toEqual(layout.occurrenceOf);
    expect(() => toResponses([person("1", order, 1), person("2", [...order].reverse(), 1)], maps)).toThrow(/order differs/);
  });
});
