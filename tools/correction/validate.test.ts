import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { loadAllData, type FetchLike } from "../../src/core/data/load.ts";
import { OPTION_COUNT } from "../../src/core/data/schemas.ts";
import { rngFor } from "../../src/core/irt/rng.ts";
import {
  answer,
  computeResult,
  currentItem,
  formLength,
  optionOrder,
  startSession,
  timeout,
  type Session,
  type SessionMode,
} from "../../src/core/session/engine.ts";
import { FILE_NAMES } from "../items/generate.ts";
import { CORRECTION_REPLICATIONS, CORRECTION_SEED, DATA_DIR, fastEap, readInputs } from "./generate.ts";
import {
  BOUND_TABLE_REPLICATIONS,
  CI_REPLICATIONS,
  PRECISION_BASELINE,
  COVERAGE_CAP,
  FLAGGED_RANGE,
  MEAN_BIAS_LIMIT,
  MEDIAN_BIAS_LIMIT,
  OPEN_END_FLOOR,
  TIMEOUT_PROBABILITY,
  VALIDATION_SEED,
  VALIDATION_THETA,
  boundFailures,
  coverageFloor,
  covers,
  drawSession,
  fastEapMoments,
  fixedRun,
  makeValidator,
  marginalRun,
  precisionFailures,
  validationSalt,
  type FixedRow,
  type MarginalRow,
  type Scenario,
} from "./validate.ts";

const val = makeValidator();

/** Upper limit of the regression run's time, well above what it takes on CI. */
const RUN_TIMEOUT_MS = 600_000;

describe("seeds", () => {
  it("keeps the validation streams apart from the table streams", () => {
    expect(VALIDATION_SEED).not.toBe(CORRECTION_SEED);
    const scenarios: Scenario[] = ["fixed", "marginal", "timeout", "continuation"];
    for (const scenario of scenarios) {
      for (const form of ["standard", "short", "continued"] as const) {
        for (const theta of [...VALIDATION_THETA, "normal"] as const) {
          expect(validationSalt(scenario, form, theta, 0).startsWith("table:")).toBe(false);
        }
      }
    }
    for (const form of ["standard", "short"] as const) {
      const table = rngFor(CORRECTION_SEED, "table:0");
      const check = rngFor(VALIDATION_SEED, validationSalt("fixed", form, 0, 0));
      const first = [table(), table(), table()];
      expect([check(), check(), check()]).not.toEqual(first);
    }
  });
});

describe("fastEapMoments", () => {
  it("gives the same EAP as the generator", () => {
    const rng = rngFor(1, "moments");
    for (let trial = 0; trial < 50; trial++) {
      const indices = val.eap.items.map((_, j) => j).filter(() => rng() < 0.5);
      const correct = indices.map(() => rng() < 0.5);
      const { theta, se } = fastEapMoments(val.eap, indices, correct);
      expect(theta).toBe(fastEap(val.eap, indices, correct));
      expect(se).toBeGreaterThan(0);
    }
  });
});

describe("covers", () => {
  const point = (value: number, bound: "atOrAbove" | "atOrBelow" | null = null) => ({ value, bound });
  it("treats an open end as covering everything beyond it", () => {
    expect(covers({ theta: point(0), lo: point(-4, "atOrBelow"), hi: point(1) }, -9)).toBe(true);
    expect(covers({ theta: point(0), lo: point(-1), hi: point(4, "atOrAbove") }, 9)).toBe(true);
    expect(covers({ theta: point(0), lo: point(-1), hi: point(1) }, 1.0001)).toBe(false);
    // Everything at or below the first node.
    const below = point(-4, "atOrBelow");
    expect(covers({ theta: below, lo: below, hi: below }, -4)).toBe(true);
    expect(covers({ theta: below, lo: below, hi: below }, -3.9)).toBe(false);
    // Everything at or above the last node.
    const above = point(4, "atOrAbove");
    expect(covers({ theta: above, lo: above, hi: above }, 4)).toBe(true);
    expect(covers({ theta: above, lo: above, hi: above }, 3.9)).toBe(false);
  });
});

describe("coverageFloor", () => {
  it("is the pre-registered bound", () => {
    expect(coverageFloor(20_000)).toBeCloseTo(0.9443, 4);
    expect(coverageFloor(4_000)).toBeCloseTo(0.9391, 4);
    // The plan rounds them to 0.944 and 0.939; the exact values are not below.
    expect(coverageFloor(20_000)).toBeGreaterThanOrEqual(0.944);
    expect(coverageFloor(4_000)).toBeGreaterThanOrEqual(0.939);
  });

  it("keeps R = 40,000 of the pre-registration when the tables use more replications", () => {
    expect(BOUND_TABLE_REPLICATIONS).toBe(40_000);
    expect(CORRECTION_REPLICATIONS).toBeGreaterThanOrEqual(BOUND_TABLE_REPLICATIONS);
    expect(coverageFloor(20_000)).toBe(coverageFloor(20_000, 40_000));
  });
});

/**
 * A small run of the same code as the regression run and the precision floor
 * in validate.slow.test.ts (`npm run test:slow`): the rows have the expected
 * shape and their shares are proportions. The bounds are checked there, at
 * the replication counts they were set for.
 */
describe("a small fixed-θ and marginal run", () => {
  const SMALL = 200;
  let fixed: FixedRow[] = [];
  let marginal: MarginalRow[] = [];
  beforeAll(() => {
    fixed = fixedRun(val, [-2, 0], SMALL);
    marginal = marginalRun(val, SMALL);
  }, RUN_TIMEOUT_MS);

  it("gives one row per form and θ, with shares between 0 and 1", () => {
    expect(fixed.map((r) => [r.form, r.theta, r.n]).sort()).toEqual(
      [
        ["short", -2, SMALL],
        ["short", 0, SMALL],
        ["standard", -2, SMALL],
        ["standard", 0, SMALL],
      ].sort(),
    );
    for (const r of fixed) {
      for (const share of [r.coverage, r.oldCoverage, r.finite, r.flagged, r.openLower, r.openUpper]) {
        expect(share).toBeGreaterThanOrEqual(0);
        expect(share).toBeLessThanOrEqual(1);
      }
    }
    expect(marginal.map((r) => [r.form, r.n])).toEqual([
      ["standard", SMALL],
      ["short", SMALL],
    ]);
  });
});

describe("precisionFailures", () => {
  const row = (form: SessionMode, reliability: number, se: number, rmse: number) =>
    ({ form, rmse, corrected: { errorVariance: reliability }, correctedErrorVarianceSe: se }) as MarginalRow;

  it("keeps the baseline recorded for #38", () => {
    expect(PRECISION_BASELINE).toEqual({ standard: { reliability: 0.859, rmse: 0.376 }, short: { reliability: 0.583, rmse: 0.645 } });
  });

  it("strict: needs reliability − 3·SE ≥ baseline + 0.01 and a lower RMSE", () => {
    expect(precisionFailures([row("standard", 0.869 + 0.003, 0.001, 0.37)], "strict")).toEqual([]);
    expect(precisionFailures([row("standard", 0.869 + 0.0029, 0.001, 0.37)], "strict")).toHaveLength(1);
    expect(precisionFailures([row("short", 0.7, 0.001, 0.645)], "strict")).toEqual([expect.stringMatching(/RMSE/)]);
  });

  it("floor: needs reliability above the baseline and a lower RMSE, with no margin", () => {
    expect(precisionFailures([row("standard", 0.8591, 0.5, 0.3759)], "floor")).toEqual([]);
    expect(precisionFailures([row("standard", 0.859, 0, 0.3)], "floor")).toHaveLength(1);
    expect(precisionFailures([row("short", 0.6, 0, 0.645)], "floor")).toHaveLength(1);
  });

  it("takes another baseline as a third argument; the default is PRECISION_BASELINE", () => {
    const other = { standard: { reliability: 0.8, rmse: 0.4 }, short: { reliability: 0.5, rmse: 0.7 } };
    const rows = [row("standard", 0.815, 0.001, 0.39), row("short", 0.52, 0.002, 0.69)];
    // Strict against the other baseline: 0.815 − 0.003 ≥ 0.81 and 0.52 − 0.006 ≥ 0.51, RMSE below.
    expect(precisionFailures(rows, "strict", other)).toEqual([]);
    expect(precisionFailures([row("standard", 0.815, 0.002, 0.39)], "strict", other)).toEqual([expect.stringMatching(/standard: reliability/)]);
    expect(precisionFailures([row("short", 0.6, 0, 0.7)], "strict", other)).toEqual([expect.stringMatching(/short: RMSE .* baseline 0.7/)]);
    // Floor against the other baseline: above it, with no margin.
    expect(precisionFailures([row("standard", 0.8001, 1, 0.3999)], "floor", other)).toEqual([]);
    expect(precisionFailures([row("standard", 0.8, 0, 0.3)], "floor", other)).toHaveLength(1);
    // The same rows fail against the committed baseline, and the default argument is that baseline.
    expect(precisionFailures(rows, "strict")).toEqual(precisionFailures(rows, "strict", PRECISION_BASELINE));
    expect(precisionFailures(rows, "strict").length).toBeGreaterThan(0);
    expect(precisionFailures(rows, "floor")).toEqual(precisionFailures(rows, "floor", PRECISION_BASELINE));
  });
});

describe("boundFailures", () => {
  const first = val.correction.theta[0] ?? NaN;
  const last = val.correction.theta[val.correction.theta.length - 1] ?? NaN;

  /** A row that meets every bound that applies at its θ. */
  const good = (form: SessionMode, theta: number, change: Partial<FixedRow> = {}): FixedRow => ({
    form,
    theta,
    n: CI_REPLICATIONS,
    eapMean: 0,
    eapSd: 1,
    tableMean: 0,
    onNode: false,
    eapBias: 0.3,
    bias: 0,
    medianBias: 0,
    rmse: 0.3,
    eapRmse: 0.4,
    coverage: 0.95,
    oldCoverage: 0.9,
    finite: 1,
    meanWidth: 1,
    flagged: 0.5,
    openLower: 1,
    openUpper: 1,
    emptyBelow: 0,
    emptyAbove: 0,
    ...change,
  });
  const failuresOf = (r: FixedRow) => boundFailures(val, [r]);

  it("passes rows inside every bound, at every kind of θ", () => {
    const rows = (["standard", "short"] as const).flatMap((form) =>
      [first, -2, -1, 0, 0.05, 1, 2, last].map((theta) => good(form, theta, { onNode: true })),
    );
    expect(boundFailures(val, rows)).toEqual([]);
  });

  it("checks the table ends are the ones the bounds name", () => {
    expect([first, last]).toEqual([-4, 4]);
  });

  it.each([first, 0, last])("reports coverage below the floor at θ %s", (theta) => {
    const floor = coverageFloor(CI_REPLICATIONS);
    expect(failuresOf(good("standard", theta, { coverage: floor + 1e-6 }))).toEqual([]);
    const lines = failuresOf(good("standard", theta, { coverage: floor - 1e-3 }));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/coverage .* < /);
  });

  it("reports coverage above the cap inside the table only", () => {
    expect(failuresOf(good("short", 0, { coverage: COVERAGE_CAP }))).toEqual([]);
    const lines = failuresOf(good("short", 0, { coverage: 0.999 }));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain(`> ${COVERAGE_CAP}`);
    // Not at the table ends, nor at interior θ outside CI_THETA.
    expect(failuresOf(good("short", first, { coverage: 0.999 }))).toEqual([]);
    expect(failuresOf(good("short", last, { coverage: 0.999 }))).toEqual([]);
    expect(failuresOf(good("short", 1, { coverage: 0.999 }))).toEqual([]);
  });

  it("reports a mean EAP far from the table's on a node, and only on a node", () => {
    const limit = 4 / Math.sqrt(CI_REPLICATIONS);
    expect(failuresOf(good("standard", 0, { onNode: true, eapMean: 0.99 * limit }))).toEqual([]);
    expect(failuresOf(good("standard", 0, { onNode: true, eapMean: -0.99 * limit }))).toEqual([]);
    for (const eapMean of [1.01 * limit, -1.01 * limit]) {
      const lines = failuresOf(good("standard", 0, { onNode: true, eapMean }));
      expect(lines).toHaveLength(1);
      expect(lines[0]).toContain("from the table's");
    }
    expect(failuresOf(good("standard", 0.05, { onNode: false, eapMean: 1 }))).toEqual([]);
  });

  it.each([-1, 0, 1])("reports mean bias beyond each form's limit at θ %s", (theta) => {
    for (const form of ["standard", "short"] as const) {
      const limit = MEAN_BIAS_LIMIT[form];
      for (const sign of [1, -1]) {
        expect(failuresOf(good(form, theta, { bias: sign * 0.99 * limit }))).toEqual([]);
        const lines = failuresOf(good(form, theta, { bias: sign * 1.01 * limit }));
        expect(lines).toHaveLength(1);
        expect(lines[0]).toContain("mean bias");
      }
    }
    // The bias bounds apply only at −1, 0 and 1.
    expect(failuresOf(good("standard", 0.05, { bias: 0.2, medianBias: 0.2, eapBias: 0.3 }))).toEqual([]);
  });

  it.each([-1, 0, 1])("reports median bias beyond the limit at θ %s", (theta) => {
    for (const form of ["standard", "short"] as const) {
      for (const sign of [1, -1]) {
        expect(failuresOf(good(form, theta, { medianBias: sign * 0.99 * MEDIAN_BIAS_LIMIT }))).toEqual([]);
        const lines = failuresOf(good(form, theta, { medianBias: sign * 1.01 * MEDIAN_BIAS_LIMIT }));
        expect(lines).toHaveLength(1);
        expect(lines[0]).toContain("median bias");
      }
    }
  });

  it.each([-2, 2])("reports a θ* bias not below the EAP's at θ %s", (theta) => {
    expect(failuresOf(good("short", theta, { bias: -0.29, eapBias: 0.3 }))).toEqual([]);
    for (const bias of [0.3, -0.3, 0.4]) {
      const lines = failuresOf(good("short", theta, { bias, eapBias: 0.3 }));
      expect(lines, `bias ${bias}`).toHaveLength(1);
      expect(lines[0]).toContain("is not below |bias of the EAP|");
    }
    // Only at ±2.
    expect(failuresOf(good("short", 0.05, { bias: 0.4, eapBias: 0.3 }))).toEqual([]);
  });

  it("reports too few open lower ends at the first node", () => {
    expect(failuresOf(good("standard", first, { openLower: OPEN_END_FLOOR, openUpper: 0 }))).toEqual([]);
    const lines = failuresOf(good("standard", first, { openLower: OPEN_END_FLOOR - 0.01 }));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain("open lower end");
    expect(failuresOf(good("standard", 0, { openLower: 0 }))).toEqual([]);
  });

  it("reports too few open upper ends at the last node", () => {
    expect(failuresOf(good("standard", last, { openUpper: OPEN_END_FLOOR, openLower: 0 }))).toEqual([]);
    const lines = failuresOf(good("standard", last, { openUpper: OPEN_END_FLOOR - 0.01 }));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain("open upper end");
    expect(failuresOf(good("standard", 0, { openUpper: 0 }))).toEqual([]);
  });

  it.each([first, last])("reports a flagged share outside the range at θ %s", (theta) => {
    const [low, high] = FLAGGED_RANGE;
    for (const flagged of [low, high]) expect(failuresOf(good("short", theta, { flagged }))).toEqual([]);
    for (const flagged of [low - 0.001, high + 0.001]) {
      const lines = failuresOf(good("short", theta, { flagged }));
      expect(lines, `flagged ${flagged}`).toHaveLength(1);
      expect(lines[0]).toContain("flagged share");
    }
    expect(failuresOf(good("short", 0, { flagged: 0 }))).toEqual([]);
  });

  it("reports NaN values as failures", () => {
    expect(failuresOf(good("standard", 0, { coverage: NaN })).length).toBeGreaterThan(0);
    expect(failuresOf(good("standard", 0, { bias: NaN })).length).toBeGreaterThan(0);
  });
});

describe("timeouts", () => {
  it("are scored by the engine as the validation scores them", async () => {
    const names = ["manifest.json", ...Object.values(FILE_NAMES)];
    const served = Object.fromEntries(names.map((name) => [`/data/${name}`, readFileSync(new URL(name, DATA_DIR), "utf8")]));
    const fetchImpl: FetchLike = async (input) =>
      input in served
        ? new Response(served[input], { status: 200, headers: { "content-type": "application/json" } })
        : new Response("<!doctype html>", { status: 200, headers: { "content-type": "text/html" } });
    const data = await loadAllData(fetchImpl);
    let session: Session = startSession(data, 2468, 0, "short");
    for (let n = 0; currentItem(session, data); n++) {
      const item = currentItem(session, data);
      if (!item) break;
      if (n % 3 === 0) {
        session = timeout(session, data);
      } else {
        const position = optionOrder(session.seed, item.id).indexOf(item.answerIndex);
        session = answer(session, data, n % 3 === 1 ? position : (position + 1) % OPTION_COUNT, 1000);
      }
    }
    expect(session.responses.some((r) => r.timedOut)).toBe(true);
    const pairs = session.responses
      .map((r) => ({ index: val.index.get(r.itemId) ?? -1, correct: r.correct && !r.timedOut }))
      .sort((x, y) => x.index - y.index);
    const expected = fastEap(
      val.eap,
      pairs.map((p) => p.index),
      pairs.map((p) => p.correct),
    );
    expect(computeResult(session, data).eap.theta).toBe(expected);
  });

  it("are drawn at the scenario's rate and scored incorrect", () => {
    // At a θ far above every item nearly every answer is correct, so the
    // incorrect share is the timeout rate.
    const length = formLength(readInputs(), "standard");
    let wrong = 0;
    let total = 0;
    for (let r = 0; r < 500; r++) {
      const rng = rngFor(VALIDATION_SEED, validationSalt("timeout", "standard", 40, r));
      const { correct } = drawSession(val, rng, 40, length, TIMEOUT_PROBABILITY);
      wrong += correct.filter((c) => !c).length;
      total += correct.length;
    }
    expect(wrong / total).toBeGreaterThan(TIMEOUT_PROBABILITY - 0.01);
    expect(wrong / total).toBeLessThan(TIMEOUT_PROBABILITY + 0.01);
  }, 30_000);
});
