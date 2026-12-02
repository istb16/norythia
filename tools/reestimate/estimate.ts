import { logLikelihood } from "../../src/core/irt/eap.ts";
import { probability } from "../../src/core/irt/model.ts";
import { readStats, toDifficulty, type StatsRow } from "../items/dataset.ts";
import { DATASETS, roundTo, type OverrideFile } from "../items/override.ts";
import { modelGrid, readCalibration, screen, scoredResponses, subjectLogLikelihoods, type Subject } from "../norms/calibration.ts";
import { fitMarginal } from "../norms/latent.ts";
import { fitPrior, loadPersons, posteriorWeights, type Prior } from "../validation/analysis.ts";
import { EXPECTED_N, EXPECTED_PERSONS, GROUPS, METHOD_VERSION, RULE, TARGET_CLONES, UNITS, type Group } from "./rule.ts";

/**
 * The re-estimate of the target clones of the five drifting units (#51), by
 * the method fixed in `rule.ts` before any value was computed: marginal
 * maximum likelihood over (ln a, b) per clone, pooling the respondent groups
 * that were shown it, each under its own N(μ̂, σ̂²) prior fitted with ds-001's
 * clone parameters. The method is described in
 * docs/reference/research-notes.md, 「ずれの大きい 5 単位の再推定（#51）」.
 */

/** The `RULE` constants as numbers, so that tests can inject other values. */
export type Rule = { readonly [K in keyof typeof RULE]: number };

// Respondents

export interface Trial {
  itemId: number;
  /** 1 only for a recorded correct answer; an empty `accuracy` counts as incorrect. */
  x: 0 | 1;
  /** ds-001 parameters of the clone shown (a = α, b = β/α, c = γ). */
  a: number;
  b: number;
  c: number;
}

export interface Respondent {
  subject: string;
  trials: Trial[];
}

export interface GroupData {
  respondents: Respondent[];
  prior: Prior;
}

export type Groups = Record<Group, GroupData>;

/** One ds-004 subject, scored with ds-001's clone parameters (an empty `accuracy` is incorrect). */
export function ds004Respondent(subject: Subject, stats: readonly StatsRow[] = readStats()): Respondent {
  return {
    subject: subject.subject,
    trials: scoredResponses(subject, [...stats]).map((r) => ({ itemId: Number(r.itemId), x: r.correct ? 1 : 0, a: r.a, b: r.b, c: r.c })),
  };
}

/** ds-004 after `screen()`, scored with ds-001's clone parameters. */
export function ds004Respondents(stats: readonly StatsRow[] = readStats()): Respondent[] {
  return screen(readCalibration()).kept.map((s) => ds004Respondent(s, stats));
}

/**
 * The three groups with their priors, fitted at full precision on `grid`:
 * ds-004 by `fitMarginal`, the ds-007 samples by `fitPrior`, as `analyse()` does.
 */
export function loadGroups(grid: readonly number[] = modelGrid()): Groups {
  const stats = readStats();
  const kept = screen(readCalibration()).kept;
  const ds004: GroupData = {
    respondents: kept.map((s) => ds004Respondent(s, stats)),
    prior: (({ mean, sd }) => ({ mean, sd }))(fitMarginal(subjectLogLikelihoods(grid, kept), grid)),
  };
  const persons = loadPersons();
  const ds007 = (sample: "longform" | "shortform"): GroupData => ({
    respondents: persons[sample].map((p) => ({
      subject: p.subject,
      trials: p.trials.map((t) => ({ itemId: t.itemId, x: t.x, ...t.clone })),
    })),
    prior: fitPrior(grid, persons[sample]),
  });
  return { ds004, longform: ds007("longform"), shortform: ds007("shortform") };
}

/** Responses to `itemId` per group. */
export function countShown(groups: Groups, itemId: number): Record<Group, number> {
  return Object.fromEntries(
    GROUPS.map((g) => [g, groups[g].respondents.reduce((n, r) => n + r.trials.filter((t) => t.itemId === itemId).length, 0)]),
  ) as Record<Group, number>;
}

/**
 * E1: the screening counts, the target set, the response counts per clone and
 * group, and a ds-007 response for every target. Throws with the first breach.
 */
export function assertCounts(
  groups: Groups,
  targets: readonly number[] = TARGET_CLONES,
  expected: Readonly<Record<number, Readonly<Record<Group, number>>>> = EXPECTED_N,
  persons: Readonly<Record<Group, number>> = EXPECTED_PERSONS,
): void {
  for (const g of GROUPS) {
    if (groups[g].respondents.length !== persons[g]) {
      throw new Error(`E1: ${g} has ${groups[g].respondents.length} analysed persons, expected ${persons[g]}`);
    }
  }
  const ids = Object.keys(expected).map(Number).sort((x, y) => x - y);
  if (JSON.stringify([...targets]) !== JSON.stringify(ids) || JSON.stringify(ids) !== JSON.stringify([...TARGET_CLONES])) {
    throw new Error(`E1: the targets ${JSON.stringify(targets)} are not ${JSON.stringify(TARGET_CLONES)}`);
  }
  for (const id of targets) {
    const n = countShown(groups, id);
    const want = expected[id] as Record<Group, number>;
    for (const g of GROUPS) {
      if (n[g] !== want[g]) throw new Error(`E1: clone ${id} has ${n[g]} ${g} responses, expected ${want[g]}`);
    }
    if (n.longform + n.shortform === 0) throw new Error(`E1: clone ${id} has no ds-007 response`);
  }
}

// Weights and the objective

/** Per-trial log-likelihoods on the grid, as `personLik` computes them. */
export function trialLogLiks(grid: readonly number[], respondent: Respondent): number[][] {
  return respondent.trials.map((t) => logLikelihood(grid, [{ itemId: String(t.itemId), a: t.a, b: t.b, c: t.c, correct: t.x === 1 }]));
}

/** The log-likelihood of every trial but `j`, summed directly as `leaveOneOut` does. */
export function othersLogLik(trials: readonly (readonly number[])[], j: number): number[] {
  const first = trials[0];
  if (!first || !trials[j]) throw new Error(`no trial ${j}`);
  return first.map((_, k) => trials.reduce((s, l, i) => (i === j ? s : s + (l[k] as number)), 0));
}

/** One response to the target: its leave-one-out weights on the grid and the answer. */
export interface TargetRow {
  group: Group;
  subject: string;
  weights: number[];
  x: 0 | 1;
}

/** Every response to `itemId` in the given groups, with wᵢₖ ∝ exp(ℓᵢ⁽⁻ʲ⁾(θₖ)) · φ((θₖ − μ̂_g)/σ̂_g). */
export function targetRows(grid: readonly number[], groups: Partial<Groups>, itemId: number): TargetRow[] {
  const rows: TargetRow[] = [];
  for (const g of GROUPS) {
    const data = groups[g];
    if (!data) continue;
    for (const r of data.respondents) {
      if (!r.trials.some((t) => t.itemId === itemId)) continue;
      const liks = trialLogLiks(grid, r);
      r.trials.forEach((t, j) => {
        if (t.itemId !== itemId) return;
        rows.push({ group: g, subject: r.subject, weights: posteriorWeights(grid, othersLogLik(liks, j), data.prior.mean, data.prior.sd), x: t.x });
      });
    }
  }
  return rows;
}

/** The marginal log-likelihood Σᵢ ln Σₖ wᵢₖ · P^x(1 − P)^(1−x) at (a, b). */
export function marginalLogLik(grid: readonly number[], rows: readonly TargetRow[], a: number, b: number, c: number): number {
  const p = grid.map((theta) => probability(theta, a, b, c));
  let s = 0;
  for (const r of rows) {
    let m = 0;
    for (let k = 0; k < grid.length; k++) {
      const pk = p[k] as number;
      m += (r.weights[k] as number) * (r.x === 1 ? pk : 1 - pk);
    }
    s += Math.log(m);
  }
  return s;
}

/** An objective over (λ = ln a, b). */
export type Objective = (lambda: number, b: number) => number;

/** `logLik` minus (λ − ln α)² / (2·s_a²): the N(ln α, s_a²) prior on λ, with no Jacobian term. */
export function withPrior(logLik: Objective, alpha: number, rule: Rule = RULE): Objective {
  const center = Math.log(alpha);
  const s2 = rule.A_PRIOR_LOG_SD * rule.A_PRIOR_LOG_SD;
  return (lambda, b) => logLik(lambda, b) - ((lambda - center) * (lambda - center)) / (2 * s2);
}

/** L_j(λ, b): the marginal log-likelihood of the target's responses plus the prior on λ. */
export function objective(grid: readonly number[], rows: readonly TargetRow[], alpha: number, rule: Rule = RULE): Objective {
  return withPrior((lambda, b) => marginalLogLik(grid, rows, Math.exp(lambda), b, rule.GUESSING), alpha, rule);
}

// The optimiser

const RATIO = (Math.sqrt(5) - 1) / 2;

/** The midpoint of the last golden-section bracket of a maximum of `f` on [lo, hi]. */
export function goldenMax(f: (x: number) => number, lo: number, hi: number, tol: number): number {
  let x1 = hi - RATIO * (hi - lo);
  let x2 = lo + RATIO * (hi - lo);
  let [f1, f2] = [f(x1), f(x2)];
  while (hi - lo > tol) {
    if (f1 >= f2) {
      hi = x2;
      [x2, f2] = [x1, f1];
      x1 = hi - RATIO * (hi - lo);
      f1 = f(x1);
    } else {
      lo = x1;
      [x1, f1] = [x2, f2];
      x2 = lo + RATIO * (hi - lo);
      f2 = f(x2);
    }
  }
  return (lo + hi) / 2;
}

export interface Mode {
  lambda: number;
  b: number;
  /** L at the mode. */
  value: number;
}

/** Nested golden section: outer over λ ∈ [ln A_MIN, ln A_MAX], inner over b ∈ [B_MIN, B_MAX]. */
export function findMode(f: Objective, rule: Rule = RULE): Mode {
  const inner = (lambda: number) => goldenMax((b) => f(lambda, b), rule.B_MIN, rule.B_MAX, rule.B_TOL);
  const lambda = goldenMax((l) => f(l, inner(l)), Math.log(rule.A_MIN), Math.log(rule.A_MAX), rule.LAMBDA_TOL);
  const b = inner(lambda);
  return { lambda, b, value: f(lambda, b) };
}

/** Fixed-a mode (cross-checks only): λ = ln α, no prior term, b only. */
export function findModeFixedA(grid: readonly number[], rows: readonly TargetRow[], alpha: number, rule: Rule = RULE): number {
  return goldenMax((b) => marginalLogLik(grid, rows, alpha, b, rule.GUESSING), rule.B_MIN, rule.B_MAX, rule.B_TOL);
}

export interface Hessian {
  ll: number;
  lb: number;
  bb: number;
}

/** Central-difference 2×2 Hessian of `f` at (λ, b) with step h. */
export function hessian(f: Objective, lambda: number, b: number, h: number): Hessian {
  const f0 = f(lambda, b);
  return {
    ll: (f(lambda + h, b) - 2 * f0 + f(lambda - h, b)) / (h * h),
    bb: (f(lambda, b + h) - 2 * f0 + f(lambda, b - h)) / (h * h),
    lb: (f(lambda + h, b + h) - f(lambda + h, b - h) - f(lambda - h, b + h) + f(lambda - h, b - h)) / (4 * h * h),
  };
}

export interface CheckedMode extends Mode {
  hessian: Hessian;
  /** SE(ln a) and SE(b) from −H⁻¹. */
  se: { lnA: number; b: number };
  /** The largest L over the E4 grid. */
  gridMax: number;
}

/** E2–E4 at a mode. Throws with the condition's name on the first failure. */
export function checkMode(f: Objective, mode: Mode, rule: Rule = RULE, label = "the target"): CheckedMode {
  const a = Math.exp(mode.lambda);
  const near = (x: number, lo: number, hi: number) => !(x - lo > rule.BOUND_MARGIN && hi - x > rule.BOUND_MARGIN);
  if (near(a, rule.A_MIN, rule.A_MAX)) throw new Error(`E2: ${label}: â ${a} is within ${rule.BOUND_MARGIN} of [${rule.A_MIN}, ${rule.A_MAX}]`);
  if (near(mode.b, rule.B_MIN, rule.B_MAX)) throw new Error(`E2: ${label}: b̂ ${mode.b} is within ${rule.BOUND_MARGIN} of [${rule.B_MIN}, ${rule.B_MAX}]`);
  const h = hessian(f, mode.lambda, mode.b, rule.HESSIAN_STEP);
  const det = h.ll * h.bb - h.lb * h.lb;
  if (!(h.ll < 0 && det > 0)) {
    throw new Error(`E3: ${label}: the Hessian (${h.ll}, ${h.lb}; ${h.lb}, ${h.bb}) is not negative definite`);
  }
  let gridMax = -Infinity;
  const l0 = Math.log(rule.A_MIN);
  const l1 = Math.log(rule.A_MAX);
  for (let i = 0; i < rule.GLOBAL_GRID_LAMBDA; i++) {
    const lambda = l0 + ((l1 - l0) * i) / (rule.GLOBAL_GRID_LAMBDA - 1);
    for (let k = 0; k < rule.GLOBAL_GRID_B; k++) {
      const b = rule.B_MIN + ((rule.B_MAX - rule.B_MIN) * k) / (rule.GLOBAL_GRID_B - 1);
      const v = f(lambda, b);
      if (v > gridMax) gridMax = v;
    }
  }
  if (!(mode.value >= gridMax - rule.GLOBAL_TOL)) {
    throw new Error(`E4: ${label}: L at the mode ${mode.value} is below the grid maximum ${gridMax}`);
  }
  // −H⁻¹ = (1/det)·(−bb, lb; lb, −ll)
  return { ...mode, hessian: h, se: { lnA: Math.sqrt(-h.bb / det), b: Math.sqrt(-h.ll / det) }, gridMax };
}

// The whole re-estimate and the override file

export interface CloneEstimate {
  itemId: number;
  template: number;
  distractor: "md" | "pd";
  n: Record<Group, number>;
  /** ds-001 values at full precision. */
  alpha: number;
  difficulty: number;
  mode: CheckedMode;
}

export function statsRow(itemId: number, stats: readonly StatsRow[] = readStats()): StatsRow {
  const row = stats.find((r) => r.itemId === itemId);
  if (!row) throw new Error(`item ${itemId} not in ds-001`);
  return row;
}

/** Estimates one target clone and checks E2–E4. */
export function estimateClone(grid: readonly number[], groups: Groups, itemId: number, stats: readonly StatsRow[] = readStats()): CloneEstimate {
  const row = statsRow(itemId, stats);
  const n = countShown(groups, itemId);
  if (n.longform + n.shortform === 0) throw new Error(`E1: clone ${itemId} has no ds-007 response`);
  const rows = targetRows(grid, groups, itemId);
  const f = objective(grid, rows, row.alpha);
  const mode = checkMode(f, findMode(f), RULE, `clone ${itemId}`);
  return { itemId, template: row.template, distractor: row.distractor, n, alpha: row.alpha, difficulty: toDifficulty(row.alpha, row.beta), mode };
}

export function toOverride(estimates: readonly CloneEstimate[], quadrature: { min: number; max: number; points: number }): OverrideFile {
  return {
    method: {
      version: METHOD_VERSION,
      datasets: [...DATASETS],
      c: RULE.GUESSING,
      aPriorLogSd: RULE.A_PRIOR_LOG_SD,
      aRange: [RULE.A_MIN, RULE.A_MAX],
      bRange: [RULE.B_MIN, RULE.B_MAX],
      grid: { ...quadrature },
    },
    units: [...UNITS],
    clones: estimates.map((e) => ({
      itemId: e.itemId,
      template: e.template,
      distractor: e.distractor,
      n: { ...e.n },
      from: { a: roundTo(e.alpha), b: roundTo(e.difficulty) },
      a: roundTo(Math.exp(e.mode.lambda)),
      b: roundTo(e.mode.b),
      se: { lnA: roundTo(e.mode.se.lnA), b: roundTo(e.mode.se.b) },
    })),
  };
}

export interface Reestimate {
  grid: number[];
  groups: Groups;
  estimates: CloneEstimate[];
}

/** E1, then every target in `TARGET_CLONES` order with E2–E4. */
export function reestimate(): Reestimate {
  const grid = modelGrid();
  const groups = loadGroups(grid);
  assertCounts(groups);
  const stats = readStats();
  return { grid, groups, estimates: TARGET_CLONES.map((id) => estimateClone(grid, groups, id, stats)) };
}
