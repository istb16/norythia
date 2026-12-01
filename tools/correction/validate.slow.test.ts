import { beforeAll, describe, expect, it } from "vitest";
import {
  BIAS_THETA,
  CI_REPLICATIONS,
  CI_THETA,
  FLOOR_REPLICATIONS,
  boundFailures,
  coverageFloor,
  fixedRun,
  makeValidator,
  marginalRun,
  precisionFailures,
  type FixedRow,
  type MarginalRow,
} from "./validate.ts";

// Run with `npm run test:slow`; a small run of the same code is in validate.test.ts.
const val = makeValidator();

/**
 * The regression run: both forms, 4,000 sessions at each θ of `CI_THETA` and
 * of the bias points, with seeds apart from the tables', against the
 * pre-registered bounds.
 */
describe("regression run against the pre-registered bounds", () => {
  const thetas = [...new Set<number>([...CI_THETA, ...BIAS_THETA])].sort((x, y) => x - y);
  let rows: FixedRow[] = [];
  // Run once inside a hook, so a throw is reported against the hook rather
  // than at collection.
  beforeAll(() => {
    rows = fixedRun(val, thetas, CI_REPLICATIONS);
  });
  const row = (form: string, theta: number) => {
    const found = rows.find((r) => r.form === form && r.theta === theta);
    if (!found) throw new Error(`no row for ${form} θ ${theta}`);
    return found;
  };

  it("ran every form at every θ", () => {
    expect(rows).toHaveLength(2 * thetas.length);
  });

  it("meets every bound", () => {
    expect(boundFailures(val, rows)).toEqual([]);
  });

  it.each(["standard", "short"] as const)("covers at least %s's floor at every θ, at most 0.995 inside", (form) => {
    for (const theta of CI_THETA) {
      const r = row(form, theta);
      expect(r.coverage, `θ ${theta}`).toBeGreaterThanOrEqual(coverageFloor(CI_REPLICATIONS));
      if (Math.abs(theta) !== 4) expect(r.coverage, `θ ${theta}`).toBeLessThanOrEqual(0.995);
    }
  });

  it("keeps the bias within the bounds", () => {
    for (const theta of [-1, 0, 1]) {
      expect(Math.abs(row("standard", theta).bias)).toBeLessThanOrEqual(0.05);
      expect(Math.abs(row("short", theta).bias)).toBeLessThanOrEqual(0.1);
      expect(Math.abs(row("standard", theta).medianBias)).toBeLessThanOrEqual(0.05);
      expect(Math.abs(row("short", theta).medianBias)).toBeLessThanOrEqual(0.05);
    }
    for (const form of ["standard", "short"] as const) {
      for (const theta of [-2, 2]) {
        expect(Math.abs(row(form, theta).bias), `${form} θ ${theta}`).toBeLessThan(Math.abs(row(form, theta).eapBias));
      }
    }
  });

  it("opens the ends at the ends of the table", () => {
    for (const form of ["standard", "short"] as const) {
      expect(row(form, -4).openLower).toBeGreaterThanOrEqual(0.96);
      expect(row(form, 4).openUpper).toBeGreaterThanOrEqual(0.96);
      for (const theta of [-4, 4]) {
        expect(row(form, theta).flagged).toBeGreaterThanOrEqual(0.015);
        expect(row(form, theta).flagged).toBeLessThanOrEqual(0.985);
      }
    }
  });

  // The old interval's value at the short form's θ = −2 (#28) described the
  // fixed short form and is not a bound. It is a proportion, and the
  // corrected interval covers more often than the old one there.
  it("covers at least the floor on the short form at θ = −2, and more often than the old interval", () => {
    const r = row("short", -2);
    expect(r.coverage).toBeGreaterThanOrEqual(coverageFloor(CI_REPLICATIONS));
    expect(r.oldCoverage).toBeGreaterThanOrEqual(0);
    expect(r.oldCoverage).toBeLessThanOrEqual(1);
    expect(r.oldCoverage).toBeLessThan(r.coverage);
  });

  it("finds the table's mean at the nodes", () => {
    for (const r of rows.filter((x) => x.onNode)) {
      expect(Math.abs(r.eapMean - r.tableMean), `${r.form} θ ${r.theta}`).toBeLessThanOrEqual((4 * r.eapSd) / Math.sqrt(r.n));
    }
  });
});

/**
 * The regression floor of the precision criterion (#44): θ ~ N(0, 1),
 * 20,000 sessions per version, reliability above the fixed form's baseline
 * and RMSE below it, with no margin. Deterministic (fixed seed and salts).
 * The strict gate runs in `npm run sim:correction`.
 */
describe("precision regression floor", () => {
  let rows: MarginalRow[] = [];
  beforeAll(() => {
    rows = marginalRun(val, FLOOR_REPLICATIONS);
  });

  it("ran both versions", () => {
    expect(rows.map((r) => [r.form, r.n])).toEqual([
      ["standard", FLOOR_REPLICATIONS],
      ["short", FLOOR_REPLICATIONS],
    ]);
  });

  it("beats the fixed form's reliability and RMSE", () => {
    expect(precisionFailures(rows, "floor")).toEqual([]);
  });
});
