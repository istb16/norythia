import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { conditionMet } from "../../src/core/mental-rotation/acceptance.ts";
import type { BlockItem } from "../../src/core/mental-rotation/totals.ts";
import { toJson } from "../items/generate.ts";
import { categoryCount, checkH3, collapseCategories } from "./collapse.ts";
import { checkH1, HardStop, readCommitted, type Checked, type Reader } from "./dataset.ts";
import { curvature, fitEm, makeProblem, offsets, passesH2, PRIOR, toResponses, type Fit, type Shape } from "./estimate.ts";
import { bootstrapP, checkH9, srmsr, sumCdfDistance } from "./fit.ts";
import { figureMargin, type FigureCell } from "./figure-margin.ts";
import { bootstrapSummary, fitNormGroup, logLikRows, round4 } from "./norms.ts";
import { assertPrereg, preregCommit } from "./prereg-check.ts";
import { BOOTSTRAP, CHECK, DATASET, DESIGN, MARGIN, METHOD_VERSION, MODEL, REPORT, SEEDS } from "./rule.ts";
import { runTasks, type GofReply, type Reply, type Setup, type Task } from "./tasks.ts";

/**
 * `npm run gen:mental-rotation:estimate` (#13): H1 on the extract, the
 * sparse-category rule (H3), zero variance (H9), the marginal MAP fit (H2),
 * its Hessian and SEs (H4), the restarts (H5), the norm group (H6) with its
 * bootstrap, the figure margin (H8), the parametric bootstrap of A1/A2, and
 * the report-only values. Writes `tools/mental-rotation/estimates.json`;
 * `gen:mental-rotation` builds the data files from it. A hard stop writes
 * nothing.
 */

export const ESTIMATES_URL = new URL("./estimates.json", import.meta.url);

export interface EstimateOptions {
  workers?: number;
  /** H1 input (tests): the committed files of ds-010. */
  read?: Reader;
  /** Smaller runs (tests); the record keeps the numbers used. */
  gofReplications?: number;
  normReplications?: number;
  restarts?: number;
  /** Failure injection (tests): the sparse-category minimum (H3), the score rows after H1 (H9), EM cycles (H2), the curvature (H4), the restart tolerance and values (H5), the norm fit (H6), the figure cells (H8). */
  minCategoryCount?: number;
  rows?: (rows: number[][]) => number[][];
  maxIter?: number;
  curvatureOf?: typeof curvature;
  restartTol?: number;
  restartValues?: (values: number[]) => number[];
  normFit?: typeof fitNormGroup;
  figureCells?: (cells: FigureCell[]) => FigureCell[];
  /** Report-only parts; off in the small tests. */
  report?: boolean;
  onProgress?: (stage: string) => void;
}

export interface BlockEstimate {
  id: (typeof DESIGN.CONDITIONS)[number];
  /** Selected persons per raw block score 0..24. */
  counts: number[];
  categoryOf: number[];
  a: number;
  lnA: number;
  lnASe: number;
  aSe: number;
  b: number[];
  bSe: number[];
}

export interface FitCondition {
  value: number;
  statistic: number;
  refits: { total: number; failed: number };
  failedH2: number;
  failedH4: number;
  failedZeroVariance: number;
  met: boolean;
}

export interface Estimates {
  methodVersion: string;
  prereg: { commit: string };
  inputsHash: string;
  constants: Record<string, unknown>;
  counts: { rows: number; selected: number };
  n: number;
  blocks: BlockEstimate[];
  fit: {
    iterations: number;
    converged: boolean;
    gradMax: number;
    value: number;
    negativeDefinite: boolean;
    restarts: { count: number; converged: number; bestValue: number; maxExcess: number };
  };
  norm: { mean: number; sd: number; meanSe: number; sdRelSe: number; corr: number; replications: number };
  margin: { sigmaDelta: number; tau2: number; d: number; deltaE: number; D: number; U: number[]; pBar: number[]; effects: number[]; cov: number[][] };
  conditions: { A1: FitCondition; A2: FitCondition };
  report: Report | null;
}

export interface Report {
  /** The fit on every non-outlier row (861), with its own sparse-category rule. */
  all: { n: number; converged: boolean; gradMax: number; blocks: { id: string; counts: number[]; categoryOf: number[]; a: number; b: number[] }[] };
  /** Shares of selected persons at each block's minimum (0) and maximum (24) score. */
  bounds: { id: string; atMin: number; atMax: number; shareAtMin: number; shareAtMax: number }[];
  /** Parameters outside [REPORT.A_MIN, A_MAX] or [REPORT.B_MIN, B_MAX]. */
  outside: { id: string; parameter: string; value: number }[];
  /** (μ̂, σ̂) minus (0, 1). */
  normDistance: { mean: number; sd: number };
}

const sha = (text: string | Buffer) => createHash("sha256").update(text).digest("hex");
const lf = (url: URL) => readFileSync(url, "utf8").replace(/\r\n/g, "\n");

/** Hash of the inputs: the two ds-010 files the estimate reads, rule.ts and acceptance.ts (text with LF line ends). */
export function estimateInputsHash(read: Reader = readCommitted): string {
  return sha(
    JSON.stringify([
      "mental-rotation-estimate-inputs-v1",
      sha(read(DATASET.SCORES)),
      sha(read(DATASET.FIGURE_CELLS)),
      sha(lf(new URL("./rule.ts", import.meta.url))),
      sha(lf(new URL("../../src/core/mental-rotation/acceptance.ts", import.meta.url))),
    ]),
  );
}

/** Raw-score counts 0..BLOCK_MAX of block j. */
export function rawCounts(rows: readonly (readonly number[])[], j: number): number[] {
  const out = new Array<number>(DESIGN.BLOCK_MAX + 1).fill(0);
  for (const r of rows) out[r[j] as number] = (out[r[j] as number] as number) + 1;
  return out;
}

/** The category maps after the sparse-category rule (H3), and the model shape. */
export function categoryMaps(rows: readonly (readonly number[])[], min: number = MODEL.MIN_CATEGORY_COUNT): { counts: number[][]; maps: number[][]; shape: Shape } {
  const counts = DESIGN.CONDITIONS.map((_, j) => rawCounts(rows, j));
  const maps = counts.map((c) => collapseCategories(c, min));
  checkH3(DESIGN.CONDITIONS.map((id, j) => ({ id, categoryOf: maps[j] as number[] })));
  return { counts, maps, shape: { m: maps.map((m) => categoryCount(m) - 1) } };
}

/** Items in app form (a and b rounded to `OUTPUT.DECIMALS`). */
export function roundedItems(shape: Shape, maps: readonly number[][], params: ArrayLike<number>): BlockItem[] {
  const { at } = offsets(shape);
  return DESIGN.CONDITIONS.map((id, j) => {
    const o = at[j] as number;
    return {
      id,
      categoryOf: [...(maps[j] as number[])],
      a: round4(Math.exp(params[o] as number)),
      b: Array.from({ length: shape.m[j] as number }, (_, h) => round4(params[o + 1 + h] as number)),
    };
  });
}

/** The score rows of the selected persons (H1 fixes their number). */
export function selectedRows(checked: Pick<Checked, "rows">): number[][] {
  return checked.rows.filter((r) => r.selected).map((r) => [...r.scores]);
}

/** Builds the estimates; throws `HardStop` on H1–H6, H8 and H9. */
export async function buildEstimates(options: EstimateOptions = {}): Promise<Estimates> {
  const progress = options.onProgress ?? (() => {});
  const read = options.read ?? readCommitted;
  const checked = checkH1(read);
  const rows = (options.rows ?? ((r) => r))(selectedRows(checked));
  const minCategoryCount = options.minCategoryCount ?? MODEL.MIN_CATEGORY_COUNT;
  const { counts, maps, shape } = categoryMaps(rows, minCategoryCount);
  const data = toResponses(rows, maps);
  checkH9(data);
  const problem = makeProblem(shape, data);

  progress("fit");
  const fit: Fit = fitEm(problem, { maxIter: options.maxIter });
  if (!passesH2(fit)) throw new HardStop("H2", `EM ${fit.converged ? "converged" : `did not converge in ${fit.iterations} cycles`}; largest gradient ${fit.gradMax}`);
  const curv = (options.curvatureOf ?? curvature)(problem, fit.params);
  if (!curv.negativeDefinite || !curv.se) throw new HardStop("H4", "the Hessian is not negative definite");
  const se = curv.se;

  const items = roundedItems(shape, maps, fit.params);
  const logLik = logLikRows(items, rows);
  const setup: Setup = { shape, params: Array.from(fit.params), n: data.n, cat: Array.from(data.cat), logLik, refits: 0 };

  progress("restarts");
  const restarts = options.restarts ?? MODEL.RESTARTS;
  const restartReplies = (await runTasks(
    setup,
    Array.from({ length: restarts }, (_, i): Task => ({ id: i, kind: "restart", i })),
    options.workers,
  )) as Extract<Reply, { kind: "restart" }>[];
  const restartValues = (options.restartValues ?? ((v) => v))(restartReplies.map((r) => r.value));
  const restartTol = options.restartTol ?? MODEL.RESTART_TOL;
  const notFinite = restartValues.findIndex((v) => !Number.isFinite(v));
  if (notFinite >= 0) throw new HardStop("H5", `restart ${notFinite} ends at ${restartValues[notFinite]}, not a finite objective`);
  const best = Math.max(...restartValues);
  const maxExcess = best - fit.value;
  if (!(maxExcess <= restartTol)) throw new HardStop("H5", `a restart reaches ${best}, ${maxExcess} above the reported maximum ${fit.value}`);

  progress("norm");
  const norm = (options.normFit ?? fitNormGroup)(logLik);
  if (!Number.isFinite(norm.mean) || !Number.isFinite(norm.sd) || !(norm.sd > 0)) throw new HardStop("H6", `fitMarginal returned μ̂ ${norm.mean}, σ̂ ${norm.sd}`);

  progress("margin");
  const cells = (options.figureCells ?? ((c) => c))(checked.figureCells.cells.map((c) => ({ condition: c.condition, figure: c.figure, units: c.units, successes: c.successes })));
  const margin = figureMargin(cells, rows.length, items);

  const normReplications = options.normReplications ?? BOOTSTRAP.NORM_REPLICATIONS;
  const gofReplications = options.gofReplications ?? BOOTSTRAP.GOF_REPLICATIONS;
  progress("bootstrap");
  const tasks: Task[] = [
    ...Array.from({ length: gofReplications }, (_, b): Task => ({ id: b, kind: "gof", b })),
    ...Array.from({ length: normReplications }, (_, b): Task => ({ id: gofReplications + b, kind: "norm", b })),
  ];
  const replies = await runTasks(setup, tasks, options.workers);
  const gof = replies.slice(0, gofReplications) as GofReply[];
  const normSummary = bootstrapSummary(replies.slice(gofReplications) as Extract<Reply, { kind: "norm" }>[]);

  const t1 = srmsr(shape, fit.params, data);
  const t2 = sumCdfDistance(shape, fit.params, data);
  const failedH2 = gof.filter((g) => g.failure === "H2").length;
  const failedH4 = gof.filter((g) => g.failure === "H4").length;
  const failedZeroVariance = gof.filter((g) => g.failure === "zero-variance").length;
  const refits = { total: gofReplications, failed: failedH2 + failedH4 + failedZeroVariance };
  const condition = (statistic: number, reps: (number | null)[], id: "A1" | "A2"): FitCondition => {
    const value = round4(bootstrapP(statistic, reps));
    return { value, statistic, refits, failedH2, failedH4, failedZeroVariance, met: conditionMet({ id, value, refits }) };
  };

  const { at } = offsets(shape);
  const blocks: BlockEstimate[] = DESIGN.CONDITIONS.map((id, j) => {
    const o = at[j] as number;
    const m = shape.m[j] as number;
    const lnA = fit.params[o] as number;
    return {
      id,
      counts: counts[j] as number[],
      categoryOf: maps[j] as number[],
      a: round4(Math.exp(lnA)),
      lnA: round4(lnA),
      lnASe: round4(se[o] as number),
      aSe: round4(Math.exp(lnA) * (se[o] as number)),
      b: Array.from({ length: m }, (_, h) => round4(fit.params[o + 1 + h] as number)),
      bSe: Array.from({ length: m }, (_, h) => round4(se[o + 1 + h] as number)),
    };
  });

  let report: Report | null = null;
  if (options.report ?? true) {
    progress("report");
    report = buildReport(checked, rows, items, norm);
  }

  return {
    methodVersion: METHOD_VERSION,
    prereg: { commit: preregCommit() },
    inputsHash: estimateInputsHash(read),
    constants: {
      grid: [MODEL.GRID_MIN, MODEL.GRID_MAX, MODEL.GRID_POINTS],
      prior: { ...PRIOR },
      minCategoryCount,
      emTol: MODEL.EM_TOL,
      emMaxIter: options.maxIter ?? MODEL.EM_MAX_ITER,
      gradientTol: MODEL.GRADIENT_TOL,
      hessianStep: MODEL.HESSIAN_STEP,
      restarts,
      restartTol,
      seed: SEEDS.SEED,
      gofReplications,
      normReplications,
      margin: { sourceFigures: MARGIN.SOURCE_FIGURES, ownFigures: MARGIN.OWN_FIGURES },
    },
    counts: { rows: checked.rows.length, selected: rows.length },
    n: rows.length,
    blocks,
    fit: {
      iterations: fit.iterations,
      converged: fit.converged,
      gradMax: fit.gradMax,
      value: fit.value,
      negativeDefinite: curv.negativeDefinite,
      restarts: { count: restarts, converged: restartReplies.filter((r) => r.converged).length, bestValue: best, maxExcess },
    },
    norm: {
      mean: round4(norm.mean),
      sd: round4(norm.sd),
      meanSe: round4(normSummary.meanSe),
      sdRelSe: round4(normSummary.sdRelSe),
      corr: round4(normSummary.corr),
      replications: normReplications,
    },
    margin: {
      sigmaDelta: round4(margin.sigmaDelta),
      tau2: margin.tau2,
      d: margin.d,
      deltaE: margin.deltaE,
      D: margin.D,
      U: margin.U,
      pBar: margin.pBar,
      effects: margin.u,
      cov: margin.cov,
    },
    conditions: {
      A1: condition(t1, gof.map((g) => g.srmsr), "A1"),
      A2: condition(t2, gof.map((g) => g.distance), "A2"),
    },
    report,
  };
}

function buildReport(checked: Checked, rows: readonly number[][], items: readonly BlockItem[], norm: { mean: number; sd: number }): Report {
  const allRows = checked.rows.map((r) => [...r.scores]);
  const all = categoryMaps(allRows);
  const allFit = fitEm(makeProblem(all.shape, toResponses(allRows, all.maps)));
  const allItems = roundedItems(all.shape, all.maps, allFit.params);
  const outside: Report["outside"] = [];
  for (const item of items) {
    if (item.a < REPORT.A_MIN || item.a > REPORT.A_MAX) outside.push({ id: item.id, parameter: "a", value: item.a });
    item.b.forEach((b, h) => {
      if (b < REPORT.B_MIN || b > REPORT.B_MAX) outside.push({ id: item.id, parameter: `b${h + 1}`, value: b });
    });
  }
  return {
    all: {
      n: allRows.length,
      converged: allFit.converged,
      gradMax: allFit.gradMax,
      blocks: allItems.map((i, j) => ({ id: i.id, counts: all.counts[j] as number[], categoryOf: [...i.categoryOf], a: i.a, b: [...i.b] })),
    },
    bounds: DESIGN.CONDITIONS.map((id, j) => {
      const atMin = rows.filter((r) => r[j] === 0).length;
      const atMax = rows.filter((r) => r[j] === DESIGN.BLOCK_MAX).length;
      return { id, atMin, atMax, shareAtMin: round4(atMin / rows.length), shareAtMax: round4(atMax / rows.length) };
    }),
    outside,
    normDistance: { mean: round4(norm.mean - 0), sd: round4(norm.sd - 1) },
  };
}

/** Rounds the free-form numbers of the record (diagnostics) to 8 decimals; the values above are already rounded. */
export function finishEstimates(e: Estimates): Estimates {
  const walk = (x: unknown): unknown => {
    if (typeof x === "number") return Number.isInteger(x) || !Number.isFinite(x) ? x : Math.round(x * 1e8) / 1e8;
    if (Array.isArray(x)) return x.map(walk);
    if (x !== null && typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, y]) => [k, walk(y)]));
    return x;
  };
  return walk(e) as Estimates;
}

export function readEstimates(url: URL = ESTIMATES_URL): Estimates {
  return JSON.parse(readFileSync(url, "utf8")) as Estimates;
}

/** The tolerance of a leaf of the record by its key and path. */
function toleranceOf(path: string, key: string): number {
  if (path.includes(".norm.") || path.includes(".normDistance.")) return CHECK.NORM_TOL;
  if (/^(lnASe|aSe|bSe)$/.test(key)) return CHECK.SE_TOL;
  if (/\.conditions\.A[12]\.value$/.test(path)) return CHECK.P_TOL;
  if (/^(a|b|lnA)$/.test(key) || /\.b\[\d+\]$/.test(path)) return CHECK.PARAMETER_TOL;
  if (path.includes(".margin.")) return CHECK.TABLE_TOL;
  // Diagnostics (log-likelihood values, gradients, statistics).
  return CHECK.SE_TOL;
}

/**
 * Differences between a committed and a recomputed record: structure,
 * strings, booleans, integers (counts, maps, refit counts) and every leaf
 * under `constants` exactly; parameters, SEs, the norm group, the margin and
 * p-values within `CHECK`. Gradient sizes and the restarts' excess only need
 * to stay on the same side of their tolerance.
 */
export function compareEstimates(committed: unknown, generated: unknown, path = "estimates", key = ""): string[] {
  if (typeof generated === "number" && typeof committed === "number" && /^estimates\.constants[.[]/.test(path)) {
    return Object.is(committed, generated) ? [] : [`${path}: committed ${committed}, recomputed ${generated}`];
  }
  if (typeof generated === "number" && typeof committed === "number") {
    if (key === "iterations") return [];
    if (key === "gradMax" || key === "maxExcess") {
      const limit = key === "gradMax" ? MODEL.GRADIENT_TOL : MODEL.RESTART_TOL;
      return (committed <= limit) === (generated <= limit) ? [] : [`${path}: committed ${committed}, recomputed ${generated}`];
    }
    if (Number.isInteger(committed) && Number.isInteger(generated) && key !== "value" && !/^(a|b|lnA|mean|sd|statistic|sigmaDelta|tau2|d|deltaE|D|U|pBar|effects|cov)$/.test(key)) {
      return committed === generated ? [] : [`${path}: committed ${committed}, recomputed ${generated}`];
    }
    const tol = key === "value" && path.endsWith(".fit.value") ? 1e-4 : toleranceOf(path, key);
    return Math.abs(committed - generated) <= tol ? [] : [`${path}: committed ${committed}, recomputed ${generated}`];
  }
  if (Array.isArray(generated)) {
    if (!Array.isArray(committed)) return [`${path}: committed ${JSON.stringify(committed)} is not a list`];
    if (committed.length !== generated.length) return [`${path}: committed ${committed.length} entries, recomputed ${generated.length}`];
    return generated.flatMap((g, i) => compareEstimates(committed[i], g, `${path}[${i}]`, key));
  }
  if (generated !== null && typeof generated === "object") {
    if (committed === null || typeof committed !== "object" || Array.isArray(committed)) return [`${path}: committed ${JSON.stringify(committed)} is not an object`];
    const c = committed as Record<string, unknown>;
    const g = generated as Record<string, unknown>;
    const keys = [...new Set([...Object.keys(c), ...Object.keys(g)])];
    return keys.flatMap((k) => (k in g && k in c ? compareEstimates(c[k], g[k], `${path}.${k}`, k) : [`${path}.${k}: present on one side only`]));
  }
  return committed === generated ? [] : [`${path}: committed ${JSON.stringify(committed)}, recomputed ${JSON.stringify(generated)}`];
}

export interface RunOptions extends EstimateOptions {
  check?: boolean;
  out?: URL;
  /** Skips the pre-registration lock (tests that inject a broken input only). */
  skipLock?: boolean;
  log?: (line: string) => void;
  error?: (line: string) => void;
}

/** The CLI's steps; returns the exit code. A hard stop writes nothing and names its id. */
export async function runEstimate(options: RunOptions = {}): Promise<number> {
  const log = options.log ?? console.log;
  const error = options.error ?? console.error;
  const out = options.out ?? ESTIMATES_URL;
  try {
    if (!options.skipLock) assertPrereg();
    const started = performance.now();
    const estimates = finishEstimates(await buildEstimates(options));
    log(`computed in ${((performance.now() - started) / 1000).toFixed(1)} s`);
    if (options.check) {
      if (!existsSync(out)) {
        error(`${fileURLToPath(out)} does not exist`);
        return 1;
      }
      const drift = compareEstimates(readEstimates(out), estimates);
      if (drift.length > 0) {
        for (const line of drift.slice(0, 50)) error(line);
        error(`${fileURLToPath(out)} does not match a recomputation`);
        return 1;
      }
      log(`${fileURLToPath(out)} matches a recomputation`);
      return 0;
    }
    writeFileSync(out, toJson(estimates));
    log(`wrote ${fileURLToPath(out)}`);
    summarize(estimates, log);
    return 0;
  } catch (e) {
    if (e instanceof HardStop) {
      error(`hard stop ${e.message}`);
      error("nothing was written");
      return 1;
    }
    throw e;
  }
}

/** One line per result for the terminal. */
export function summarize(e: Estimates, log: (line: string) => void): void {
  log(`n ${e.n}; EM ${e.fit.iterations} cycles, gradient ${e.fit.gradMax.toExponential(2)}, restarts best excess ${e.fit.restarts.maxExcess.toExponential(2)}`);
  for (const s of e.blocks) log(`${s.id}: map ${s.categoryOf.join(",")}; a ${s.a} (${s.aSe}); b ${s.b.join(" ")}`);
  log(`norm μ̂ ${e.norm.mean}, σ̂ ${e.norm.sd}, meanSe ${e.norm.meanSe}, sdRelSe ${e.norm.sdRelSe}, corr ${e.norm.corr}`);
  log(`margin τ̂² ${e.margin.tau2}, d ${e.margin.d}, ΔE ${e.margin.deltaE}, D ${e.margin.D}, σ_Δ ${e.margin.sigmaDelta}`);
  for (const id of ["A1", "A2"] as const) {
    const c = e.conditions[id];
    log(`${id}: statistic ${c.statistic}, p ${c.value}, refits ${c.refits.failed}/${c.refits.total} failed → ${c.met ? "met" : "missed"}`);
  }
  if (e.report) log(`report: all ${e.report.all.n} ${e.report.all.converged ? "converged" : "did not converge"}; outside ${e.report.outside.length}`);
}
