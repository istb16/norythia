import { describe, expect, it } from "vitest";
import { chooseStep, evaluateStep, type FixedRow, type StepRows, type StepVerdict } from "./criteria.ts";
import { CRITERIA, VALIDATION } from "./rule.ts";

const ENDS = { first: -4, last: 4 };
const N = 20000;

/** A step that passes every condition with room to spare. */
function passing(k = 3): StepRows {
  const fixed: FixedRow[] = VALIDATION.FIXED_THETA.map((theta) => ({
    theta,
    n: N,
    coverage: 0.96,
    bias: 0,
    medianBias: 0,
    rmse: 0.4,
    eapBias: Math.abs(theta) === 2 ? -0.3 * Math.sign(theta) : 0,
    eapMean: theta,
    eapSd: 0.5,
    tableMean: Number.isInteger(theta * 10) ? theta : null,
    openLower: theta === -4 ? 0.99 : 0,
    openUpper: theta === 4 ? 0.99 : 0,
    flagged: Math.abs(theta) === 4 ? 0.5 : 0,
    finite: 1,
    meanWidth: 1.5,
  }));
  return {
    k,
    fixed,
    marginal: {
      n: 100000,
      reliability: 0.85,
      reliabilitySe: 0.001,
      squaredCorrelation: 0.85,
      rmse: 0.38,
      eapReliability: 0.84,
      eapSquaredCorrelation: 0.85,
      eapRmse: 0.4,
      coverage: 0.96,
    },
  };
}

function withRow(step: StepRows, theta: number, patch: Partial<FixedRow>): StepRows {
  return { ...step, fixed: step.fixed.map((r) => (r.theta === theta ? { ...r, ...patch } : r)) };
}

function failing(step: StepRows): string[] {
  return evaluateStep(step, ENDS)
    .conditions.filter((c) => !c.pass)
    .map((c) => c.id);
}

const below = (x: number) => x - 1e-6;
const above = (x: number) => x + 1e-6;

describe("acceptance conditions P1–P5", () => {
  it("a comfortable step passes and is not narrow", () => {
    const v = evaluateStep(passing(), ENDS);
    expect(v.pass).toBe(true);
    expect(v.narrowPass).toBe(false);
  });

  it("each clause fails alone just past its threshold and passes at it", () => {
    const base = passing();
    const sdLimit = (CRITERIA.P4_SD_FACTOR * 0.5) / Math.sqrt(N);
    const cases: [string, StepRows, StepRows][] = [
      [
        "P1",
        { ...base, marginal: { ...base.marginal, reliability: below(CRITERIA.P1_RELIABILITY) } },
        { ...base, marginal: { ...base.marginal, reliability: CRITERIA.P1_RELIABILITY, reliabilitySe: 0 } },
      ],
      ["P2", withRow(base, 0.05, { coverage: below(CRITERIA.P2_COVERAGE) }), withRow(base, 0.05, { coverage: CRITERIA.P2_COVERAGE })],
      ["P3", withRow(base, 1, { bias: above(CRITERIA.P3_MEAN_BIAS) }), withRow(base, 1, { bias: CRITERIA.P3_MEAN_BIAS })],
      ["P3", withRow(base, -1, { bias: -above(CRITERIA.P3_MEAN_BIAS) }), withRow(base, -1, { bias: -CRITERIA.P3_MEAN_BIAS })],
      ["P3", withRow(base, 0, { medianBias: above(CRITERIA.P3_MEDIAN_BIAS) }), withRow(base, 0, { medianBias: CRITERIA.P3_MEDIAN_BIAS })],
      // θ = ±2: |bias of θ*| must be strictly below |bias of the EAP|.
      ["P3", withRow(base, 2, { bias: 0.3 }), withRow(base, 2, { bias: below(0.3) })],
      ["P3", withRow(base, -2, { bias: -0.3 }), withRow(base, -2, { bias: -below(0.3) })],
      ["P4", withRow(base, 0.5, { eapMean: 0.5 + above(sdLimit) }), withRow(base, 0.5, { eapMean: 0.5 + sdLimit * 0.999999 })],
      ["P5", withRow(base, -4, { openLower: below(CRITERIA.P5_OPEN_SHARE) }), withRow(base, -4, { openLower: CRITERIA.P5_OPEN_SHARE })],
      ["P5", withRow(base, 4, { openUpper: below(CRITERIA.P5_OPEN_SHARE) }), withRow(base, 4, { openUpper: CRITERIA.P5_OPEN_SHARE })],
      ["P5", withRow(base, 4, { flagged: below(CRITERIA.P5_BOUND_SHARE_MIN) }), withRow(base, 4, { flagged: CRITERIA.P5_BOUND_SHARE_MIN })],
      ["P5", withRow(base, -4, { flagged: above(CRITERIA.P5_BOUND_SHARE_MAX) }), withRow(base, -4, { flagged: CRITERIA.P5_BOUND_SHARE_MAX })],
    ];
    for (const [id, fail, pass] of cases) {
      expect(failing(fail), `${id} past`).toEqual([id]);
      expect(failing(pass), `${id} at`).toEqual([]);
    }
  });

  it("fails the condition that needs a row when that θ has none", () => {
    const without = (theta: number): StepRows => ({ ...passing(), fixed: passing().fixed.filter((r) => r.theta !== theta) });
    const failuresOf = (step: StepRows, id: string) => evaluateStep(step, ENDS).conditions.find((c) => c.id === id)?.failures;
    // P5 at the ends; P3's central and edge clauses at the θ they name.
    for (const [theta, id] of [
      [4, "P5"],
      [-4, "P5"],
      [0, "P3"],
      [-1, "P3"],
      [2, "P3"],
      [-2, "P3"],
    ] as const) {
      expect(failing(without(theta)), `θ ${theta}`).toEqual([id]);
      expect(failuresOf(without(theta), id), `θ ${theta}`).toEqual([`no row at θ ${theta}`]);
    }
  });

  it("fails on NaN values instead of letting them through", () => {
    const base = passing();
    const cases: [string, StepRows][] = [
      ["P1", { ...base, marginal: { ...base.marginal, reliability: NaN } }],
      ["P2", withRow(base, 0.05, { coverage: NaN })],
      ["P3", withRow(base, 1, { bias: NaN })],
      ["P3", withRow(base, 0, { medianBias: NaN })],
      ["P3", withRow(base, 2, { bias: NaN })],
      ["P4", withRow(base, 0.5, { eapMean: NaN })],
      ["P5", withRow(base, -4, { openLower: NaN })],
      ["P5", withRow(base, 4, { flagged: NaN })],
    ];
    for (const [id, step] of cases) expect(failing(step), id).toEqual([id]);
    // A NaN reliability is never a narrow pass.
    expect(evaluateStep(cases[0]?.[1] ?? base, ENDS).narrowPass).toBe(false);
  });

  it("P4 looks only at rows on table nodes", () => {
    expect(failing(withRow(passing(), 0.05, { eapMean: 3 }))).toEqual([]);
  });

  it("flags a narrow pass without failing P1", () => {
    const base = passing();
    const narrow = evaluateStep({ ...base, marginal: { ...base.marginal, reliability: 0.81, reliabilitySe: 0.001 } }, ENDS);
    expect(narrow.pass).toBe(true);
    expect(narrow.narrowPass).toBe(true);
    const wide = evaluateStep({ ...base, marginal: { ...base.marginal, reliability: 0.8125, reliabilitySe: 0.001 } }, ENDS);
    expect(wide.narrowPass).toBe(false);
  });
});

describe("choice of the length", () => {
  const verdict = (k: number, pass: boolean): StepVerdict => ({ k, conditions: [], pass, narrowPass: false });
  it("takes the smallest passing k", () => {
    expect(chooseStep([verdict(2, false), verdict(3, true), verdict(4, true)])).toEqual({ outcome: "passed", k: 3, narrowPass: false });
    expect(chooseStep([verdict(2, true), verdict(3, false), verdict(4, false)])).toMatchObject({ k: 2 });
    expect(chooseStep([verdict(2, true), verdict(3, false), verdict(4, true)])).toMatchObject({ k: 2 });
    expect(chooseStep([verdict(6, true), verdict(5, true), verdict(4, false)])).toMatchObject({ k: 5 });
  });

  it("is missed when no step passes", () => {
    expect(chooseStep([verdict(2, false), verdict(3, false)])).toEqual({ outcome: "missed", k: null, narrowPass: false });
  });

  it("carries the narrow flag of the chosen step only", () => {
    expect(chooseStep([{ ...verdict(2, true), narrowPass: true }, verdict(3, true)])).toEqual({ outcome: "passed", k: 2, narrowPass: true });
    expect(chooseStep([{ ...verdict(2, false), narrowPass: true }, verdict(3, true)]).narrowPass).toBe(false);
  });
});
