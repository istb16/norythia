import { availableParallelism } from "node:os";
import { Worker } from "node:worker_threads";
import { rngFor } from "../../src/core/irt/rng.ts";
import { fitMarginal } from "../norms/latent.ts";
import { curvature, fitEm, GRID, makeProblem, passesH2, passesH3, restartParams, simulate, zeroVarianceItem, type Misfit, type Responses } from "./estimate.ts";
import { bootstrapP, srmsr, sumCdfDistance } from "./fit.ts";
import { CALIBRATION, SEEDS } from "./rule.ts";

/**
 * The repeated fits of the vocabulary estimate and calibration (#13), as
 * tasks a pool of worker threads runs. Every task draws only from
 * `rngFor(SEEDS.SEED, salt)` with this task's own salt, so the results do not
 * depend on the number of workers or the order in which tasks finish.
 *
 * A bootstrap or calibration dataset with an item without variance among its
 * observed responses is not refitted (`ZERO_VARIANCE.BOOTSTRAP`); a refit that
 * fails H2, H3 or H4 has no statistics. All three are failed refits, left out
 * of both counts of p and counted in the failed-refit share.
 */

const WORKER_URL = new URL("./worker.ts", import.meta.url);

export type Failure = "H2" | "H3" | "H4" | "zero-variance" | null;

export interface Judged {
  failure: Failure;
  srmsr: number | null;
  distance: number | null;
  params: Float64Array | null;
}

/** Fits `data` and computes both statistics when every item varies and the fit passes H2, H3 and H4. */
export function judge(data: Responses): Judged {
  if (zeroVarianceItem(data) !== null) return { failure: "zero-variance", srmsr: null, distance: null, params: null };
  const problem = makeProblem(data);
  const fit = fitEm(problem);
  if (!passesH2(fit)) return { failure: "H2", srmsr: null, distance: null, params: null };
  if (!passesH3(fit.params, data.J)) return { failure: "H3", srmsr: null, distance: null, params: null };
  if (!curvature(problem, fit.params).negativeDefinite) return { failure: "H4", srmsr: null, distance: null, params: null };
  return { failure: null, srmsr: srmsr(data, fit.params), distance: sumCdfDistance(data, fit.params), params: fit.params };
}

/** The data as plain arrays, for the worker threads. */
export interface Setup {
  n: number;
  J: number;
  x: number[];
  group: number[];
  /** The fitted parameters (full precision) the bootstrap simulates from. */
  params: number[];
  /** Prior-free log-likelihood rows on the grid, one per person, and each person's sample (norm bootstrap). */
  logLik: number[][];
  /** Refits per calibration or power dataset. */
  refits: number;
}

export const responsesOf = (setup: Pick<Setup, "n" | "J" | "x" | "group">): Responses => ({ n: setup.n, J: setup.J, x: Int8Array.from(setup.x), group: Uint8Array.from(setup.group) });

export type Task =
  | { id: number; kind: "gof"; b: number }
  | { id: number; kind: "restart"; i: number }
  | { id: number; kind: "norm"; b: number }
  | { id: number; kind: "cal"; salt: string; misfit: Misfit };

export type GofReply = { id: number; kind: "gof"; failure: Failure; srmsr: number | null; distance: number | null };
export type CalReply = {
  id: number;
  kind: "cal";
  /** The dataset itself had an item without variance, or its fit failed; it has no p. */
  failure: Failure;
  srmsr: number | null;
  distance: number | null;
  pA1: number | null;
  pA2: number | null;
  refits: { total: number; failed: number };
};

export type Reply =
  | GofReply
  | { id: number; kind: "restart"; value: number; converged: boolean; iterations: number; gradMax: number }
  | { id: number; kind: "norm"; mean: number; sd: number }
  | CalReply;

/**
 * Person indices of a norm resample: within each sample, one uniform per
 * person (the free sample's persons first, then the reference sample's), so
 * each sample keeps its size.
 */
export function resampleWithinSamples(group: readonly number[], salt: string): number[] {
  const rng = rngFor(SEEDS.SEED, salt);
  const out: number[] = [];
  for (const g of [0, 1]) {
    const members = group.flatMap((v, i) => (v === g ? [i] : []));
    for (let k = 0; k < members.length; k++) out.push(members[Math.min(members.length - 1, Math.floor(rng() * members.length))] as number);
  }
  return out;
}

/**
 * One calibration or power dataset: simulated with `salt`, fitted, then judged
 * with `refits` refits salted `salt + ":" + b`.
 */
export function calibrationDataset(setup: Setup, salt: string, misfit: Misfit): CalReply {
  const base = responsesOf(setup);
  const data = simulate(base, setup.params, rngFor(SEEDS.SEED, salt), misfit);
  const first = judge(data);
  if (first.failure !== null || first.params === null) {
    return { id: -1, kind: "cal", failure: first.failure, srmsr: null, distance: null, pA1: null, pA2: null, refits: { total: setup.refits, failed: 0 } };
  }
  const inner = Array.from({ length: setup.refits }, (_, b) => judge(simulate(base, first.params as Float64Array, rngFor(SEEDS.SEED, `${salt}:${b}`))));
  return {
    id: -1,
    kind: "cal",
    failure: null,
    srmsr: first.srmsr,
    distance: first.distance,
    pA1: bootstrapP(first.srmsr as number, inner.map((j) => j.srmsr)),
    pA2: bootstrapP(first.distance as number, inner.map((j) => j.distance)),
    refits: { total: setup.refits, failed: inner.filter((j) => j.failure !== null).length },
  };
}

export function runTask(setup: Setup, task: Task): Reply {
  switch (task.kind) {
    case "gof": {
      const j = judge(simulate(responsesOf(setup), setup.params, rngFor(SEEDS.SEED, `${SEEDS.GOF}${task.b}`)));
      return { id: task.id, kind: "gof", failure: j.failure, srmsr: j.srmsr, distance: j.distance };
    }
    case "restart": {
      const fit = fitEm(makeProblem(responsesOf(setup)), { start: restartParams(setup.J, rngFor(SEEDS.SEED, `${SEEDS.RESTART}${task.i}`)) });
      return { id: task.id, kind: "restart", value: fit.value, converged: fit.converged, iterations: fit.iterations, gradMax: fit.gradMax };
    }
    case "norm": {
      const rows = resampleWithinSamples(setup.group, `${SEEDS.NORM}${task.b}`).map((i) => setup.logLik[i] as number[]);
      const fit = fitMarginal(rows, GRID);
      return { id: task.id, kind: "norm", mean: fit.mean, sd: fit.sd };
    }
    case "cal":
      return { ...calibrationDataset(setup, task.salt, task.misfit), id: task.id };
    default:
      throw new Error(`unknown task kind ${(task as { kind: unknown }).kind}`);
  }
}

/** Runs the tasks on `workers` threads (in this thread when 1); replies in task order. */
export async function runTasks(setup: Setup, tasks: readonly Task[], workers: number = availableParallelism(), onReply?: (done: number) => void, workerUrl: URL = WORKER_URL): Promise<Reply[]> {
  const out = new Array<Reply>(tasks.length);
  const count = Math.max(1, Math.min(workers, tasks.length));
  let done = 0;
  if (count === 1) {
    for (const task of tasks) {
      out[task.id] = runTask(setup, task);
      onReply?.(++done);
    }
    return out;
  }
  const queue = [...tasks];
  const pool = Array.from({ length: count }, () => new Worker(workerUrl, { workerData: setup }));
  try {
    await Promise.all(
      pool.map(
        (worker) =>
          new Promise<void>((resolve, reject) => {
            let finished = false;
            const next = () => {
              const task = queue.shift();
              if (!task) {
                finished = true;
                resolve();
                return;
              }
              worker.postMessage(task);
            };
            worker.on("message", (reply: Reply) => {
              out[reply.id] = reply;
              onReply?.(++done);
              next();
            });
            worker.on("error", reject);
            worker.on("exit", (code) => {
              if (!finished) reject(new Error(`a worker stopped with code ${code} before its tasks were done`));
            });
            next();
          }),
      ),
    );
  } finally {
    await Promise.all(pool.map((worker) => worker.terminate()));
  }
  return out;
}

/** The power designs of the calibration, from the frozen constants. */
export function powerMisfit(design: string): Misfit {
  if (design === "A2") return { kind: "A2", df: CALIBRATION.A2_CHI_SQUARE_DF };
  if (design === "A1") return { kind: "A1", correlation: CALIBRATION.A1_FACTOR_CORRELATION };
  throw new Error(`unknown power design ${design}`);
}
