import { logLikelihood } from "../../src/core/irt/eap.ts";
import { probability } from "../../src/core/irt/model.ts";
import { rngFor } from "../../src/core/irt/rng.ts";
import { cloneMean, GUESSING, readStats, toDifficulty, type StatsRow } from "../items/dataset.ts";
import { modelGrid } from "../norms/calibration.ts";
import { fitMarginal } from "../norms/latent.ts";
import { analysedSample, type Participant } from "./dataset.ts";
import { RULE } from "./rule.ts";
import { SAMPLES, STIMULUS_VALUES, type Sample } from "./schema.ts";
import {
  benjaminiHochberg,
  bootstrap,
  correlation,
  cronbachAlpha,
  disattenuate,
  holmAdjusted,
  mean,
  pearson,
  twoSidedP,
  variance,
  zNeeded,
  type Interval,
} from "./stats.ts";

/**
 * The validation analysis of ds-007 (#49): the pre-registered drift rule of
 * `rule.ts` applied to leave-one-out posterior predictions from ds-001's
 * clone-level 3PL parameters, and the report-only difficulty re-estimate, fit
 * diagnostic, reliability and convergent validity. The method is described in
 * docs/reference/research-notes.md, 「検証調査のデータでの確認（#49）」.
 *
 * Every cut-off comes from `RULE`; this module declares none.
 */

/** The constants of `RULE` as numbers, so that tests can inject other values. */
export type Rule = { readonly [K in keyof typeof RULE]: number };

/** Numerical settings of the report-only analyses (not part of the rule). */
export const SETTINGS: Readonly<Record<"B_MIN" | "B_MAX" | "GOLDEN_TOL" | "BOUND_MARGIN" | "DERIV_STEP" | "BOOT_SEED" | "BOOT_REPS", number>> = Object.freeze({
  /** Search interval of the difficulty re-estimate. */
  B_MIN: -6,
  B_MAX: 6,
  /** Golden-section tolerance on b. */
  GOLDEN_TOL: 1e-6,
  /** An estimate this close to a bound is marked and gets no SE. */
  BOUND_MARGIN: 1e-3,
  /** Step of the central second difference for the SE of b̂. */
  DERIV_STEP: 1e-3,
  BOOT_SEED: 492026,
  BOOT_REPS: 2000,
});

export interface Params {
  a: number;
  b: number;
  c: number;
}

export interface Prior {
  mean: number;
  sd: number;
}

export const STANDARD_PRIOR: Prior = Object.freeze({ mean: 0, sd: 1 });

// Scoring

export interface PersonTrial {
  itemId: number;
  template: number;
  distractor: "md" | "pd";
  /** 1 only for a recorded correct answer; an empty `accuracy` counts as incorrect. */
  x: 0 | 1;
  /** ds-001 parameters of the clone shown (a = α, b = β/α, c = γ). */
  clone: Params;
  /**
   * The ds-001 `cloneMean` parameters of the same template and distractor type:
   * the bank up to dataVersion 2026.12.01-3. Since #51 the bank differs for the
   * five re-estimated units; this analysis keeps the ds-001 values.
   */
  mean: Params;
}

export interface Person {
  subject: string;
  sample: Sample;
  /** Value of `short_form` / `long_form`. */
  form: string;
  trials: PersonTrial[];
  /** Raven 0/1 score per stimulus; an empty `accuracy` counts as incorrect. */
  raven: Readonly<Record<string, 0 | 1>>;
}

export const score = (accuracy: string): 0 | 1 => (accuracy === "1.0" ? 1 : 0);

export interface ItemParams {
  clone: (itemId: number) => Params;
  mean: (template: number, distractor: "md" | "pd") => Params;
}

/** Clone-level and clone-mean parameters from ds-001 `stats.csv`. */
export function itemParams(rows: readonly StatsRow[] = readStats()): ItemParams {
  const byId = new Map(rows.map((r) => [r.itemId, r]));
  const means = new Map<string, Params>();
  return {
    clone: (itemId) => {
      const r = byId.get(itemId);
      if (!r) throw new Error(`item ${itemId} not in ds-001`);
      return { a: r.alpha, b: toDifficulty(r.alpha, r.beta), c: r.gamma };
    },
    mean: (template, distractor) => {
      const key = `${template}-${distractor}`;
      let p = means.get(key);
      if (!p) {
        const m = cloneMean(template, distractor, [...rows]);
        p = { a: m.a, b: m.b, c: GUESSING };
        means.set(key, p);
      }
      return p;
    },
  };
}

/** One analysed participant, scored. */
export function toPerson(p: Participant, params: ItemParams): Person {
  const forms = new Set(p.mars.map((t) => t.form));
  if (forms.size !== 1) throw new Error(`${p.subject}: not exactly one form`);
  const raven: Record<string, 0 | 1> = {};
  for (const t of p.rpm) {
    if (t.stimulus in raven) throw new Error(`${p.subject}: Raven stimulus ${t.stimulus} twice`);
    raven[t.stimulus] = score(t.accuracy);
  }
  return {
    subject: p.subject,
    sample: p.sample,
    form: [...forms][0] as string,
    trials: [...p.mars]
      .sort((x, y) => x.trial - y.trial)
      .map((t) => ({
        itemId: t.itemId,
        template: t.template,
        distractor: t.distractor,
        x: score(t.accuracy),
        clone: params.clone(t.itemId),
        mean: params.mean(t.template, t.distractor),
      })),
    raven,
  };
}

/** The analysed participants of both samples, scored. */
export function loadPersons(params: ItemParams = itemParams()): Record<Sample, Person[]> {
  return Object.fromEntries(SAMPLES.map((s) => [s, analysedSample(s).map((p) => toPerson(p, params))])) as Record<
    Sample,
    Person[]
  >;
}

// Ability and prediction

function trialLogLik(grid: readonly number[], t: PersonTrial): number[] {
  return logLikelihood(grid, [{ itemId: String(t.itemId), ...t.clone, correct: t.x === 1 }]);
}

/** Per-trial log-likelihoods of a person on the grid and their sum. */
export interface PersonLik {
  person: Person;
  trials: number[][];
  total: number[];
}

export function personLik(grid: readonly number[], person: Person): PersonLik {
  const trials = person.trials.map((t) => trialLogLik(grid, t));
  const total = grid.map((_, k) => trials.reduce((s, l) => s + (l[k] as number), 0));
  return { person, trials, total };
}

/**
 * Log-likelihood of the person's trials other than trial `j`, summed directly.
 * Subtracting trial j from the total would leave rounding that depends on the
 * answer to j, which can then order tied persons by that answer.
 */
export function leaveOneOut(lik: PersonLik, j: number): number[] {
  if (!lik.trials[j]) throw new Error(`no trial ${j}`);
  return lik.total.map((_, k) => lik.trials.reduce((s, l, i) => (i === j ? s : s + (l[k] as number)), 0));
}

/** Normalised weights ∝ exp(logLik(θₖ)) · φ((θₖ − mean)/sd) on the grid. */
export function posteriorWeights(grid: readonly number[], logLik: readonly number[], mean: number, sd: number): number[] {
  const logW = grid.map((theta, k) => {
    const z = (theta - mean) / sd;
    return (logLik[k] as number) - 0.5 * z * z;
  });
  const peak = Math.max(...logW);
  const w = logW.map((l) => Math.exp(l - peak));
  const total = w.reduce((s, x) => s + x, 0);
  return w.map((x) => x / total);
}

/** Σₖ wₖ · P(θₖ) under the given 3PL parameters. */
export function predict(grid: readonly number[], weights: readonly number[], p: Params): number {
  let s = 0;
  for (let k = 0; k < grid.length; k++) s += (weights[k] as number) * probability(grid[k] as number, p.a, p.b, p.c);
  return s;
}

export interface Eap {
  theta: number;
  psd: number;
}

export function eapOf(grid: readonly number[], weights: readonly number[]): Eap {
  let m = 0;
  for (let k = 0; k < grid.length; k++) m += (weights[k] as number) * (grid[k] as number);
  let v = 0;
  for (let k = 0; k < grid.length; k++) v += (weights[k] as number) * ((grid[k] as number) - m) ** 2;
  return { theta: m, psd: Math.sqrt(v) };
}

export interface PredictedTrial {
  subject: string;
  sample: Sample;
  form: string;
  itemId: number;
  template: number;
  distractor: "md" | "pd";
  x: 0 | 1;
  /** Leave-one-out prediction with clone-level parameters. */
  p: number;
  /** The same weights with the ds-001 `cloneMean` parameters (approximation term only; the bank up to dataVersion 2026.12.01-3). */
  pMean: number;
  /** Leave-one-out EAP (fit diagnostic only). */
  eapLoo: number;
  alpha: number;
}

/** Leave-one-out posterior-predictive probabilities for every trial of `persons` under `prior`. */
export function predictTrials(grid: readonly number[], persons: readonly Person[], prior: Prior): PredictedTrial[] {
  const out: PredictedTrial[] = [];
  for (const person of persons) {
    const lik = personLik(grid, person);
    person.trials.forEach((t, j) => {
      const w = posteriorWeights(grid, leaveOneOut(lik, j), prior.mean, prior.sd);
      out.push({
        subject: person.subject,
        sample: person.sample,
        form: person.form,
        itemId: t.itemId,
        template: t.template,
        distractor: t.distractor,
        x: t.x,
        p: predict(grid, w, t.clone),
        pMean: predict(grid, w, t.mean),
        eapLoo: eapOf(grid, w).theta,
        alpha: t.clone.a,
      });
    });
  }
  return out;
}

/** N(μ̂, σ̂²) of a sample by marginal maximum likelihood on the analysed persons. */
export function fitPrior(grid: readonly number[], persons: readonly Person[]): Prior {
  const fit = fitMarginal(
    persons.map((p) => personLik(grid, p).total),
    grid,
  );
  return { mean: fit.mean, sd: fit.sd };
}

// The drift statistic and the pre-registered flag

export interface UnitStat {
  id: string;
  n: number;
  O: number;
  E: number;
  /** O − E. */
  D: number;
  z: number;
  /** Two-sided p of z. */
  p: number;
  /** √Σp(1−p) / n, the SE of D. */
  se: number;
}

/** O, E, D, z and p over the person-trials of one unit. */
export function residualStat(id: string, rows: readonly { x: number; p: number }[]): UnitStat {
  const n = rows.length;
  if (n === 0) throw new Error(`unit ${id}: no trials`);
  let sx = 0;
  let sp = 0;
  let sv = 0;
  for (const r of rows) {
    sx += r.x;
    sp += r.p;
    sv += r.p * (1 - r.p);
  }
  const z = sv > 0 ? (sx - sp) / Math.sqrt(sv) : 0;
  return { id, n, O: sx / n, E: sp / n, D: (sx - sp) / n, z, p: twoSidedP(z), se: Math.sqrt(sv) / n };
}

export const LABEL_DRIFT = "ずれが大きい";
export const LABEL_UNDECIDED = "判断できない";
export const LABEL_UNTESTED = "検定しない";
export const LABEL_APPROXIMATION = "clone の平均による近似の差が大きい";
/** The pre-registered wording of the second reading, with the rule's size. */
export const labelSmall = (rule: Rule = RULE): string => `${rule.EFFECT_MIN.toFixed(2)} 未満と確かめられた`;

export interface FlaggedUnit extends UnitStat {
  tested: boolean;
  /** Rejected by Benjamini–Hochberg within the family. */
  rejected: boolean;
  /** |D| ≥ EFFECT_MIN and rejected. */
  flagged: boolean;
  label: string;
  /** "harder" when fewer answered correctly than predicted. */
  direction: "harder" | "easier" | "none";
  /** Report only. */
  holm: number;
  ciLo: number;
  ciHi: number;
  /** Smallest |D| rejectable at k = 1 with this unit's SE (report only). */
  minRejectable: number;
}

export interface FamilyResult {
  units: FlaggedUnit[];
  /** Tested units. */
  m: number;
  /** Final number of BH rejections. */
  k: number;
}

/** The pre-registered rule over one family's units; BH runs over this family's tested units only. */
export function flagUnits(units: readonly UnitStat[], rule: Rule = RULE): FamilyResult {
  const tested = units.filter((u) => u.n >= rule.MIN_RESPONSES);
  const m = tested.length;
  const bh = benjaminiHochberg(
    tested.map((u) => u.p),
    rule.FDR_Q,
  );
  const holm = holmAdjusted(tested.map((u) => u.p));
  const index = new Map(tested.map((u, i) => [u, i]));
  const result = units.map((u): FlaggedUnit => {
    const i = index.get(u);
    const ciLo = u.D - rule.CI_Z * u.se;
    const ciHi = u.D + rule.CI_Z * u.se;
    const direction = u.D < 0 ? "harder" : u.D > 0 ? "easier" : "none";
    if (i === undefined) {
      return { ...u, tested: false, rejected: false, flagged: false, label: LABEL_UNTESTED, direction, holm: NaN, ciLo, ciHi, minRejectable: NaN };
    }
    const rejected = bh.rejected[i] as boolean;
    const flagged = rejected && Math.abs(u.D) >= rule.EFFECT_MIN;
    const small = ciLo > -rule.EFFECT_MIN && ciHi < rule.EFFECT_MIN;
    return {
      ...u,
      tested: true,
      rejected,
      flagged,
      label: flagged ? LABEL_DRIFT : small ? labelSmall(rule) : LABEL_UNDECIDED,
      direction,
      holm: holm[i] as number,
      ciLo,
      ciHi,
      minRejectable: zNeeded(m, rule.FDR_Q, 1) * u.se,
    };
  });
  return { units: result, m, k: bh.k };
}

function byNumericId(key: (id: string) => number[]) {
  return (x: { id: string }, y: { id: string }) => {
    const [a, b] = [key(x.id), key(y.id)];
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      const d = (a[i] ?? 0) - (b[i] ?? 0);
      if (d !== 0) return d;
    }
    return 0;
  };
}

function groupBy<T>(rows: readonly T[], key: (r: T) => string): Map<string, T[]> {
  const out = new Map<string, T[]>();
  for (const r of rows) out.set(key(r), [...(out.get(key(r)) ?? []), r]);
  return out;
}

export const familyAKey = (t: { itemId: number }): string => String(t.itemId);
export const familyBKey = (t: { template: number; distractor: string }): string => `${t.template}-${t.distractor}`;
const familyAOrder = byNumericId((id) => [Number(id)]);
const familyBOrder = byNumericId((id) => {
  const [template = "", type = ""] = id.split("-");
  return [Number(template), type === "md" ? 0 : 1];
});

/** Family A: one unit per `item_id`, pooled over forms and samples. */
export function familyAStats(trials: readonly PredictedTrial[]): UnitStat[] {
  return [...groupBy(trials, familyAKey)].map(([id, rows]) => residualStat(id, rows)).sort(familyAOrder);
}

export interface FamilyBStat extends UnitStat {
  /** Mean prediction with the ds-001 `cloneMean` parameters (the bank up to dataVersion 2026.12.01-3) and the same weights. */
  EMean: number;
  /** A_B = E_clone − E_mean (report only). */
  A: number;
  /** O − E_mean = D_B + A_B. */
  DMean: number;
}

/** Family B: one unit per template × distractor, pooling the clone-level residuals of its clones. */
export function familyBStats(trials: readonly PredictedTrial[]): FamilyBStat[] {
  return [...groupBy(trials, familyBKey)]
    .map(([id, rows]) => {
      const s = residualStat(id, rows);
      const EMean = mean(rows.map((r) => r.pMean));
      return { ...s, EMean, A: s.E - EMean, DMean: s.O - EMean };
    })
    .sort(familyBOrder);
}

export interface FamilyBResult extends FamilyResult {
  units: (FlaggedUnit & FamilyBStat & { approximation: boolean })[];
}

/** Family B's flag (on D_B) and the separate approximation label (|A_B| ≥ EFFECT_MIN). */
export function flagFamilyB(stats: readonly FamilyBStat[], rule: Rule = RULE): FamilyBResult {
  const flagged = flagUnits(stats, rule);
  return {
    ...flagged,
    units: flagged.units.map((u, i) => {
      const s = stats[i] as FamilyBStat;
      return { ...s, ...u, approximation: Math.abs(s.A) >= rule.EFFECT_MIN };
    }),
  };
}

// Difficulty re-estimate (report only)

export interface ReestimateRow {
  id: string;
  n: number;
  a: number;
  b: number;
  bHat: number;
  /** b̂ − b. */
  delta: number;
  /** Null when b̂ is at a bound. */
  se: number | null;
  atBound: boolean;
}

export interface ReestimateTarget {
  /** Leave-one-out weights of each person who took the item, and the answer. */
  rows: { weights: number[]; x: 0 | 1 }[];
  params: Params;
}

function marginalLogLik(grid: readonly number[], target: ReestimateTarget, b: number): number {
  const { a, c } = target.params;
  const p = grid.map((theta) => probability(theta, a, b, c));
  let s = 0;
  for (const r of target.rows) {
    let m = 0;
    for (let k = 0; k < grid.length; k++) {
      const pk = p[k] as number;
      m += (r.weights[k] as number) * (r.x === 1 ? pk : 1 - pk);
    }
    s += Math.log(m);
  }
  return s;
}

/** Maximises the marginal likelihood over b with a and c held, by golden section. */
export function reestimateDifficulty(
  grid: readonly number[],
  id: string,
  target: ReestimateTarget,
  settings = SETTINGS,
): ReestimateRow {
  const f = (b: number) => marginalLogLik(grid, target, b);
  const ratio = (Math.sqrt(5) - 1) / 2;
  let [lo, hi] = [settings.B_MIN, settings.B_MAX];
  let x1 = hi - ratio * (hi - lo);
  let x2 = lo + ratio * (hi - lo);
  let [f1, f2] = [f(x1), f(x2)];
  while (hi - lo > settings.GOLDEN_TOL) {
    if (f1 >= f2) {
      hi = x2;
      [x2, f2] = [x1, f1];
      x1 = hi - ratio * (hi - lo);
      f1 = f(x1);
    } else {
      lo = x1;
      [x1, f1] = [x2, f2];
      x2 = lo + ratio * (hi - lo);
      f2 = f(x2);
    }
  }
  const bHat = (lo + hi) / 2;
  const atBound = bHat - settings.B_MIN < settings.BOUND_MARGIN || settings.B_MAX - bHat < settings.BOUND_MARGIN;
  let se: number | null = null;
  if (!atBound) {
    const h = settings.DERIV_STEP;
    const second = (f(bHat + h) - 2 * f(bHat) + f(bHat - h)) / (h * h);
    se = second < 0 ? 1 / Math.sqrt(-second) : null;
  }
  const { a, b } = target.params;
  return { id, n: target.rows.length, a, b, bHat, delta: bHat - b, se, atBound };
}

/** The re-estimate targets of every item in `persons`, with leave-one-out weights under each person's prior. */
export function reestimateTargets(
  grid: readonly number[],
  persons: readonly Person[],
  priorOf: (p: Person) => Prior,
  only: (id: string) => boolean = () => true,
): Map<string, ReestimateTarget> {
  const out = new Map<string, ReestimateTarget>();
  for (const person of persons) {
    const lik = personLik(grid, person);
    const prior = priorOf(person);
    person.trials.forEach((t, j) => {
      const id = familyAKey(t);
      if (!only(id)) return;
      const target = out.get(id) ?? { rows: [], params: t.clone };
      target.rows.push({ weights: posteriorWeights(grid, leaveOneOut(lik, j), prior.mean, prior.sd), x: t.x });
      out.set(id, target);
    });
  }
  return out;
}

export interface ReestimateSummary {
  rows: ReestimateRow[];
  /** Summaries over the items not at a bound. */
  used: number;
  atBound: number;
  /** Correlation of b̂ with b. */
  r: number;
  rmsd: number;
  meanDelta: number;
}

export function reestimateAll(grid: readonly number[], targets: Map<string, ReestimateTarget>): ReestimateSummary {
  const rows = [...targets]
    .map(([id, t]) => reestimateDifficulty(grid, id, t))
    .sort(familyAOrder);
  const used = rows.filter((r) => !r.atBound);
  const deltas = used.map((r) => r.delta);
  return {
    rows,
    used: used.length,
    atBound: rows.length - used.length,
    r: pearson(
      used.map((r) => r.bHat),
      used.map((r) => r.b),
    ),
    rmsd: Math.sqrt(mean(deltas.map((d) => d * d))),
    meanDelta: mean(deltas),
  };
}

// Ability-dependent fit diagnostic (report only)

export const TERTILES = 3;

export interface FitUnit {
  id: string;
  n: number;
  /** Observed − predicted per leave-one-out EAP tertile, lowest first. */
  residuals: number[];
  /** Top minus bottom tertile. */
  gap: number;
  alpha: number;
}

export interface FitDiagnostic {
  units: FitUnit[];
  /** Observed − predicted per tertile, pooled over the units' person-trials. */
  pooled: number[];
  pooledGap: number;
  /** Correlation of the unit gaps with ds-001's α (description only). */
  gapAlphaR: number;
}

/** Residual per tertile of the leave-one-out EAP among the respondents of each unit. */
export function fitDiagnostic(trials: readonly PredictedTrial[], key: (t: PredictedTrial) => string = familyAKey): FitDiagnostic {
  const pooledSum = new Array<number>(TERTILES).fill(0);
  const pooledN = new Array<number>(TERTILES).fill(0);
  const units: FitUnit[] = [];
  for (const [id, rows] of groupBy(trials, key)) {
    const sorted = [...rows].sort((x, y) => x.eapLoo - y.eapLoo);
    const sum = new Array<number>(TERTILES).fill(0);
    const count = new Array<number>(TERTILES).fill(0);
    sorted.forEach((r, rank) => {
      const t = Math.floor((TERTILES * rank) / sorted.length);
      sum[t] = (sum[t] as number) + r.x - r.p;
      count[t] = (count[t] as number) + 1;
    });
    const residuals = sum.map((s, t) => s / Math.max(1, count[t] as number));
    sum.forEach((s, t) => {
      pooledSum[t] = (pooledSum[t] as number) + s;
      pooledN[t] = (pooledN[t] as number) + (count[t] as number);
    });
    units.push({
      id,
      n: rows.length,
      residuals,
      gap: (residuals[TERTILES - 1] as number) - (residuals[0] as number),
      alpha: (rows[0] as PredictedTrial).alpha,
    });
  }
  units.sort(familyAOrder);
  const pooled = pooledSum.map((s, t) => s / Math.max(1, pooledN[t] as number));
  return {
    units,
    pooled,
    pooledGap: (pooled[TERTILES - 1] as number) - (pooled[0] as number),
    gapAlphaR:
      units.length > 2 && variance(units.map((u) => u.alpha)) > 0 && variance(units.map((u) => u.gap)) > 0
        ? pearson(
            units.map((u) => u.gap),
            units.map((u) => u.alpha),
          )
        : NaN,
  };
}

// Reliability per form (report only)

/** Every person of the form has the same set of `item_id`. */
export function sameItemSet(persons: readonly Person[]): boolean {
  const key = (p: Person) => p.trials.map((t) => t.itemId).sort((x, y) => x - y).join(",");
  return persons.every((p) => key(p) === key(persons[0] as Person));
}

export interface ScoreMatrix {
  /** "item" when every person has the same items, else "template". */
  path: "item" | "template";
  columns: string[];
  scores: number[][];
}

/** The 0/1 score matrix of a form, by `item_id`, or by template when clones differ within the form. */
export function scoreMatrix(persons: readonly Person[]): ScoreMatrix {
  const path = sameItemSet(persons) ? "item" : "template";
  const col = (t: PersonTrial) => (path === "item" ? String(t.itemId) : String(t.template));
  const columns = [...new Set(persons.flatMap((p) => p.trials.map(col)))].sort((x, y) => Number(x) - Number(y));
  const scores = persons.map((p) => {
    const row = new Map<string, number>();
    for (const t of p.trials) {
      if (row.has(col(t))) throw new Error(`${p.subject}: column ${col(t)} twice`);
      row.set(col(t), t.x);
    }
    if (row.size !== columns.length) throw new Error(`${p.subject}: missing columns in the ${path} matrix`);
    return columns.map((c) => row.get(c) as number);
  });
  return { path, columns, scores };
}

/** Var(θ̂) / (Var(θ̂) + mean(PSD²)). */
export function empiricalReliability(eaps: readonly Eap[]): number {
  const v = variance(eaps.map((e) => e.theta));
  return v / (v + mean(eaps.map((e) => e.psd * e.psd)));
}

export function bootReps(name: string, n: number, statistic: (idx: readonly number[]) => number, reps: number): Interval {
  return bootstrap(n, statistic, { reps, rngFor: (r) => rngFor(SETTINGS.BOOT_SEED, `boot:${name}:${r}`) });
}

export interface FormReliability {
  name: string;
  sample: Sample;
  form: string;
  persons: number;
  items: number;
  path: "item" | "template";
  alpha: Interval;
  /** Under the sample's fitted prior. */
  empirical: Interval;
  /** Under N(0, 1). */
  empiricalStandard: number;
}

/** Full-response EAPs of `persons` under `prior`. */
export function eaps(grid: readonly number[], persons: readonly Person[], prior: Prior): Eap[] {
  return persons.map((p) => eapOf(grid, posteriorWeights(grid, personLik(grid, p).total, prior.mean, prior.sd)));
}

export function formReliability(
  grid: readonly number[],
  name: string,
  persons: readonly Person[],
  prior: Prior,
  reps: number = SETTINGS.BOOT_REPS,
): FormReliability {
  const first = persons[0];
  if (!first) throw new Error(`${name}: no persons`);
  const matrix = scoreMatrix(persons);
  const fitted = eaps(grid, persons, prior);
  return {
    name,
    sample: first.sample,
    form: first.form,
    persons: persons.length,
    items: matrix.columns.length,
    path: matrix.path,
    alpha: bootReps(`${name}:alpha`, persons.length, (idx) => cronbachAlpha(idx.map((i) => matrix.scores[i] as number[])), reps),
    empirical: bootReps(`${name}:empirical`, persons.length, (idx) => empiricalReliability(idx.map((i) => fitted[i] as Eap)), reps),
    empiricalStandard: empiricalReliability(eaps(grid, persons, STANDARD_PRIOR)),
  };
}

// Convergent validity (report only)

export const ravenSum = (p: Person): number => STIMULUS_VALUES.reduce((s, k) => s + (p.raven[k] ?? 0), 0);
export const marsSum = (p: Person): number => p.trials.reduce((s, t) => s + t.x, 0);

export function ravenAlpha(persons: readonly Person[]): number {
  return cronbachAlpha(
    persons.map((p) =>
      STIMULUS_VALUES.map((k) => {
        const v = p.raven[k];
        if (v === undefined) throw new Error(`${p.subject}: Raven stimulus ${k} missing`);
        return v;
      }),
    ),
  );
}

export interface Validity {
  name: string;
  persons: number;
  /** Raven sum with the EAP under the sample's fitted prior. */
  rEap: Interval;
  /** Raven sum with the MaRs-IB sum score. */
  rSum: Interval;
  ravenAlpha: number;
  /** Indicative only; per form, where the MaRs-IB reliabilities are defined. */
  disattenuatedEap: number | null;
  disattenuatedSum: number | null;
}

export function validity(
  grid: readonly number[],
  name: string,
  persons: readonly Person[],
  prior: Prior,
  reliability?: FormReliability,
): Validity {
  const raven = persons.map(ravenSum);
  const rEap = correlation(
    eaps(grid, persons, prior).map((e) => e.theta),
    raven,
  );
  const rSum = correlation(persons.map(marsSum), raven);
  const alphaR = ravenAlpha(persons);
  return {
    name,
    persons: persons.length,
    rEap,
    rSum,
    ravenAlpha: alphaR,
    disattenuatedEap: reliability ? disattenuate(rEap.estimate, reliability.empirical.estimate, alphaR) : null,
    disattenuatedSum: reliability ? disattenuate(rSum.estimate, reliability.alpha.estimate, alphaR) : null,
  };
}

// The whole analysis on ds-007

export interface Analysis {
  /** Bootstrap replicates actually used for the intervals. */
  bootstrapReps: number;
  grid: number[];
  persons: Record<Sample, Person[]>;
  priors: Record<Sample, Prior>;
  trials: PredictedTrial[];
  familyA: FamilyResult;
  familyB: FamilyBResult;
  reestimate: ReestimateSummary;
  fit: FitDiagnostic;
  reliability: FormReliability[];
  validity: Validity[];
}

export interface AnalysisOptions {
  bootstrapReps?: number;
  rule?: Rule;
}

export function formsOf(persons: readonly Person[]): [string, Person[]][] {
  return [...groupBy(persons, (p) => p.form)].sort(([x], [y]) => Number(x) - Number(y));
}

// Report-only summaries that the report prints so that every number of the notes can be re-run

export interface SampleTotals {
  sample: Sample;
  observed: number;
  expected: number;
}

/** Observed and predicted correct totals per sample. */
export function sampleTotals(trials: readonly PredictedTrial[]): SampleTotals[] {
  return SAMPLES.map((sample) => {
    const rows = trials.filter((t) => t.sample === sample);
    return { sample, observed: rows.reduce((s, t) => s + t.x, 0), expected: rows.reduce((s, t) => s + t.p, 0) };
  });
}

export interface SpreadSummary {
  /** Items with an SE (not at a bound). */
  items: number;
  seMin: number;
  seMax: number;
  seRms: number;
  /** √(RMSD² − RMS(SE)²) over the same items, 0 when the RMSD is within the sampling error. All fields but `items` and `beyond` are NaN when `items` is 0. */
  excess: number;
  /** Items with |Δb| > z · SE. */
  beyond: number;
}

/** The sampling-error part of the Δb spread; `z` is the interval multiplier of the rule. */
export function spreadSummary(re: ReestimateSummary, z: number = RULE.CI_Z): SpreadSummary {
  const used = re.rows.filter((r): r is ReestimateRow & { se: number } => !r.atBound && r.se !== null);
  if (used.length === 0) return { items: 0, seMin: NaN, seMax: NaN, seRms: NaN, excess: NaN, beyond: 0 };
  const ses = used.map((r) => r.se);
  const seRms = Math.sqrt(mean(ses.map((x) => x * x)));
  // Both mean squares run over the same rows (those with an SE), so the subtraction compares like with like.
  const rmsd = Math.sqrt(mean(used.map((r) => r.delta * r.delta)));
  return {
    items: used.length,
    seMin: Math.min(...ses),
    seMax: Math.max(...ses),
    seRms,
    excess: Math.sqrt(Math.max(0, rmsd * rmsd - seRms * seRms)),
    beyond: used.filter((r) => Math.abs(r.delta) > z * r.se).length,
  };
}

/** Family A units that appear in exactly one form, and that form belongs to `sample`; keyed by `item_id`. */
export function singleFormUnits(persons: Record<Sample, readonly Person[]>, sample: Sample): Set<string> {
  const forms = new Map<string, Set<string>>();
  for (const s of SAMPLES) {
    for (const p of persons[s]) {
      for (const t of p.trials) {
        const key = familyAKey(t);
        forms.set(key, (forms.get(key) ?? new Set()).add(`${s}/${p.form}`));
      }
    }
  }
  return new Set([...forms].filter(([, f]) => f.size === 1 && [...f][0]?.startsWith(`${sample}/`)).map(([id]) => id));
}

export function analyse(options: AnalysisOptions = {}): Analysis {
  const rule = options.rule ?? RULE;
  const reps = options.bootstrapReps ?? SETTINGS.BOOT_REPS;
  const grid = modelGrid();
  const persons = loadPersons();
  const priors = Object.fromEntries(SAMPLES.map((s) => [s, fitPrior(grid, persons[s])])) as Record<Sample, Prior>;
  const trials = SAMPLES.flatMap((s) => predictTrials(grid, persons[s], priors[s]));
  const all = SAMPLES.flatMap((s) => persons[s]);
  const reliability: FormReliability[] = [];
  const valid: Validity[] = [];
  for (const s of SAMPLES) {
    for (const [form, group] of formsOf(persons[s])) {
      const rel = formReliability(grid, `${s}/${form}`, group, priors[s], reps);
      reliability.push(rel);
      valid.push(validity(grid, `${s}/${form}`, group, priors[s], rel));
    }
    valid.push(validity(grid, s, persons[s], priors[s]));
  }
  return {
    bootstrapReps: reps,
    grid,
    persons,
    priors,
    trials,
    familyA: flagUnits(familyAStats(trials), rule),
    familyB: flagFamilyB(familyBStats(trials), rule),
    reestimate: reestimateAll(
      grid,
      reestimateTargets(grid, all, (p) => priors[p.sample]),
    ),
    fit: fitDiagnostic(trials),
    reliability,
    validity: valid,
  };
}
