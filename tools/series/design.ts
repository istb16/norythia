import { readFileSync } from "node:fs";
import { correctEstimate, curveAt, fnv1a64 } from "../../src/core/irt/correction.ts";
import { rngFor } from "../../src/core/irt/rng.ts";
import { SERIES_FORM_RULE_VERSION, formModels, formSlots } from "../../src/core/series/form.ts";
import { formParamsDigest, seriesTablesHash, type SeriesTable } from "../../src/core/series/hash.ts";
import { repairCurves, summarizeNode, toForm, type FormRepairs } from "../correction/generate.ts";
import { covers, reliability, reliabilityBatchSe } from "../correction/validate.ts";
import { chooseStep, evaluateStep, type Criteria, type FixedRow, type MarginalRow, type Outcome, type StepVerdict } from "./criteria.ts";
import { checkD1, checkD2, d2Rows, readDifficulties, readQMatrix, readWeights, type CalibratedItem, type QRow, type Weights } from "./dataset.ts";
import { modelDifficulties, type Difficulties } from "./difficulty.ts";
import { PREREG_COMMIT } from "./lock.ts";
import { frozenFilesHash } from "./prereg.ts";
import { checkD3, fitReml, naiveAnovaTau2, roundComponent, table8Data, tauUpperBound } from "./reml.ts";
import { CAP_SCENARIO, CORRECTION, CRITERIA, FORM, METHOD_VERSION, PREDICTION, SEEDS, SOURCE, VALIDATION } from "./rule.ts";
import { makeSetup, type Components, type ErrorKind, type Scene, type SimSetup } from "./simulate.ts";
import { runTasks, type SimTask } from "./tasks.ts";

/**
 * `npm run sim:series` (#13): D1–D3, the REML fit, every ladder step with its
 * correction table and validation, the report-only scenarios, and the design
 * record `tools/series/design-record.json`. The constants come from the
 * frozen `rule.ts`; the options exist only for the tests (small runs, the
 * miss path and broken inputs).
 */
export const RECORD_URL = new URL("./design-record.json", import.meta.url);

/** Decimals of the numbers in the record. */
export const RECORD_DECIMALS = 6;
/** Largest difference allowed between a committed and a recomputed number of the record. */
export const CHECK_TOLERANCE = 2e-6;

/** Replications per table task and per session task. */
const TABLE_CHUNK = 500;
export const SESSION_CHUNK = 5000;

/** The scenes of the validation and the report-only runs (the salt's scene names). */
export const VARIANTS: readonly { key: "noError" | "altItemSd" | "correlated" | "tauUpper"; error: ErrorKind }[] = [
  { key: "noError", error: "none" },
  { key: "altItemSd", error: "alt" },
  { key: "correlated", error: "correlated" },
  { key: "tauUpper", error: "tau-upper" },
];

export interface DesignOptions {
  workers?: number;
  ladder?: readonly number[];
  tableReplications?: number;
  fixedReplications?: number;
  fixedTheta?: readonly number[];
  marginalReplications?: number;
  batches?: number;
  capReplications?: number;
  /** Replications per session task (default `SESSION_CHUNK`); the record does not depend on it. */
  sessionChunk?: number;
  /** Replaces the fitted components (the miss-path test inflates τ). */
  components?: Partial<Components>;
  criteria?: Criteria;
  /** Replaces the ds-008 tables (the D-condition tests). */
  inputs?: { items?: CalibratedItem[]; qMatrix?: Map<number, QRow>; weights?: Record<"lltm" | "lltm_e", Weights> };
}

export interface CapRow {
  share: number;
  unanswered: number;
  theta: number;
  bias: number;
  coverage: number;
}

export interface StepRecord {
  k: number;
  items: number;
  formDigest: string;
  tablesHash: string;
  repairs: FormRepairs;
  marginal: MarginalRow;
  fixed: FixedRow[];
  /** Report only: the largest coverage at an interior θ, against #38's cap 0.995. */
  maxInteriorCoverage: number;
  variants: Record<(typeof VARIANTS)[number]["key"], { reliability: number; reliabilitySe: number; rmse: number }>;
  cap: CapRow[];
  conditions: StepVerdict["conditions"];
  pass: boolean;
  narrowPass: boolean;
}

export interface DesignRecord {
  methodVersion: string;
  formRuleVersion: string;
  prereg: { commit: string; hash: string };
  outcome: Outcome["outcome"];
  chosenK: number | null;
  narrowPass: boolean;
  seeds: { table: number; validation: number; bank: number };
  counts: {
    tableReplications: number;
    nodes: number;
    fixedReplications: number;
    fixedTheta: number[];
    marginalReplications: number;
    batches: number;
    capReplications: number;
    ladder: number[];
  };
  checks: { d1: string[]; d2MaxDifference: number };
  difficulties: {
    cycle: number[];
    models: { model: number; row: string; bLogit: number; se: number; a: number; b: number; c: number }[];
    rows: { row: string; se: number; models: number[] }[];
    rmsSe: number;
    meanSe: number;
    sdRelSe: number;
  };
  reml: {
    tau: number;
    sigmaW: number;
    logLik: number;
    gridMax: number;
    tauAtZero: boolean;
    tauUpper: number;
    tauUpperAtBound: boolean;
    /** Report only: τ from a one-way ANOVA with 10 between-model df on the OLS residuals. */
    naiveTau: number;
    /** The refitted β as easiness (−β), next to the published weights. */
    refitEasiness: Record<string, number>;
    published: Record<string, number>;
  };
  components: Components;
  pathDigest: string;
  steps: StepRecord[];
  /** The chosen step's table; null when the outcome is "missed". */
  table: (SeriesTable & { k: number; method: { seed: number; replications: number; tail: number }; tablesHash: string }) | null;
}

export interface DesignBuild {
  record: DesignRecord;
  /** Simulation time in seconds. */
  seconds: number;
}

const mean = (xs: ArrayLike<number>) => {
  let s = 0;
  for (let i = 0; i < xs.length; i++) s += xs[i] ?? NaN;
  return s / xs.length;
};
const sd = (xs: ArrayLike<number>) => {
  const m = mean(xs);
  let s = 0;
  for (let i = 0; i < xs.length; i++) s += ((xs[i] ?? NaN) - m) ** 2;
  return xs.length > 1 ? Math.sqrt(s / (xs.length - 1)) : NaN;
};
function median(xs: readonly number[]): number {
  const s = Float64Array.from(xs).sort();
  const mid = Math.floor(s.length / 2);
  return s.length === 0 ? NaN : s.length % 2 === 1 ? (s[mid] ?? NaN) : ((s[mid - 1] ?? NaN) + (s[mid] ?? NaN)) / 2;
}

/** Sessions at a fixed θ, scored with `table`. */
export function summarizeFixed(theta: number, eaps: Float64Array, table: SeriesTable): FixedRow {
  const outcomes = Array.from(eaps, (eap) => correctEstimate(eap, table, table.theta));
  const errors = outcomes.map((o) => o.theta.value - theta);
  const finite = outcomes.filter((o) => o.lo.bound === null && o.hi.bound === null);
  const share = (test: (o: (typeof outcomes)[number]) => boolean) => outcomes.filter(test).length / outcomes.length;
  return {
    theta,
    n: eaps.length,
    coverage: share((o) => covers(o, theta)),
    bias: mean(errors),
    medianBias: median(errors),
    rmse: Math.sqrt(mean(errors.map((e) => e * e))),
    eapBias: mean(eaps) - theta,
    eapMean: mean(eaps),
    eapSd: sd(eaps),
    tableMean: table.theta.includes(theta) ? curveAt(table.mean, table.theta, theta) : null,
    openLower: share((o) => o.lo.bound === "atOrBelow"),
    openUpper: share((o) => o.hi.bound === "atOrAbove"),
    flagged: share((o) => o.theta.bound !== null),
    finite: finite.length / outcomes.length,
    meanWidth: finite.length > 0 ? mean(finite.map((o) => o.hi.value - o.lo.value)) : null,
  };
}

/** Sessions with drawn θ, scored with `table`. */
export function summarizeMarginal(theta: Float64Array, eaps: Float64Array, table: SeriesTable, batches: number): MarginalRow {
  const outcomes = Array.from(eaps, (eap) => correctEstimate(eap, table, table.theta));
  const t = Array.from(theta);
  const shown = outcomes.map((o) => o.theta.value);
  const e = Array.from(eaps);
  const corrected = reliability(t, shown);
  const raw = reliability(t, e);
  return {
    n: t.length,
    reliability: corrected.errorVariance,
    reliabilitySe: reliabilityBatchSe(t, shown, batches),
    squaredCorrelation: corrected.squaredCorrelation,
    rmse: Math.sqrt(mean(shown.map((x, i) => (x - (t[i] ?? NaN)) ** 2))),
    eapReliability: raw.errorVariance,
    eapSquaredCorrelation: raw.squaredCorrelation,
    eapRmse: Math.sqrt(mean(e.map((x, i) => (x - (t[i] ?? NaN)) ** 2))),
    coverage: outcomes.filter((o, i) => covers(o, t[i] ?? NaN)).length / outcomes.length,
  };
}

/** The share of unanswered items of the cap scenario, rounded up to whole items. */
export function unansweredItems(share: number, n: number): number {
  return Math.ceil(share * n - 1e-9);
}

/** Number of seeds in the path fingerprint. */
export const FINGERPRINT_SEED_COUNT = 200;
/** The seeds of the form fingerprint: the ends, 1, and seeds drawn from `SEEDS.TABLE` with salts apart from the tables'. */
export function fingerprintSeeds(): number[] {
  const drawn = Array.from({ length: FINGERPRINT_SEED_COUNT - 3 }, (_, i) => Math.floor(rngFor(SEEDS.TABLE, `fingerprint:${i}`)() * 4294967296));
  return [0, 1, 4294967295, ...drawn];
}

/** Digest of the forms (model and bank index per position) of every fingerprint seed at every ladder step. */
export function pathDigest(cycle: readonly number[], ladder: readonly number[]): string {
  const forms = ladder.map((k) => fingerprintSeeds().map((seed) => formSlots(seed, cycle, FORM.BANK_PER_MODEL, k).map((s) => `${s.model}.${s.slot}`).join(" ")));
  return fnv1a64(JSON.stringify(["series-paths-v1", SERIES_FORM_RULE_VERSION, ladder, forms]));
}

/**
 * Rounds every non-integer number of `x` to `RECORD_DECIMALS`, and stores a
 * number that is not finite as null: JSON writes NaN and ±∞ as null, so the
 * record holds what a recomputation compares against.
 */
export function roundDeep<T>(x: T): T {
  const scale = 10 ** RECORD_DECIMALS;
  const walk = (v: unknown): unknown => {
    if (typeof v === "number") return !Number.isFinite(v) ? null : Number.isInteger(v) ? v : Math.round(v * scale) / scale;
    if (Array.isArray(v)) return v.map(walk);
    if (v !== null && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([key, y]) => [key, walk(y)]));
    return v;
  };
  return walk(x) as T;
}

function difficultiesRecord(d: Difficulties): DesignRecord["difficulties"] {
  return {
    cycle: d.cycle,
    models: d.models.map((m) => ({ model: m.model, row: m.row, bLogit: m.bLogit, se: m.se, ...m.params })),
    rows: d.rows,
    rmsSe: d.rmsSe,
    meanSe: d.meanSe,
    sdRelSe: d.sdRelSe,
  };
}

export async function buildDesign(options: DesignOptions = {}): Promise<DesignBuild> {
  const items = options.inputs?.items ?? readDifficulties();
  const qMatrix = options.inputs?.qMatrix ?? readQMatrix();
  const weights = options.inputs?.weights ?? readWeights();
  const criteria = options.criteria ?? CRITERIA;
  const ladder = [...(options.ladder ?? FORM.LADDER)];

  // D1–D3: any problem stops the tool before anything is simulated or written.
  const d1 = checkD1(items, qMatrix);
  if (d1.length > 0) throw new Error(`D1 fails: ${d1.join("; ")}`);
  const d2 = d2Rows(items, qMatrix, weights);
  const d2Problems = checkD2(d2);
  if (d2Problems.length > 0) throw new Error(`D2 fails: ${d2Problems.join("; ")}`);
  const data = table8Data(items, qMatrix);
  const fit = fitReml(data);
  const d3 = checkD3(data, fit);
  if (d3.problems.length > 0) throw new Error(`D3 fails: ${d3.problems.join("; ")}`);
  const upper = tauUpperBound(data, fit);

  const difficulties = modelDifficulties(items, qMatrix);
  const components: Components = {
    tau: roundComponent(fit.tau),
    sigmaW: roundComponent(fit.sigmaW),
    tauUpper: roundComponent(upper.tau),
    altSd: PREDICTION.ALT_ITEM_SD,
    ...options.components,
  };
  const setup: SimSetup = makeSetup(difficulties, components);
  const nodes = setup.nodes;

  const tableReplications = options.tableReplications ?? CORRECTION.REPLICATIONS;
  const fixedReplications = options.fixedReplications ?? VALIDATION.FIXED_REPLICATIONS;
  const fixedTheta = [...(options.fixedTheta ?? VALIDATION.FIXED_THETA)];
  const marginalReplications = options.marginalReplications ?? VALIDATION.MARGINAL_REPLICATIONS;
  const batches = options.batches ?? VALIDATION.BATCHES;
  const capReplications = options.capReplications ?? CAP_SCENARIO.REPLICATIONS;
  const started = performance.now();

  // Phase 1: the tables of every step.
  const tableTasks: SimTask[] = [];
  for (const k of ladder) {
    for (let r0 = 0; r0 < tableReplications; r0 += TABLE_CHUNK) {
      tableTasks.push({ id: tableTasks.length, kind: "table", k, r0, r1: Math.min(tableReplications, r0 + TABLE_CHUNK) });
    }
  }
  const tableReplies = await runTasks(setup, tableTasks, options.workers);
  const tables = new Map<number, { table: SeriesTable; repairs: FormRepairs }>();
  for (const k of ladder) {
    const values = nodes.map(() => new Float64Array(tableReplications));
    tableTasks.forEach((task, i) => {
      if (task.kind !== "table" || task.k !== k) return;
      tableReplies[i]?.arrays.forEach((a, j) => (values[j] as Float64Array).set(a, task.r0));
    });
    const raw = values.map((x, j) => summarizeNode(nodes[j] ?? NaN, x, CORRECTION.TAIL));
    const { repaired, repairs } = repairCurves(`k = ${k}`, raw);
    const form = toForm(11 * k, repaired);
    tables.set(k, { table: { items: form.items, theta: nodes, mean: form.mean, lower: form.lower, upper: form.upper }, repairs });
  }

  // Phase 2: the validation and the report-only scenes.
  type Job = { k: number; key: string; scene: Scene; theta: number | "normal"; replications: number };
  const jobs: Job[] = [];
  for (const k of ladder) {
    const n = 11 * k;
    for (const theta of fixedTheta) {
      jobs.push({ k, key: `fixed:${theta}`, scene: { name: "fixed", error: "independent", unanswered: 0 }, theta, replications: fixedReplications });
    }
    jobs.push({ k, key: "marginal", scene: { name: "marginal", error: "independent", unanswered: 0 }, theta: "normal", replications: marginalReplications });
    for (const v of VARIANTS) {
      jobs.push({ k, key: `variant:${v.key}`, scene: { name: v.error, error: v.error, unanswered: 0 }, theta: "normal", replications: marginalReplications });
    }
    for (const share of CAP_SCENARIO.UNANSWERED_SHARES) {
      for (const theta of CAP_SCENARIO.THETA) {
        jobs.push({
          k,
          key: `cap:${share}:${theta}`,
          scene: { name: `cap-${share}`, error: "independent", unanswered: unansweredItems(share, n) },
          theta,
          replications: capReplications,
        });
      }
    }
  }
  const sessionChunk = options.sessionChunk ?? SESSION_CHUNK;
  const sessionTasks: SimTask[] = [];
  const owner: number[] = [];
  jobs.forEach((job, j) => {
    for (let r0 = 0; r0 < job.replications; r0 += sessionChunk) {
      owner.push(j);
      sessionTasks.push({
        id: sessionTasks.length,
        kind: "sessions",
        k: job.k,
        scene: job.scene,
        theta: job.theta,
        r0,
        r1: Math.min(job.replications, r0 + sessionChunk),
      });
    }
  });
  const sessionReplies = await runTasks(setup, sessionTasks, options.workers);
  const results = jobs.map((job) => ({ theta: new Float64Array(job.replications), eap: new Float64Array(job.replications) }));
  sessionTasks.forEach((task, i) => {
    const res = results[owner[i] ?? -1];
    const reply = sessionReplies[i];
    if (!res || !reply || task.kind !== "sessions") throw new Error("a session task has no result");
    res.theta.set(reply.arrays[0] as Float64Array, task.r0);
    res.eap.set(reply.arrays[1] as Float64Array, task.r0);
  });
  const resultOf = (k: number, key: string) => {
    const j = jobs.findIndex((job) => job.k === k && job.key === key);
    const res = results[j];
    if (!res) throw new Error(`no result for k ${k} ${key}`);
    return res;
  };
  const seconds = (performance.now() - started) / 1000;

  const first = nodes[0] ?? NaN;
  const last = nodes[nodes.length - 1] ?? NaN;
  const steps: StepRecord[] = ladder.map((k) => {
    const { table, repairs } = tables.get(k) as { table: SeriesTable; repairs: FormRepairs };
    const fixed = fixedTheta.map((theta) => summarizeFixed(theta, resultOf(k, `fixed:${theta}`).eap, table));
    const m = resultOf(k, "marginal");
    const marginal = summarizeMarginal(m.theta, m.eap, table, batches);
    const verdict = evaluateStep({ k, fixed, marginal }, { first, last }, criteria);
    const variants = Object.fromEntries(
      VARIANTS.map((v) => {
        const r = resultOf(k, `variant:${v.key}`);
        const row = summarizeMarginal(r.theta, r.eap, table, batches);
        return [v.key, { reliability: row.reliability, reliabilitySe: row.reliabilitySe, rmse: row.rmse }];
      }),
    ) as StepRecord["variants"];
    const cap = CAP_SCENARIO.UNANSWERED_SHARES.flatMap((share) =>
      CAP_SCENARIO.THETA.map((theta) => {
        const row = summarizeFixed(theta, resultOf(k, `cap:${share}:${theta}`).eap, table);
        return { share, unanswered: unansweredItems(share, 11 * k), theta, bias: row.bias, coverage: row.coverage };
      }),
    );
    const params = formModels(difficulties.cycle, k).map((model) => difficulties.models.find((x) => x.model === model)?.params ?? { a: NaN, b: NaN, c: NaN });
    return {
      k,
      items: 11 * k,
      formDigest: formParamsDigest(params),
      tablesHash: seriesTablesHash({ seed: SEEDS.TABLE, replications: tableReplications, tail: CORRECTION.TAIL }, table),
      repairs,
      marginal,
      fixed,
      maxInteriorCoverage: Math.max(...fixed.filter((r) => r.theta !== first && r.theta !== last).map((r) => r.coverage)),
      variants,
      cap,
      conditions: verdict.conditions,
      pass: verdict.pass,
      narrowPass: verdict.narrowPass,
    };
  });
  const chosen = chooseStep(steps.map((s) => ({ k: s.k, conditions: s.conditions, pass: s.pass, narrowPass: s.narrowPass })));
  const method = { seed: SEEDS.TABLE, replications: tableReplications, tail: CORRECTION.TAIL };
  const chosenTable = chosen.k === null ? null : tables.get(chosen.k)?.table;

  const easiness = (beta: readonly number[]) =>
    Object.fromEntries(["constant", "AOS", "PS", "CF", "NPCP", "PCP"].map((name, i) => [name, -(beta[i] ?? NaN)]));
  const record: DesignRecord = {
    methodVersion: METHOD_VERSION,
    formRuleVersion: SERIES_FORM_RULE_VERSION,
    prereg: { commit: PREREG_COMMIT, hash: frozenFilesHash() },
    outcome: chosen.outcome,
    chosenK: chosen.k,
    narrowPass: chosen.narrowPass,
    seeds: { table: SEEDS.TABLE, validation: SEEDS.VALIDATION, bank: SEEDS.BANK },
    counts: {
      tableReplications,
      nodes: nodes.length,
      fixedReplications,
      fixedTheta,
      marginalReplications,
      batches,
      capReplications,
      ladder,
    },
    checks: { d1, d2MaxDifference: Math.max(...d2.map((r) => Math.abs(r.difference))) },
    difficulties: difficultiesRecord(difficulties),
    reml: {
      tau: components.tau,
      sigmaW: components.sigmaW,
      logLik: fit.logLik,
      gridMax: d3.gridMax,
      tauAtZero: d3.tauAtZero,
      tauUpper: components.tauUpper,
      tauUpperAtBound: upper.atBound,
      naiveTau: Math.sqrt(naiveAnovaTau2(data)),
      refitEasiness: easiness(fit.beta),
      published: { constant: SOURCE.CONSTANT, AOS: SOURCE.AOS, PS: SOURCE.PS, CF: SOURCE.CF, NPCP: SOURCE.NPCP, PCP: SOURCE.PCP },
    },
    components,
    pathDigest: pathDigest(difficulties.cycle, ladder),
    steps,
    table:
      chosen.k === null || !chosenTable
        ? null
        : { k: chosen.k, ...chosenTable, theta: [...chosenTable.theta], method, tablesHash: seriesTablesHash(method, chosenTable) },
  };
  return { record: roundDeep(record), seconds };
}

/** The committed record, or null when it is missing or not JSON. */
export function readRecord(url: URL = RECORD_URL): unknown {
  try {
    return JSON.parse(readFileSync(url, "utf8")) as unknown;
  } catch {
    return null;
  }
}

/**
 * Differences between a committed record and a recomputation: every string,
 * boolean, null and array length must be equal, every number within
 * `tolerance`. An empty list means no drift.
 */
export function compareRecord(committed: unknown, generated: unknown, tolerance: number = CHECK_TOLERANCE, path = "record"): string[] {
  if (typeof generated === "number" && typeof committed === "number") {
    return Math.abs(committed - generated) <= tolerance ? [] : [`${path}: committed ${committed}, recomputed ${generated}`];
  }
  if (Array.isArray(generated)) {
    if (!Array.isArray(committed)) return [`${path}: committed ${JSON.stringify(committed)} is not a list`];
    if (committed.length !== generated.length) return [`${path}: committed ${committed.length} entries, recomputed ${generated.length}`];
    return generated.flatMap((g, i) => compareRecord(committed[i], g, tolerance, `${path}[${i}]`));
  }
  if (generated !== null && typeof generated === "object") {
    if (committed === null || typeof committed !== "object" || Array.isArray(committed)) {
      return [`${path}: committed ${JSON.stringify(committed)} is not an object`];
    }
    const c = committed as Record<string, unknown>;
    const g = generated as Record<string, unknown>;
    const keys = [...new Set([...Object.keys(c), ...Object.keys(g)])];
    return keys.flatMap((key) => (key in g && key in c ? compareRecord(c[key], g[key], tolerance, `${path}.${key}`) : [`${path}.${key}: present on one side only`]));
  }
  return committed === generated ? [] : [`${path}: committed ${JSON.stringify(committed)}, recomputed ${JSON.stringify(generated)}`];
}
