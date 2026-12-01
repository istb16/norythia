import { readFileSync } from "node:fs";
import * as v from "valibot";
import { CorrectionFileSchema, type CorrectionFile } from "../../src/core/data/schemas.ts";
import { correctEstimate, curveAt, type CorrectedEstimate } from "../../src/core/irt/correction.ts";
import { Z_95 } from "../../src/core/irt/eap.ts";
import { probability } from "../../src/core/irt/model.ts";
import { rngFor } from "../../src/core/irt/rng.ts";
import type { Rng } from "../../src/core/irt/types.ts";
import { formLength, type SessionMode } from "../../src/core/session/engine.ts";
import { formOrder } from "../../src/core/session/form.ts";
import { FILE_NAMES } from "../items/generate.ts";
import { CORRECTION_REPLICATIONS, DATA_DIR, makeFastEap, readInputs, type CorrectionInputs, type FastEap } from "./generate.ts";

/**
 * Master seed of the validation streams, apart from `CORRECTION_SEED`. Every
 * replication draws from `rngFor(VALIDATION_SEED, validationSalt(...))`.
 */
export const VALIDATION_SEED = 738_204;

/** True θ values of the fixed-θ run: both table ends, the display clamps and points between nodes. */
export const VALIDATION_THETA = [
  -4, -3.95, -3.5, -3.33, -3, -2.5, -2, -1.15, -1, -0.5, 0, 0.05, 0.5, 1, 1.5, 2, 2.25, 2.5, 2.75, 3, 3.5, 3.95, 4,
] as const;
/** Replications per form and θ of the full fixed-θ run. */
export const VALIDATION_REPLICATIONS = 20_000;
/** Replications per form of the run with θ ~ N(0, 1). */
export const MARGINAL_REPLICATIONS = 100_000;

/** True θ values of the regression run in the tests. */
export const CI_THETA = [-4, -3.33, -3, -2, -1.15, 0, 0.05, 2, 2.75, 3, 4] as const;
/** True θ values where the bias is checked. */
export const BIAS_THETA = [-2, -1, 0, 1, 2] as const;
/** Replications per form and θ of the regression run. */
export const CI_REPLICATIONS = 4_000;

/** θ values of the two report-only scenarios. */
export const REPORT_THETA = [-3, -2, -1, 0, 1, 2, 3] as const;
/** Chance that an item times out in the timeout scenario (it is then scored incorrect). */
export const TIMEOUT_PROBABILITY = 0.1;

export type Scenario = "fixed" | "marginal" | "timeout" | "continuation";

/** Salt of one validation replication. None starts with `"table:"`, the prefix of the table streams. */
export function validationSalt(scenario: Scenario, form: SessionMode | "continued", theta: number | "normal", r: number): string {
  return `check:${scenario}:${form}:${theta}:${r}`;
}

const UINT32_RANGE = 4294967296;

/** The committed correction file, validated. */
export function readCorrection(dir: URL = DATA_DIR): CorrectionFile {
  return v.parse(CorrectionFileSchema, JSON.parse(readFileSync(new URL(FILE_NAMES.correction, dir), "utf8")));
}

/** EAP and posterior SD with the precomputed tables. The mean is computed exactly as `fastEap` does. */
export function fastEapMoments(eap: FastEap, indices: ArrayLike<number>, correct: ArrayLike<boolean>): { theta: number; se: number } {
  const { grid, logP: lp, logQ: lq } = eap;
  const g = grid.length;
  const weights = new Float64Array(g);
  let peak = -Infinity;
  for (let k = 0; k < g; k++) {
    let sum = 0;
    for (let n = 0; n < indices.length; n++) {
      const at = (indices[n] ?? 0) * g + k;
      sum += correct[n] ? (lp[at] ?? NaN) : (lq[at] ?? NaN);
    }
    const theta = grid[k] ?? NaN;
    const lw = sum - 0.5 * theta * theta;
    weights[k] = lw;
    if (lw > peak) peak = lw;
  }
  let total = 0;
  for (let k = 0; k < g; k++) {
    const w = Math.exp((weights[k] ?? NaN) - peak);
    weights[k] = w;
    total += w;
  }
  let mean = 0;
  for (let k = 0; k < g; k++) {
    mean += ((weights[k] ?? NaN) / total) * (grid[k] ?? NaN);
  }
  let variance = 0;
  for (let k = 0; k < g; k++) {
    const d = (grid[k] ?? NaN) - mean;
    variance += ((weights[k] ?? NaN) / total) * d * d;
  }
  return { theta: mean, se: Math.sqrt(variance) };
}

/** Whether the interval covers `theta`. An open end covers everything beyond it. */
export function covers(c: CorrectedEstimate, theta: number): boolean {
  return (c.lo.bound === "atOrBelow" || c.lo.value <= theta) && (c.hi.bound === "atOrAbove" || theta <= c.hi.value);
}

/** One simulated session scored three ways. */
export interface Outcome {
  theta: number;
  /** The EAP and its posterior SD. */
  eap: number;
  se: number;
  corrected: CorrectedEstimate;
  /** Whether the old EAP ± 1.96·SE interval, clamped to the grid, covers θ. */
  oldCovers: boolean;
}

export interface Validator {
  inputs: CorrectionInputs;
  correction: CorrectionFile;
  eap: FastEap;
  /** Bank index of each item id, in `FastEap.items`. */
  index: Map<string, number>;
  gridMin: number;
  gridMax: number;
}

export function makeValidator(inputs: CorrectionInputs = readInputs(), correction: CorrectionFile = readCorrection()): Validator {
  const eap = makeFastEap(inputs);
  return {
    inputs,
    correction,
    eap,
    index: new Map(eap.items.map((item, j) => [item.id, j])),
    gridMin: eap.grid[0] ?? NaN,
    gridMax: eap.grid[eap.grid.length - 1] ?? NaN,
  };
}

/**
 * Answers in form order for one session at `theta`: a uint32 session seed,
 * the shipped form order, then per item one uniform for the answer and, with
 * timeouts, one for the timeout. A timed-out item is scored incorrect.
 */
export function drawSession(
  val: Validator,
  rng: Rng,
  theta: number,
  length: number,
  timeoutProbability = 0,
): { indices: number[]; correct: boolean[] } {
  const sessionSeed = Math.floor(rng() * UINT32_RANGE);
  const ids = formOrder(val.inputs.items.items, sessionSeed, val.inputs.model.form.blockSize).slice(0, length);
  const indices: number[] = [];
  const correct: boolean[] = [];
  for (const id of ids) {
    const j = val.index.get(id);
    const item = val.eap.items[j ?? -1];
    if (j === undefined || !item) throw new Error(`unknown item ${id}`);
    const u = rng();
    const timedOut = timeoutProbability > 0 && rng() < timeoutProbability;
    indices.push(j);
    correct.push(!timedOut && u < probability(theta, item.a, item.b, item.c));
  }
  return { indices, correct };
}

/** Scores answers given in any order with the table of `form`. */
export function score(val: Validator, form: SessionMode, theta: number, indices: readonly number[], correct: readonly boolean[]): Outcome {
  const order = indices.map((_, n) => n).sort((x, y) => (indices[x] ?? 0) - (indices[y] ?? 0));
  const { theta: eap, se } = fastEapMoments(
    val.eap,
    order.map((n) => indices[n] ?? 0),
    order.map((n) => correct[n] ?? false),
  );
  const corrected = correctEstimate(eap, val.correction.forms[form], val.correction.theta);
  const lo = Math.max(val.gridMin, eap - Z_95 * se);
  const hi = Math.min(val.gridMax, eap + Z_95 * se);
  return { theta, eap, se, corrected, oldCovers: lo <= theta && theta <= hi };
}

/** One session of `form` at a fixed θ (or a drawn one), optionally with timeouts. */
export function simulateSession(val: Validator, scenario: "fixed" | "timeout", form: SessionMode, theta: number, r: number): Outcome {
  const rng = rngFor(VALIDATION_SEED, validationSalt(scenario, form, theta, r));
  const { indices, correct } = drawSession(val, rng, theta, formLength(val.inputs, form), scenario === "timeout" ? TIMEOUT_PROBABILITY : 0);
  return score(val, form, theta, indices, correct);
}

/** Box–Muller from two uniforms. */
function normal(rng: Rng): number {
  const u = 1 - rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
}

export function simulateMarginalSession(val: Validator, form: SessionMode, r: number): Outcome {
  const rng = rngFor(VALIDATION_SEED, validationSalt("marginal", form, "normal", r));
  const theta = normal(rng);
  const { indices, correct } = drawSession(val, rng, theta, formLength(val.inputs, form));
  return score(val, form, theta, indices, correct);
}

/**
 * All answers of a standard session at `theta`, scored once as the short form
 * (its first blocks, with the short table) and once in full with the standard
 * table, as a continued session is.
 */
export function simulateContinuation(val: Validator, theta: number, r: number): { short: Outcome; standard: Outcome } {
  const rng = rngFor(VALIDATION_SEED, validationSalt("continuation", "continued", theta, r));
  const { indices, correct } = drawSession(val, rng, theta, formLength(val.inputs, "standard"));
  const n = formLength(val.inputs, "short");
  return {
    short: score(val, "short", theta, indices.slice(0, n), correct.slice(0, n)),
    standard: score(val, "standard", theta, indices, correct),
  };
}

const sum = (xs: readonly number[]) => xs.reduce((acc, x) => acc + x, 0);
const mean = (xs: readonly number[]) => (xs.length > 0 ? sum(xs) / xs.length : NaN);
function sd(xs: readonly number[]): number {
  const m = mean(xs);
  return xs.length > 1 ? Math.sqrt(sum(xs.map((x) => (x - m) ** 2)) / (xs.length - 1)) : NaN;
}
function median(xs: readonly number[]): number {
  const s = [...xs].sort((x, y) => x - y);
  const mid = Math.floor(s.length / 2);
  return s.length === 0 ? NaN : s.length % 2 === 1 ? (s[mid] ?? NaN) : ((s[mid - 1] ?? NaN) + (s[mid] ?? NaN)) / 2;
}
const share = <T>(xs: readonly T[], test: (x: T) => boolean) => (xs.length > 0 ? xs.filter(test).length / xs.length : NaN);

/** Summary of sessions at one true θ (or over drawn θ). */
export interface Summary {
  n: number;
  /** Mean and SD of the EAP, the table's mean at θ (linear between nodes) and whether θ is a node. */
  eapMean: number;
  eapSd: number;
  tableMean: number;
  onNode: boolean;
  /** Mean of EAP − θ. */
  eapBias: number;
  /** Mean and median of θ* − θ, and RMSE of θ*, with flagged values as their numbers. */
  bias: number;
  medianBias: number;
  rmse: number;
  eapRmse: number;
  coverage: number;
  oldCoverage: number;
  /** Share of intervals with both ends finite, and their mean width. */
  finite: number;
  meanWidth: number;
  /** Share of flagged θ*, of open lower and open upper ends, and of the two empty cases. */
  flagged: number;
  openLower: number;
  openUpper: number;
  emptyBelow: number;
  emptyAbove: number;
}

export function summarize(val: Validator, form: SessionMode, outcomes: readonly Outcome[], theta?: number): Summary {
  const eaps = outcomes.map((o) => o.eap);
  const errors = outcomes.map((o) => o.corrected.theta.value - o.theta);
  const finite = outcomes.filter((o) => o.corrected.lo.bound === null && o.corrected.hi.bound === null);
  const nodes = val.correction.theta;
  return {
    n: outcomes.length,
    eapMean: mean(eaps),
    eapSd: sd(eaps),
    tableMean: theta === undefined ? NaN : curveAt(val.correction.forms[form].mean, nodes, theta),
    onNode: theta !== undefined && nodes.includes(theta),
    eapBias: mean(outcomes.map((o) => o.eap - o.theta)),
    bias: mean(errors),
    medianBias: median(errors),
    rmse: Math.sqrt(mean(errors.map((e) => e * e))),
    eapRmse: Math.sqrt(mean(outcomes.map((o) => (o.eap - o.theta) ** 2))),
    coverage: share(outcomes, (o) => covers(o.corrected, o.theta)),
    oldCoverage: share(outcomes, (o) => o.oldCovers),
    finite: finite.length / outcomes.length,
    meanWidth: mean(finite.map((o) => o.corrected.hi.value - o.corrected.lo.value)),
    flagged: share(outcomes, (o) => o.corrected.theta.bound !== null),
    openLower: share(outcomes, (o) => o.corrected.lo.bound === "atOrBelow"),
    openUpper: share(outcomes, (o) => o.corrected.hi.bound === "atOrAbove"),
    emptyBelow: share(outcomes, (o) => o.corrected.hi.bound === "atOrBelow"),
    emptyAbove: share(outcomes, (o) => o.corrected.lo.bound === "atOrAbove"),
  };
}

export interface FixedRow extends Summary {
  form: SessionMode;
  theta: number;
}

/** Sessions of both forms at each θ in `thetas`. */
export function fixedRun(
  val: Validator,
  thetas: readonly number[],
  replications: number,
  scenario: "fixed" | "timeout" = "fixed",
): FixedRow[] {
  const rows: FixedRow[] = [];
  for (const form of ["standard", "short"] as const) {
    for (const theta of thetas) {
      const outcomes = Array.from({ length: replications }, (_, r) => simulateSession(val, scenario, form, theta, r));
      rows.push({ form, theta, ...summarize(val, form, outcomes, theta) });
    }
  }
  return rows;
}

/** Marginal reliability and slope of one estimate against θ. */
export interface Reliability {
  /** 1 − E[(estimate − θ)²]/Var(θ): the form the #10 target uses. */
  errorVariance: number;
  /** corr(estimate, θ)². */
  squaredCorrelation: number;
  /** Regression slope of the estimate on θ: Cov(estimate, θ)/Var(θ). */
  slope: number;
}

export function reliability(theta: readonly number[], estimate: readonly number[]): Reliability {
  const mt = mean(theta);
  const me = mean(estimate);
  let vt = 0;
  let ve = 0;
  let cov = 0;
  let sq = 0;
  theta.forEach((t, n) => {
    const e = estimate[n] ?? NaN;
    vt += (t - mt) ** 2;
    ve += (e - me) ** 2;
    cov += (t - mt) * (e - me);
    sq += (e - t) ** 2;
  });
  const count = theta.length;
  return {
    errorVariance: 1 - sq / count / (vt / count),
    squaredCorrelation: (cov * cov) / (vt * ve),
    slope: cov / vt,
  };
}

export interface MarginalRow extends Summary {
  form: SessionMode;
  corrected: Reliability;
  eap: Reliability;
  /** Share of drawn θ outside the table's range. */
  outsideTable: number;
}

export function marginalRun(val: Validator, replications: number): MarginalRow[] {
  return (["standard", "short"] as const).map((form) => {
    const outcomes = Array.from({ length: replications }, (_, r) => simulateMarginalSession(val, form, r));
    const theta = outcomes.map((o) => o.theta);
    const nodes = val.correction.theta;
    return {
      form,
      ...summarize(val, form, outcomes),
      corrected: reliability(
        theta,
        outcomes.map((o) => o.corrected.theta.value),
      ),
      eap: reliability(
        theta,
        outcomes.map((o) => o.eap),
      ),
      outsideTable: share(theta, (t) => t < (nodes[0] ?? NaN) || t > (nodes[nodes.length - 1] ?? NaN)),
    };
  });
}

export interface ContinuationRow {
  theta: number;
  rule: "below0" | "above0";
  /** Number and share of sessions that continue under the rule. */
  count: number;
  continued: number;
  /** Among the continued: coverage of the standard interval, and of the old one. */
  coverage: number;
  oldCoverage: number;
  /** Among the continued: mean θ* − θ. */
  bias: number;
}

/**
 * Illustration with a made-up rule: a session continues only if its short θ*
 * is below 0 (or, separately, above 0). Coverage is that of the standard
 * interval among the continued sessions.
 */
export function continuationRun(val: Validator, thetas: readonly number[], replications: number): ContinuationRow[] {
  const rows: ContinuationRow[] = [];
  for (const theta of thetas) {
    const sessions = Array.from({ length: replications }, (_, r) => simulateContinuation(val, theta, r));
    for (const rule of ["below0", "above0"] as const) {
      const kept = sessions
        .filter((s) => (rule === "below0" ? s.short.corrected.theta.value < 0 : s.short.corrected.theta.value > 0))
        .map((s) => s.standard);
      rows.push({
        theta,
        rule,
        count: kept.length,
        continued: kept.length / sessions.length,
        coverage: share(kept, (o) => covers(o.corrected, o.theta)),
        oldCoverage: share(kept, (o) => o.oldCovers),
        bias: mean(kept.map((o) => o.corrected.theta.value - o.theta)),
      });
    }
  }
  return rows;
}

/**
 * Pre-registered lower bound of the coverage with `n` validation
 * replications: 0.95 − 3·√(0.95·0.05/n + 2·0.025·0.975/R).
 */
export function coverageFloor(n: number, tableReplications: number = CORRECTION_REPLICATIONS): number {
  return 0.95 - 3 * Math.sqrt((0.95 * 0.05) / n + (2 * 0.025 * 0.975) / tableReplications);
}
/** Pre-registered cap of the coverage at interior θ. */
export const COVERAGE_CAP = 0.995;
/** Pre-registered bounds of |mean bias| of θ* at θ ∈ {−1, 0, 1}, and of |median bias| for both forms. */
export const MEAN_BIAS_LIMIT: Record<SessionMode, number> = { standard: 0.05, short: 0.1 };
export const MEDIAN_BIAS_LIMIT = 0.05;
/** Pre-registered shares at the table ends. */
export const OPEN_END_FLOOR = 0.96;
export const FLAGGED_RANGE = [0.015, 0.985] as const;

/**
 * Every pre-registered bound that `rows` break, as messages. Every row is
 * checked against the coverage floor for its `n`; the cap applies at the
 * interior θ of `CI_THETA`; the other bounds at the θ they name.
 */
export function boundFailures(val: Validator, rows: readonly FixedRow[]): string[] {
  const out: string[] = [];
  const nodes = val.correction.theta;
  const first = nodes[0] ?? NaN;
  const last = nodes[nodes.length - 1] ?? NaN;
  const fmt = (x: number) => x.toFixed(4);
  for (const row of rows) {
    const at = `${row.form} θ ${row.theta}`;
    const floor = coverageFloor(row.n);
    if (!(row.coverage >= floor)) out.push(`${at}: coverage ${fmt(row.coverage)} < ${fmt(floor)}`);
    const interior = row.theta !== first && row.theta !== last;
    const capped = interior && (CI_THETA as readonly number[]).includes(row.theta);
    if (capped && !(row.coverage <= COVERAGE_CAP)) out.push(`${at}: coverage ${fmt(row.coverage)} > ${COVERAGE_CAP}`);
    if (row.onNode) {
      const limit = (4 * row.eapSd) / Math.sqrt(row.n);
      if (!(Math.abs(row.eapMean - row.tableMean) <= limit)) {
        out.push(`${at}: mean EAP ${fmt(row.eapMean)} is more than ${fmt(limit)} from the table's ${fmt(row.tableMean)}`);
      }
    }
    if ([-1, 0, 1].includes(row.theta)) {
      if (!(Math.abs(row.bias) <= MEAN_BIAS_LIMIT[row.form])) out.push(`${at}: mean bias ${fmt(row.bias)} beyond ±${MEAN_BIAS_LIMIT[row.form]}`);
      if (!(Math.abs(row.medianBias) <= MEDIAN_BIAS_LIMIT)) out.push(`${at}: median bias ${fmt(row.medianBias)} beyond ±${MEDIAN_BIAS_LIMIT}`);
    }
    if (Math.abs(row.theta) === 2 && !(Math.abs(row.bias) < Math.abs(row.eapBias))) {
      out.push(`${at}: |bias of θ*| ${fmt(Math.abs(row.bias))} is not below |bias of the EAP| ${fmt(Math.abs(row.eapBias))}`);
    }
    if (row.theta === first && !(row.openLower >= OPEN_END_FLOOR)) out.push(`${at}: open lower end in ${fmt(row.openLower)} < ${OPEN_END_FLOOR}`);
    if (row.theta === last && !(row.openUpper >= OPEN_END_FLOOR)) out.push(`${at}: open upper end in ${fmt(row.openUpper)} < ${OPEN_END_FLOOR}`);
    if (!interior && !(row.flagged >= FLAGGED_RANGE[0] && row.flagged <= FLAGGED_RANGE[1])) {
      out.push(`${at}: flagged share ${fmt(row.flagged)} outside ${FLAGGED_RANGE[0]}–${FLAGGED_RANGE[1]}`);
    }
  }
  return out;
}
