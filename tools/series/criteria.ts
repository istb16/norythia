import { CRITERIA } from "./rule.ts";

/**
 * The acceptance conditions P1–P5 of one ladder step and the choice of the
 * shipped length (#13), on summarised simulation rows. The thresholds are
 * those of `rule.ts`; `criteria` is a parameter only so the tests can feed
 * rows at and just past each threshold, and the miss path an unreachable
 * floor.
 */
export type Criteria = { readonly [K in keyof typeof CRITERIA]: (typeof CRITERIA)[K] extends number ? number : readonly number[] };

/** Sessions at one fixed true θ. */
export interface FixedRow {
  theta: number;
  n: number;
  coverage: number;
  /** Mean and median of θ* − θ, and RMSE of θ*. */
  bias: number;
  medianBias: number;
  rmse: number;
  /** Mean of EAP − θ, mean and SD of the EAP. */
  eapBias: number;
  eapMean: number;
  eapSd: number;
  /** The table's mean at θ when θ is a node, else null. */
  tableMean: number | null;
  /** Shares of open lower ends, open upper ends and θ* at a table end. */
  openLower: number;
  openUpper: number;
  flagged: number;
  /** Share of intervals with both ends finite, and their mean width (null when there is none). */
  finite: number;
  meanWidth: number | null;
}

/** Sessions with θ ~ N(0, 1). */
export interface MarginalRow {
  n: number;
  /** Error-variance reliability of θ* and its batch SE. */
  reliability: number;
  reliabilitySe: number;
  squaredCorrelation: number;
  rmse: number;
  eapReliability: number;
  eapSquaredCorrelation: number;
  eapRmse: number;
  coverage: number;
}

export interface StepRows {
  k: number;
  fixed: readonly FixedRow[];
  marginal: MarginalRow;
}

export const CONDITION_IDS = ["P1", "P2", "P3", "P4", "P5"] as const;
export type ConditionId = (typeof CONDITION_IDS)[number];

export interface ConditionResult {
  id: ConditionId;
  pass: boolean;
  /** Every clause that failed, as a message (empty when the condition holds). */
  failures: string[];
}

export interface StepVerdict {
  k: number;
  conditions: ConditionResult[];
  pass: boolean;
  /** The estimate passes P1 but estimate − NARROW_SE_FACTOR·SE does not. */
  narrowPass: boolean;
}

const fmt = (x: number) => x.toFixed(4);

/**
 * P1–P5 of one step. `ends` are the first and last table nodes (θ = ±4): P5
 * looks at the rows at those θ; P3's clauses at the θ they name.
 */
export function evaluateStep(step: StepRows, ends: { first: number; last: number }, criteria: Criteria = CRITERIA): StepVerdict {
  const failures: Record<ConditionId, string[]> = { P1: [], P2: [], P3: [], P4: [], P5: [] };
  const rel = step.marginal.reliability;
  if (!(rel >= criteria.P1_RELIABILITY)) failures.P1.push(`reliability ${fmt(rel)} < ${criteria.P1_RELIABILITY}`);
  const rowAt = (theta: number) => step.fixed.find((r) => r.theta === theta);
  for (const row of step.fixed) {
    const at = `θ ${row.theta}`;
    if (!(row.coverage >= criteria.P2_COVERAGE)) failures.P2.push(`${at}: coverage ${fmt(row.coverage)} < ${criteria.P2_COVERAGE}`);
    if (row.tableMean !== null) {
      const limit = (criteria.P4_SD_FACTOR * row.eapSd) / Math.sqrt(row.n);
      if (!(Math.abs(row.eapMean - row.tableMean) <= limit)) {
        failures.P4.push(`${at}: mean EAP ${fmt(row.eapMean)} is more than ${fmt(limit)} from the table's ${fmt(row.tableMean)}`);
      }
    }
  }
  for (const theta of criteria.P3_CENTRAL_THETA) {
    const row = rowAt(theta);
    if (!row) {
      failures.P3.push(`no row at θ ${theta}`);
      continue;
    }
    if (!(Math.abs(row.bias) <= criteria.P3_MEAN_BIAS)) failures.P3.push(`θ ${theta}: mean bias ${fmt(row.bias)} beyond ±${criteria.P3_MEAN_BIAS}`);
    if (!(Math.abs(row.medianBias) <= criteria.P3_MEDIAN_BIAS)) {
      failures.P3.push(`θ ${theta}: median bias ${fmt(row.medianBias)} beyond ±${criteria.P3_MEDIAN_BIAS}`);
    }
  }
  for (const theta of criteria.P3_EDGE_THETA) {
    const row = rowAt(theta);
    if (!row) failures.P3.push(`no row at θ ${theta}`);
    else if (!(Math.abs(row.bias) < Math.abs(row.eapBias))) {
      failures.P3.push(`θ ${theta}: |bias of θ*| ${fmt(Math.abs(row.bias))} is not below |bias of the EAP| ${fmt(Math.abs(row.eapBias))}`);
    }
  }
  for (const [theta, side] of [
    [ends.first, "lower"],
    [ends.last, "upper"],
  ] as const) {
    const row = rowAt(theta);
    if (!row) {
      failures.P5.push(`no row at θ ${theta}`);
      continue;
    }
    const open = side === "lower" ? row.openLower : row.openUpper;
    if (!(open >= criteria.P5_OPEN_SHARE)) failures.P5.push(`θ ${theta}: open ${side} end in ${fmt(open)} < ${criteria.P5_OPEN_SHARE}`);
    if (!(row.flagged >= criteria.P5_BOUND_SHARE_MIN && row.flagged <= criteria.P5_BOUND_SHARE_MAX)) {
      failures.P5.push(`θ ${theta}: share at the bound ${fmt(row.flagged)} outside ${criteria.P5_BOUND_SHARE_MIN}–${criteria.P5_BOUND_SHARE_MAX}`);
    }
  }
  const conditions = CONDITION_IDS.map((id) => ({ id, pass: failures[id].length === 0, failures: failures[id] }));
  const pass = conditions.every((c) => c.pass);
  const low = rel - criteria.NARROW_SE_FACTOR * step.marginal.reliabilitySe;
  return { k: step.k, conditions, pass, narrowPass: rel >= criteria.P1_RELIABILITY && !(low >= criteria.P1_RELIABILITY) };
}

export type Outcome = { outcome: "passed"; k: number; narrowPass: boolean } | { outcome: "missed"; k: null; narrowPass: false };

/** The smallest k whose step passes, in ladder order; "missed" when none does. */
export function chooseStep(verdicts: readonly StepVerdict[]): Outcome {
  const first = [...verdicts].sort((x, y) => x.k - y.k).find((v) => v.pass);
  return first ? { outcome: "passed", k: first.k, narrowPass: first.narrowPass } : { outcome: "missed", k: null, narrowPass: false };
}
