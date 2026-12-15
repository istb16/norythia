import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { conditionMet } from "../../src/core/vocabulary/acceptance.ts";
import { fitMarginal } from "../norms/latent.ts";
import { HardStop, loadDataset, readDatasetFile, type Dataset } from "./dataset.ts";
import { curvature, FREE, fitEm, GRID, makeProblem, passesH2, passesH3, prob, qprob, REFERENCE, zeroVarianceItem, type Fit, type Responses } from "./estimate.ts";
import { bootstrapP, srmsr, sumCdfDistance } from "./fit.ts";
import { assertPrereg, preregCommit } from "./prereg-check.ts";
import { BOOTSTRAP, CHECK, DATASET, ITEMS, METHOD_VERSION, MODEL, OUTPUT, REPORT } from "./rule.ts";
import { runTasks, type GofReply, type Reply, type Setup, type Task } from "./tasks.ts";

/**
 * `npm run gen:vocabulary:estimate` (#13): the lock, H1 on ds-012, zero
 * variance (H8), the marginal MAP fit (H2, H3), its Hessian and SEs (H4), the
 * restarts (H5), the parametric bootstrap of A1/A2, the norm group (H6) with
 * its bootstrap, and the report-only values. Writes
 * `tools/vocabulary/estimates.json`; `gen:vocabulary` builds the data files
 * from it. A hard stop writes nothing.
 */

export const ESTIMATES_URL = new URL("./estimates.json", import.meta.url);

export interface EstimateOptions {
  workers?: number;
  /** Smaller runs (tests); the record keeps the numbers used. */
  gofReplications?: number;
  normReplications?: number;
  restarts?: number;
  /** Report-only parts; off in the small tests. */
  report?: boolean;
  onProgress?: (stage: string) => void;
}

export interface ItemEstimate {
  target: string;
  a: number;
  lnA: number;
  lnASe: number;
  aSe: number;
  b: number;
  bSe: number;
}

export interface FitCondition {
  value: number;
  statistic: number;
  refits: { total: number; failed: number };
  failedBy: Record<"H2" | "H3" | "H4" | "zero-variance", number>;
  met: boolean;
}

export interface Estimates {
  methodVersion: string;
  prereg: { commit: string };
  inputsHash: string;
  n: { "1": number; "2": number };
  fit: { iterations: number; value: number; gradMax: number };
  restarts: { count: number; best: number; worstGap: number; converged: number };
  items: ItemEstimate[];
  freeSample: { mean: number; meanSe: number; sd: number; lnSd: number; lnSdSe: number };
  conditions: { A1: FitCondition; A2: FitCondition };
  norm: { n: number; mean: number; sd: number; meanSe: number; sdRelSe: number; corr: number; replications: number };
  report: Report | null;
}

export interface Report {
  /** The fit of the reference sample alone (θ ~ N(0, 1)). */
  referenceOnly: { converged: boolean; gradMax: number; items: { target: string; a: number; b: number }[] } | null;
  /** Items whose a or b lies outside the REPORT ranges. */
  outOfRange: string[];
  /** Shares at the lowest and highest observed summed score, per sample. */
  scoreEnds: { sample: string; items: number; atFloor: number; atCeiling: number }[];
}

const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");

/** Rounds half away from zero to `OUTPUT.DECIMALS` decimals. */
export function round4(x: number): number {
  const scale = 10 ** OUTPUT.DECIMALS;
  return (Math.sign(x) * Math.round(Math.abs(x) * scale)) / scale;
}

/** The hash of the committed ds-012 files the estimate reads. */
export function inputsHash(read: (name: string) => string = readDatasetFile): string {
  return sha256([DATASET.RESPONSES, DATASET.ITEMS, DATASET.SAMPLE_TOTALS, DATASET.GATE_RECORD].map((name) => `${name}\n${read(name)}`).join("\n"));
}

/** ds-012 as model responses: sample 1 is the free group, sample 2 the reference group. */
export function toResponses(dataset: Dataset): Responses {
  const J = ITEMS.TARGETS.length;
  const n = dataset.persons.length;
  const x = new Int8Array(n * J);
  const group = new Uint8Array(n);
  dataset.persons.forEach((p, i) => {
    group[i] = p.sample === MODEL.FREE_SAMPLE ? FREE : REFERENCE;
    p.scores.forEach((s, j) => (x[i * J + j] = s === null ? -1 : s));
  });
  return { n, J, x, group };
}

/** Prior-free log-likelihood of each person on the grid under the fitted items. */
export function logLikRows(data: Responses, params: ArrayLike<number>, grid: readonly number[] = GRID): number[][] {
  const { n, J, x } = data;
  const lp = Array.from({ length: J }, (_, j) => grid.map((t) => Math.log(prob(Math.exp(params[2 * j] as number), params[2 * j + 1] as number, t))));
  const lq = Array.from({ length: J }, (_, j) => grid.map((t) => Math.log(qprob(Math.exp(params[2 * j] as number), params[2 * j + 1] as number, t))));
  return Array.from({ length: n }, (_, p) =>
    grid.map((_, q) => {
      let s = 0;
      for (let j = 0; j < J; j++) {
        const v = x[p * J + j] as number;
        if (v < 0) continue;
        s += ((v === 1 ? lp : lq)[j] as number[])[q] as number;
      }
      return s;
    }),
  );
}

/** H6: `fitMarginal` returns a finite μ̂ and σ̂ > 0. */
export function fitNormGroup(rows: readonly (readonly number[])[]): { mean: number; sd: number } {
  let fit: ReturnType<typeof fitMarginal>;
  try {
    fit = fitMarginal(rows, GRID);
  } catch (error) {
    throw new HardStop("H6", `fitMarginal failed: ${(error as Error).message}`);
  }
  if (!Number.isFinite(fit.mean) || !Number.isFinite(fit.sd) || !(fit.sd > 0)) throw new HardStop("H6", `fitMarginal returned μ̂ ${fit.mean}, σ̂ ${fit.sd}`);
  return fit;
}

const sampleSd = (xs: readonly number[]) => {
  const m = xs.reduce((s, v) => s + v, 0) / xs.length;
  return Math.sqrt(xs.reduce((s, v) => s + (v - m) ** 2, 0) / (xs.length - 1));
};

/** meanSe, sdRelSe and corr from the bootstrap fits. */
export function bootstrapSummary(fits: readonly { mean: number; sd: number }[]): { meanSe: number; sdRelSe: number; corr: number } {
  const mu = fits.map((f) => f.mean);
  const ls = fits.map((f) => Math.log(f.sd));
  const mm = mu.reduce((s, v) => s + v, 0) / mu.length;
  const ml = ls.reduce((s, v) => s + v, 0) / ls.length;
  const cov = mu.reduce((s, v, i) => s + (v - mm) * ((ls[i] as number) - ml), 0) / (mu.length - 1);
  const meanSe = sampleSd(mu);
  const sdRelSe = sampleSd(ls);
  return { meanSe, sdRelSe, corr: meanSe > 0 && sdRelSe > 0 ? Math.max(-1, Math.min(1, cov / (meanSe * sdRelSe))) : 0 };
}

function fitCondition(id: "A1" | "A2", statistic: number, replies: readonly GofReply[]): FitCondition {
  const values = replies.map((r) => (id === "A1" ? r.srmsr : r.distance));
  const failedBy = { H2: 0, H3: 0, H4: 0, "zero-variance": 0 };
  for (const r of replies) if (r.failure !== null) failedBy[r.failure]++;
  const refits = { total: replies.length, failed: replies.filter((r) => r.failure !== null).length };
  const value = round4(bootstrapP(statistic, values));
  return { value, statistic: round4(statistic), refits, failedBy, met: conditionMet({ id, value, refits }) };
}

function scoreEnds(data: Responses): Report["scoreEnds"] {
  const out: Report["scoreEnds"] = [];
  for (const [g, sample] of [
    [FREE, MODEL.FREE_SAMPLE],
    [REFERENCE, MODEL.REFERENCE_SAMPLE],
  ] as const) {
    const persons = Array.from({ length: data.n }, (_, p) => p).filter((p) => data.group[p] === g);
    const items = Array.from({ length: data.J }, (_, j) => j).filter((j) => (data.x[(persons[0] as number) * data.J + j] as number) >= 0);
    const totals = persons.map((p) => items.reduce((s, j) => s + (data.x[p * data.J + j] as number), 0));
    out.push({
      sample,
      items: items.length,
      atFloor: round4(totals.filter((t) => t === 0).length / totals.length),
      atCeiling: round4(totals.filter((t) => t === items.length).length / totals.length),
    });
  }
  return out;
}

/** Runs the estimate; throws `HardStop` on H1–H6 and H8. */
export async function estimate(options: EstimateOptions = {}): Promise<Estimates> {
  const progress = options.onProgress ?? (() => {});
  assertPrereg();
  const dataset = loadDataset();
  const data = toResponses(dataset);
  const J = data.J;
  const zero = zeroVarianceItem(data);
  if (zero !== null) throw new HardStop("H8", `item ${ITEMS.TARGETS[zero]} has one response for every person who answered it`);

  progress("fit");
  const problem = makeProblem(data);
  const fit: Fit = fitEm(problem);
  if (!passesH2(fit)) throw new HardStop("H2", `EM converged ${fit.converged} after ${fit.iterations} cycles, gradient ${fit.gradMax}`);
  if (!passesH3(fit.params, J)) throw new HardStop("H3", `σ₁ is ${Math.exp(fit.params[2 * J + 1] as number)}`);
  const curv = curvature(problem, fit.params);
  if (!curv.negativeDefinite || curv.se === null) throw new HardStop("H4", "the Hessian is not negative definite");
  const se = curv.se;

  const setupBase: Setup = {
    n: data.n,
    J,
    x: Array.from(data.x),
    group: Array.from(data.group),
    params: Array.from(fit.params),
    logLik: [],
    refits: 0,
  };

  progress("restarts");
  const restartCount = options.restarts ?? MODEL.RESTARTS;
  const restartReplies = (await runTasks(setupBase, Array.from({ length: restartCount }, (_, i): Task => ({ id: i, kind: "restart", i })), options.workers)) as Extract<Reply, { kind: "restart" }>[];
  const best = Math.max(...restartReplies.map((r) => r.value));
  const worstGap = best - fit.value;
  if (worstGap > MODEL.RESTART_TOL) throw new HardStop("H5", `a restart reaches ${best}, above the reported ${fit.value} by ${worstGap}`);

  progress("gof");
  const gofCount = options.gofReplications ?? BOOTSTRAP.GOF_REPLICATIONS;
  const gofReplies = (await runTasks(setupBase, Array.from({ length: gofCount }, (_, b): Task => ({ id: b, kind: "gof", b })), options.workers, (done) => {
    if (done % 50 === 0) progress(`gof ${done}/${gofCount}`);
  })) as GofReply[];
  const conditions = {
    A1: fitCondition("A1", srmsr(data, fit.params), gofReplies),
    A2: fitCondition("A2", sumCdfDistance(data, fit.params), gofReplies),
  };

  progress("norm");
  const rows = logLikRows(data, fit.params);
  const normFit = fitNormGroup(rows);
  const normCount = options.normReplications ?? BOOTSTRAP.NORM_REPLICATIONS;
  const normReplies = (await runTasks({ ...setupBase, logLik: rows }, Array.from({ length: normCount }, (_, b): Task => ({ id: b, kind: "norm", b })), options.workers)) as Extract<Reply, { kind: "norm" }>[];
  const summary = bootstrapSummary(normReplies);

  const items: ItemEstimate[] = ITEMS.TARGETS.map((target, j) => {
    const lnA = fit.params[2 * j] as number;
    const a = Math.exp(lnA);
    return {
      target,
      a: round4(a),
      lnA: round4(lnA),
      lnASe: round4(se[2 * j] as number),
      aSe: round4(a * (se[2 * j] as number)),
      b: round4(fit.params[2 * j + 1] as number),
      bSe: round4(se[2 * j + 1] as number),
    };
  });

  let report: Report | null = null;
  if (options.report ?? true) {
    progress("report");
    const keep = Array.from({ length: data.n }, (_, p) => p).filter((p) => data.group[p] === REFERENCE);
    const refData: Responses = {
      n: keep.length,
      J,
      x: Int8Array.from(keep.flatMap((p) => Array.from(data.x.subarray(p * J, (p + 1) * J)))),
      group: new Uint8Array(keep.length).fill(REFERENCE),
    };
    const refFit = fitEm(makeProblem(refData));
    report = {
      referenceOnly: {
        converged: refFit.converged,
        gradMax: round4(refFit.gradMax),
        items: ITEMS.TARGETS.map((target, j) => ({ target, a: round4(Math.exp(refFit.params[2 * j] as number)), b: round4(refFit.params[2 * j + 1] as number) })),
      },
      outOfRange: items.filter((i) => i.a < REPORT.A_MIN || i.a > REPORT.A_MAX || i.b < REPORT.B_MIN || i.b > REPORT.B_MAX).map((i) => i.target),
      scoreEnds: scoreEnds(data),
    };
  }

  return {
    methodVersion: METHOD_VERSION,
    prereg: { commit: preregCommit() },
    inputsHash: inputsHash(),
    n: { "1": DATASET.PERSONS["1"], "2": DATASET.PERSONS["2"] },
    fit: { iterations: fit.iterations, value: round4(fit.value), gradMax: Number(fit.gradMax.toExponential(3)) },
    restarts: { count: restartCount, best: round4(best), worstGap: Number(worstGap.toExponential(3)), converged: restartReplies.filter((r) => r.converged).length },
    items,
    freeSample: {
      mean: round4(fit.params[2 * J] as number),
      meanSe: round4(se[2 * J] as number),
      sd: round4(Math.exp(fit.params[2 * J + 1] as number)),
      lnSd: round4(fit.params[2 * J + 1] as number),
      lnSdSe: round4(se[2 * J + 1] as number),
    },
    conditions,
    norm: {
      n: data.n,
      mean: round4(normFit.mean),
      sd: round4(normFit.sd),
      meanSe: round4(summary.meanSe),
      sdRelSe: round4(summary.sdRelSe),
      corr: round4(summary.corr),
      replications: normCount,
    },
    report,
  };
}

export const toJson = (x: unknown) => `${JSON.stringify(x, null, 2)}\n`;

export function writeEstimates(estimates: Estimates, url: URL = ESTIMATES_URL): void {
  writeFileSync(url, toJson(estimates));
}

export function readEstimates(url: URL = ESTIMATES_URL): Estimates {
  return JSON.parse(readFileSync(url, "utf8")) as Estimates;
}

/** Differences between a recomputed estimate and the committed one, under the `CHECK` tolerances. */
export function compareEstimates(now: Estimates, committed: Estimates): string[] {
  const out: string[] = [];
  const near = (path: string, a: number, b: number, tol: number) => {
    if (!(Math.abs(a - b) <= tol + 1e-12)) out.push(`${path}: ${a} vs ${b}`);
  };
  const same = (path: string, a: unknown, b: unknown) => {
    if (JSON.stringify(a) !== JSON.stringify(b)) out.push(`${path} differs`);
  };
  same("methodVersion", now.methodVersion, committed.methodVersion);
  same("prereg", now.prereg, committed.prereg);
  same("inputsHash", now.inputsHash, committed.inputsHash);
  same("n", now.n, committed.n);
  now.items.forEach((item, j) => {
    const c = committed.items[j];
    if (!c) return void out.push(`item ${j} missing`);
    same(`items[${j}].target`, item.target, c.target);
    for (const k of ["a", "lnA", "b"] as const) near(`items[${j}].${k}`, item[k], c[k], CHECK.PARAMETER_TOL + 0.5e-4);
    for (const k of ["lnASe", "aSe", "bSe"] as const) near(`items[${j}].${k}`, item[k], c[k], CHECK.SE_TOL);
  });
  for (const k of ["mean", "sd", "lnSd"] as const) near(`freeSample.${k}`, now.freeSample[k], committed.freeSample[k], CHECK.PARAMETER_TOL + 0.5e-4);
  for (const k of ["meanSe", "lnSdSe"] as const) near(`freeSample.${k}`, now.freeSample[k], committed.freeSample[k], CHECK.SE_TOL);
  for (const id of ["A1", "A2"] as const) {
    near(`conditions.${id}.value`, now.conditions[id].value, committed.conditions[id].value, CHECK.P_TOL);
    near(`conditions.${id}.statistic`, now.conditions[id].statistic, committed.conditions[id].statistic, CHECK.PARAMETER_TOL + 0.5e-4);
    same(`conditions.${id}.met`, now.conditions[id].met, committed.conditions[id].met);
  }
  for (const k of ["mean", "sd", "meanSe", "sdRelSe", "corr"] as const) near(`norm.${k}`, now.norm[k], committed.norm[k], CHECK.NORM_TOL);
  return out;
}


/** The command: writes estimates.json, or with `check` compares a recomputation with it. Returns the exit code. */
export async function runEstimate(options: EstimateOptions & { check?: boolean } = {}): Promise<number> {
  let now: Estimates;
  try {
    now = await estimate(options);
  } catch (error) {
    if (error instanceof HardStop) {
      console.error(`hard stop ${error.message}; nothing was written`);
      return 1;
    }
    throw error;
  }
  if (options.check) {
    const problems = compareEstimates(now, readEstimates());
    for (const p of problems) console.error(p);
    console.log(problems.length === 0 ? "estimates.json matches the recomputation" : "estimates.json differs");
    return problems.length === 0 ? 0 : 1;
  }
  writeEstimates(now);
  console.log(`A1 p ${now.conditions.A1.value} (${now.conditions.A1.met ? "met" : "not met"}), A2 p ${now.conditions.A2.value} (${now.conditions.A2.met ? "met" : "not met"})`);
  return 0;
}
