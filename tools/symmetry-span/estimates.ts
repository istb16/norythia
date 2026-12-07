import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { conditionMet } from "../../src/core/symmetry-span/acceptance.ts";
import type { SetSizeItem } from "../../src/core/symmetry-span/gpcm.ts";
import { toJson } from "../items/generate.ts";
import type { Sheet } from "../norms/xlsx.ts";
import { categoryCount, checkH3, collapseCategories } from "./collapse.ts";
import { checkH1, DATA_URL, HardStop, pinnedCounts, type Checked, type Counts, type Person } from "./dataset.ts";
import { curvature, fitEm, makeProblem, offsets, passesH2, PRIOR, toResponses, type Fit, type Shape } from "./estimate.ts";
import { exchangeability, bootstrapP, inDataset, srmsr, ZeroVarianceStop } from "./fit.ts";
import { bootstrapSummary, fitNormGroup, logLikRows, round4 } from "./norms.ts";
import { assertPrereg, preregCommit } from "./prereg-check.ts";
import { consistency, ospanCorrelation, readLinkSheet, retestCorrelations, type Correlation } from "./retest.ts";
import { BOOTSTRAP, CHECK, DATASET, DESIGN, METHOD_VERSION, MODEL, REPORT, SEEDS, SELECTION } from "./rule.ts";
import { runTasks, type Reply, type Setup, type Task } from "./tasks.ts";

/**
 * `npm run gen:symmetry-span:estimate` (#13): H1 on the extract, the
 * selection and sparse-category rules (H3), the marginal MAP fit (H2), its
 * Hessian and SEs (H4), the restarts (H5), the norm group (H6) with its
 * bootstrap, the parametric bootstrap of A1/A2, and the report-only values.
 * Writes `tools/symmetry-span/estimates.json`; `gen:symmetry-span` builds the
 * data files from it. A hard stop writes nothing.
 */

export const ESTIMATES_URL = new URL("./estimates.json", import.meta.url);

export interface EstimateOptions {
  workers?: number;
  /** H1 inputs (tests). */
  csv?: URL;
  csvSha?: string;
  expectedCounts?: Counts;
  /** Smaller runs (tests); the record keeps the numbers used. */
  gofReplications?: number;
  normReplications?: number;
  restarts?: number;
  /** Failure injection (tests): the sparse-category minimum (H3), EM cycles, the curvature, the restart tolerance, the norm fit. */
  minCategoryCount?: number;
  maxIter?: number;
  curvatureOf?: typeof curvature;
  restartTol?: number;
  /** Failure injection (tests): replaces the restarts' objective values before H5. */
  restartValues?: (values: number[]) => number[];
  normFit?: typeof fitNormGroup;
  /** Report-only parts; off in the small tests. */
  report?: boolean;
  linkSheet?: Sheet;
  onProgress?: (stage: string) => void;
}

export interface SetSizeEstimate {
  k: number;
  /** Responses per raw score 0..k, the three trials pooled. */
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
  met: boolean;
}

export interface Estimates {
  methodVersion: string;
  prereg: { commit: string };
  inputsHash: string;
  constants: Record<string, unknown>;
  counts: Counts;
  n: number;
  setSizes: SetSizeEstimate[];
  fit: {
    iterations: number;
    converged: boolean;
    gradMax: number;
    value: number;
    negativeDefinite: boolean;
    restarts: { count: number; converged: number; bestValue: number; maxExcess: number };
  };
  norm: { mean: number; sd: number; meanSe: number; sdRelSe: number; corr: number; replications: number };
  conditions: { A1: FitCondition; A2: FitCondition };
  report: Report | null;
}

export interface Report {
  priorFree: { converged: boolean; iterations: number; gradMax: number; setSizes: { k: number; a: number; b: number[] }[] | null };
  bootstrapSd: { k: number; lnA: number; b: number[] }[];
  outside: { k: number; parameter: string; value: number }[];
  normDistance: { mean: number; sd: number };
  allDesign: { n: number; converged: boolean; gradMax: number; setSizes: { k: number; counts: number[]; categoryOf: number[]; a: number; b: number[] }[] };
  retest: Correlation;
  onlineLab: Correlation;
  ospan: Correlation;
  consistency: ReturnType<typeof consistency>;
}

const lf = (url: URL) => readFileSync(url, "utf8").replace(/\r\n/g, "\n");
const sha = (text: string) => createHash("sha256").update(text, "utf8").digest("hex");

/** Hash of the inputs: the extract's SHA-256 pin and the texts of rule.ts and acceptance.ts. */
export function estimateInputsHash(): string {
  return sha(
    JSON.stringify([
      "symmetry-span-estimate-inputs-v1",
      DATASET.SHA256,
      sha(lf(new URL("./rule.ts", import.meta.url))),
      sha(lf(new URL("../../src/core/symmetry-span/acceptance.ts", import.meta.url))),
    ]),
  );
}

/** Raw-score counts 0..k of one set size, the three trials pooled. */
export function rawCounts(persons: readonly Person[], k: number): number[] {
  const out = new Array<number>(k + 1).fill(0);
  for (const p of persons) for (const t of p.trials) if (t.setSize === k) out[t.scoreCumulative] = (out[t.scoreCumulative] as number) + 1;
  return out;
}

/** The category maps of a sample after the sparse-category rule (H3), and the model shape. */
export function categoryMaps(persons: readonly Person[], min: number = MODEL.MIN_CATEGORY_COUNT): { counts: number[][]; maps: number[][]; shape: Shape } {
  const counts = DESIGN.SET_SIZES.map((k) => rawCounts(persons, k));
  const maps = counts.map((c) => collapseCategories(c, min));
  checkH3(DESIGN.SET_SIZES.map((k, j) => ({ k, categoryOf: maps[j] as number[] })));
  return { counts, maps, shape: { m: maps.map((m) => categoryCount(m) - 1) } };
}

/** Items in app form (a and b rounded to `OUTPUT.DECIMALS`). */
export function roundedItems(shape: Shape, maps: readonly number[][], params: ArrayLike<number>): SetSizeItem[] {
  const { at } = offsets(shape);
  return DESIGN.SET_SIZES.map((k, j) => {
    const o = at[j] as number;
    return {
      k,
      categoryOf: [...(maps[j] as number[])],
      a: round4(Math.exp(params[o] as number)),
      b: Array.from({ length: shape.m[j] as number }, (_, h) => round4(params[o + 1 + h] as number)),
    };
  });
}

const sd = (xs: readonly number[]) => {
  const m = xs.reduce((s, x) => s + x, 0) / xs.length;
  return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1));
};

/** Builds the estimates; throws `HardStop` on H1–H6. */
export async function buildEstimates(options: EstimateOptions = {}): Promise<Estimates> {
  const progress = options.onProgress ?? (() => {});
  const checked: Checked =
    options.expectedCounts || options.csv || options.csvSha
      ? (() => {
          const c = checkH1(options.csv ?? DATA_URL, options.csvSha ?? DATASET.SHA256);
          if (options.expectedCounts) {
            for (const key of ["rows", "ids", "designIds", "selectedIds"] as const) {
              for (const s of DATASET.SESSIONS) {
                if (c.counts[key][s] !== options.expectedCounts[key][s]) throw new HardStop("H1", `${key}.${s} = ${c.counts[key][s]}, not ${options.expectedCounts[key][s]}`);
              }
            }
          }
          return c;
        })()
      : checkH1();
  const online = checked.selected.filter((p) => p.session === SELECTION.CALIBRATION_SESSION);
  const minCategoryCount = options.minCategoryCount ?? MODEL.MIN_CATEGORY_COUNT;
  const { counts, maps, shape } = categoryMaps(online, minCategoryCount);
  const data = toResponses(online, maps);
  const problem = makeProblem(shape, data);

  progress("fit");
  const fit: Fit = fitEm(problem, { maxIter: options.maxIter });
  if (!passesH2(fit)) throw new HardStop("H2", `EM ${fit.converged ? "converged" : `did not converge in ${fit.iterations} cycles`}; largest gradient ${fit.gradMax}`);
  const curv = (options.curvatureOf ?? curvature)(problem, fit.params);
  if (!curv.negativeDefinite || !curv.se) throw new HardStop("H4", "the Hessian is not negative definite");
  const se = curv.se;

  const items = roundedItems(shape, maps, fit.params);
  const rows = logLikRows(items, online);
  const setup: Setup = {
    shape,
    params: Array.from(fit.params),
    layout: { itemOf: data.itemOf, occurrenceOf: data.occurrenceOf },
    n: data.n,
    cat: Array.from(data.cat),
    logLik: rows,
    refits: 0,
  };

  progress("restarts");
  const restarts = options.restarts ?? MODEL.RESTARTS;
  const restartReplies = (await runTasks(
    setup,
    Array.from({ length: restarts }, (_, i): Task => ({ id: i, kind: "restart", i })),
    options.workers,
  )) as Extract<Reply, { kind: "restart" }>[];
  const restartValues = (options.restartValues ?? ((v) => v))(restartReplies.map((r) => r.value));
  const restartTol = options.restartTol ?? MODEL.RESTART_TOL;
  // A restart without a finite objective cannot be compared with the maximum, and NaN would hide the others from Math.max.
  const notFinite = restartValues.findIndex((v) => !Number.isFinite(v));
  if (notFinite >= 0) throw new HardStop("H5", `restart ${notFinite} ends at ${restartValues[notFinite]}, not a finite objective`);
  const best = Math.max(...restartValues);
  const maxExcess = best - fit.value;
  if (!(maxExcess <= restartTol)) throw new HardStop("H5", `a restart reaches ${best}, ${maxExcess} above the reported maximum ${fit.value}`);

  progress("norm");
  const norm = (options.normFit ?? fitNormGroup)(rows);
  if (!Number.isFinite(norm.mean) || !Number.isFinite(norm.sd) || !(norm.sd > 0)) throw new HardStop("H6", `fitMarginal returned μ̂ ${norm.mean}, σ̂ ${norm.sd}`);
  const normReplications = options.normReplications ?? BOOTSTRAP.NORM_REPLICATIONS;
  const gofReplications = options.gofReplications ?? BOOTSTRAP.GOF_REPLICATIONS;
  progress("bootstrap");
  const tasks: Task[] = [
    ...Array.from({ length: gofReplications }, (_, b): Task => ({ id: b, kind: "gof", b })),
    ...Array.from({ length: normReplications }, (_, b): Task => ({ id: gofReplications + b, kind: "norm", b })),
  ];
  const replies = await runTasks(setup, tasks, options.workers);
  const gof = replies.slice(0, gofReplications) as Extract<Reply, { kind: "gof" }>[];
  const normFits = replies.slice(gofReplications) as Extract<Reply, { kind: "norm" }>[];
  const normSummary = bootstrapSummary(normFits);

  const t1 = inDataset("the selected online sample", () => srmsr(shape, fit.params, data));
  const t2 = exchangeability(shape, data);
  const failedH2 = gof.filter((g) => g.failure === "H2").length;
  const failedH4 = gof.filter((g) => g.failure === "H4").length;
  const refits = { total: gofReplications, failed: failedH2 + failedH4 };
  const condition = (statistic: number, reps: (number | null)[], id: "A1" | "A2"): FitCondition => {
    const value = round4(bootstrapP(statistic, reps));
    return { value, statistic, refits, failedH2, failedH4, met: conditionMet({ id, value, refits }) };
  };

  const { at } = offsets(shape);
  const setSizes: SetSizeEstimate[] = DESIGN.SET_SIZES.map((k, j) => {
    const o = at[j] as number;
    const m = shape.m[j] as number;
    const lnA = fit.params[o] as number;
    return {
      k,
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
    report = buildReport({ checked, online, shape, fit, items, gof, normMean: norm.mean, normSd: norm.sd, sheet: options.linkSheet ?? readLinkSheet() });
  }

  return {
    methodVersion: METHOD_VERSION,
    prereg: { commit: preregCommit() },
    inputsHash: estimateInputsHash(),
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
    },
    counts: checked.counts,
    n: online.length,
    setSizes,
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
    conditions: {
      A1: condition(t1, gof.map((g) => g.srmsr), "A1"),
      A2: condition(t2, gof.map((g) => g.exchangeability), "A2"),
    },
    report,
  };
}

function buildReport(input: {
  checked: Checked;
  online: readonly Person[];
  shape: Shape;
  fit: Fit;
  items: SetSizeItem[];
  gof: Extract<Reply, { kind: "gof" }>[];
  normMean: number;
  normSd: number;
  sheet: Sheet;
}): Report {
  const { checked, online, shape, items, gof } = input;
  const { at } = offsets(shape);
  // Prior-free ML from the same start.
  const data = toResponses(online, items.map((i) => i.categoryOf as number[]));
  const ml = fitEm(makeProblem(shape, data, null));
  const mlFinite = Array.from(ml.params).every(Number.isFinite);
  const valid = gof.filter((g) => g.params !== null).map((g) => g.params as number[]);
  const bootstrapSd = DESIGN.SET_SIZES.map((k, j) => {
    const o = at[j] as number;
    return {
      k,
      lnA: round4(sd(valid.map((p) => p[o] as number))),
      b: Array.from({ length: shape.m[j] as number }, (_, h) => round4(sd(valid.map((p) => p[o + 1 + h] as number)))),
    };
  });
  const outside: Report["outside"] = [];
  for (const item of items) {
    if (item.a < REPORT.A_MIN || item.a > REPORT.A_MAX) outside.push({ k: item.k, parameter: "a", value: item.a });
    item.b.forEach((b, h) => {
      if (b < REPORT.B_MIN || b > REPORT.B_MAX) outside.push({ k: item.k, parameter: `b${h + 1}`, value: b });
    });
  }
  // The fit without the processing-accuracy exclusion.
  const allOnline = checked.design.filter((p) => p.session === SELECTION.CALIBRATION_SESSION);
  const all = categoryMaps(allOnline);
  const allFit = fitEm(makeProblem(all.shape, toResponses(allOnline, all.maps)));
  const allItems = roundedItems(all.shape, all.maps, allFit.params);
  const { retest, onlineLab } = retestCorrelations(items, checked.selected);
  const round = (c: Correlation): Correlation => ({ ...c, r: round4(c.r), lo: round4(c.lo), hi: round4(c.hi) });
  return {
    priorFree: {
      converged: ml.converged,
      iterations: ml.iterations,
      gradMax: ml.gradMax,
      setSizes: mlFinite ? roundedItems(shape, items.map((i) => i.categoryOf as number[]), ml.params).map((i) => ({ k: i.k, a: i.a, b: [...i.b] })) : null,
    },
    bootstrapSd,
    outside,
    normDistance: { mean: round4(input.normMean - 0), sd: round4(input.normSd - 1) },
    allDesign: {
      n: allOnline.length,
      converged: allFit.converged,
      gradMax: allFit.gradMax,
      setSizes: allItems.map((i, j) => ({ k: i.k, counts: all.counts[j] as number[], categoryOf: [...i.categoryOf], a: i.a, b: [...i.b] })),
    },
    retest: round(retest),
    onlineLab: round(onlineLab),
    ospan: round(ospanCorrelation(items, online, input.sheet)),
    consistency: consistency(online, input.sheet),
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
  if (path.includes(".norm.")) return CHECK.NORM_TOL;
  if (/^(lnASe|aSe|bSe)$/.test(key) || path.includes(".bootstrapSd")) return CHECK.SE_TOL;
  if (/\.(retest|onlineLab|ospan)\./.test(path)) return CHECK.CORRELATION_TOL;
  if (/\.conditions\.A[12]\.value$/.test(path)) return CHECK.P_TOL;
  if (/^(a|b|lnA)$/.test(key) || /\.b\[\d+\]$/.test(path)) return CHECK.PARAMETER_TOL;
  // Diagnostics (log-likelihood values, gradients, statistics, normDistance).
  return CHECK.SE_TOL;
}

/**
 * Differences between a committed and a recomputed record: structure,
 * strings, booleans, integers (counts, maps, refit counts) and every leaf
 * under `constants` exactly; parameters, SEs, the norm group, correlations and p-values within
 * `CHECK`. Gradient sizes only need to stay below `MODEL.GRADIENT_TOL`.
 */
export function compareEstimates(committed: unknown, generated: unknown, path = "estimates", key = ""): string[] {
  // The method's constants (tolerances, the prior, the grid, counts) are exact, whether integers or not.
  if (typeof generated === "number" && typeof committed === "number" && /^estimates\.constants[.[]/.test(path)) {
    return Object.is(committed, generated) ? [] : [`${path}: committed ${committed}, recomputed ${generated}`];
  }
  if (typeof generated === "number" && typeof committed === "number") {
    // The number of EM cycles is a diagnostic; convergence itself is compared exactly.
    if (key === "iterations") return [];
    if (key === "gradMax" || key === "maxExcess") {
      const limit = key === "gradMax" ? MODEL.GRADIENT_TOL : MODEL.RESTART_TOL;
      return (committed <= limit) === (generated <= limit) ? [] : [`${path}: committed ${committed}, recomputed ${generated}`];
    }
    if (Number.isInteger(committed) && Number.isInteger(generated) && key !== "value" && !/^(a|b|lnA|mean|sd|r|lo|hi|statistic)$/.test(key)) {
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

/**
 * The CLI's steps; returns the exit code. A hard stop writes nothing and
 * names its id; so does a `ZeroVarianceStop` (not a hard stop of the
 * pre-registration), which names the trial and the dataset.
 */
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
    if (e instanceof ZeroVarianceStop) {
      error(`stopped: ${e.message}`);
      error("nothing was written");
      return 1;
    }
    throw e;
  }
}

/** One line per result for the terminal. */
export function summarize(e: Estimates, log: (line: string) => void): void {
  log(`n ${e.n}; EM ${e.fit.iterations} cycles, gradient ${e.fit.gradMax.toExponential(2)}, restarts best excess ${e.fit.restarts.maxExcess.toExponential(2)}`);
  for (const s of e.setSizes) log(`k ${s.k}: counts ${s.counts.join(" ")}; map ${s.categoryOf.join("")}; a ${s.a} (${s.aSe}); b ${s.b.join(" ")}`);
  log(`norm μ̂ ${e.norm.mean}, σ̂ ${e.norm.sd}, meanSe ${e.norm.meanSe}, sdRelSe ${e.norm.sdRelSe}, corr ${e.norm.corr}`);
  for (const id of ["A1", "A2"] as const) {
    const c = e.conditions[id];
    log(`${id}: statistic ${c.statistic}, p ${c.value}, refits ${c.refits.failed}/${c.refits.total} failed → ${c.met ? "met" : "missed"}`);
  }
  if (e.report) {
    const r = e.report;
    log(`report: retest r ${r.retest.r} [${r.retest.lo}, ${r.retest.hi}] n ${r.retest.n}; online–L1 r ${r.onlineLab.r} n ${r.onlineLab.n}; OSPAN r ${r.ospan.r} n ${r.ospan.n}`);
    log(`report: prior-free ${r.priorFree.converged ? "converged" : "did not converge"}; all-design n ${r.allDesign.n}; outside ${r.outside.length}; consistency ${r.consistency.equal}/${r.consistency.linked}`);
  }
}

export { pinnedCounts };
