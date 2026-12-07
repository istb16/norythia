import { availableParallelism } from "node:os";
import { Worker } from "node:worker_threads";
import { rngFor } from "../../src/core/irt/rng.ts";
import { fitMarginal } from "../norms/latent.ts";
import { GRID, fitEm, makeProblem, restartParams, simulate, type Misfit, type Responses, type Shape } from "./estimate.ts";
import { bootstrapP, inDataset, ZeroVarianceStop } from "./fit.ts";
import { judge, replicate, type Failure } from "./gof.ts";
import { CALIBRATION, SEEDS } from "./rule.ts";

/**
 * The repeated fits of the symmetry span estimate and calibration (#13), as
 * tasks a pool of worker threads runs. Every task draws only from
 * `rngFor(SEEDS.SEED, salt)` with its own salt, so the results do not depend
 * on the number of workers or the order in which tasks finish.
 */

const WORKER_URL = new URL("./worker.ts", import.meta.url);

export interface Setup {
  shape: Shape;
  /** The fitted parameters (full precision) the bootstrap simulates from. */
  params: number[];
  layout: Pick<Responses, "itemOf" | "occurrenceOf">;
  /** The real data (restarts) and its size (every simulated dataset has n persons). */
  n: number;
  cat: number[];
  /** Prior-free log-likelihood rows on the grid, one per person (norm bootstrap). */
  logLik: number[][];
  /** Refits per calibration or power dataset. */
  refits: number;
}

export type Task =
  | { id: number; kind: "gof"; b: number }
  | { id: number; kind: "restart"; i: number }
  | { id: number; kind: "norm"; b: number }
  | { id: number; kind: "cal"; salt: string; misfit: Misfit };

export type Reply =
  | { id: number; kind: "gof"; failure: Failure; srmsr: number | null; exchangeability: number | null; params: number[] | null }
  | { id: number; kind: "restart"; value: number; converged: boolean; iterations: number; gradMax: number }
  | { id: number; kind: "norm"; mean: number; sd: number }
  | {
      id: number;
      kind: "cal";
      /** The fit of the dataset itself failed H2 or H4; it has no p. */
      failure: Failure;
      srmsr: number | null;
      exchangeability: number | null;
      pA1: number | null;
      pA2: number | null;
      refits: { total: number; failed: number };
    };

/** How a stop names a simulated dataset: its salt, from which it can be simulated again. */
export const datasetName = (salt: string) => `the dataset with salt "${salt}" (seed ${SEEDS.SEED})`;

/** The message a worker sends instead of a reply when its task meets a `ZeroVarianceStop`. */
export interface StopMessage {
  stop: "zero-variance";
  trial: number;
  dataset: string | null;
}

/** Person indices of a resample with replacement: one uniform per person. */
export function resampleIndices(n: number, salt: string): number[] {
  const rng = rngFor(SEEDS.SEED, salt);
  return Array.from({ length: n }, () => Math.min(n - 1, Math.floor(rng() * n)));
}

/** One calibration or power dataset: simulated with `salt`, fitted, then judged with `refits` refits salted `salt + ":" + b`. */
export function calibrationDataset(setup: Pick<Setup, "shape" | "params" | "layout" | "n" | "refits">, salt: string, misfit: Misfit): Extract<Reply, { kind: "cal" }> {
  const { shape, layout, n } = setup;
  const data = simulate(shape, setup.params, layout, n, rngFor(SEEDS.SEED, salt), misfit);
  const first = inDataset(datasetName(salt), () => judge(shape, data));
  if (first.failure !== null || first.params === null) {
    return { id: -1, kind: "cal", failure: first.failure, srmsr: null, exchangeability: null, pA1: null, pA2: null, refits: { total: setup.refits, failed: 0 } };
  }
  const inner = Array.from({ length: setup.refits }, (_, b) =>
    inDataset(datasetName(`${salt}:${b}`), () => replicate(shape, first.params as Float64Array, layout, n, rngFor(SEEDS.SEED, `${salt}:${b}`))),
  );
  return {
    id: -1,
    kind: "cal",
    failure: null,
    srmsr: first.srmsr,
    exchangeability: first.exchangeability,
    pA1: bootstrapP(first.srmsr as number, inner.map((j) => j.srmsr)),
    pA2: bootstrapP(first.exchangeability as number, inner.map((j) => j.exchangeability)),
    refits: { total: setup.refits, failed: inner.filter((j) => j.failure !== null).length },
  };
}

export function runTask(setup: Setup, task: Task): Reply {
  const { shape, layout, n } = setup;
  switch (task.kind) {
    case "gof": {
      const salt = `${SEEDS.GOF}${task.b}`;
      const j = inDataset(datasetName(salt), () => replicate(shape, setup.params, layout, n, rngFor(SEEDS.SEED, salt)));
      return { id: task.id, kind: "gof", failure: j.failure, srmsr: j.srmsr, exchangeability: j.exchangeability, params: j.params ? Array.from(j.params) : null };
    }
    case "restart": {
      const data: Responses = { n, itemOf: layout.itemOf, occurrenceOf: layout.occurrenceOf, cat: Uint8Array.from(setup.cat) };
      const fit = fitEm(makeProblem(shape, data), { start: restartParams(shape, rngFor(SEEDS.SEED, `${SEEDS.RESTART}${task.i}`)) });
      return { id: task.id, kind: "restart", value: fit.value, converged: fit.converged, iterations: fit.iterations, gradMax: fit.gradMax };
    }
    case "norm": {
      const rows = resampleIndices(setup.logLik.length, `${SEEDS.NORM}${task.b}`).map((i) => setup.logLik[i] as number[]);
      const fit = fitMarginal(rows, GRID);
      return { id: task.id, kind: "norm", mean: fit.mean, sd: fit.sd };
    }
    case "cal":
      return { ...calibrationDataset(setup, task.salt, task.misfit), id: task.id };
    default:
      throw new Error(`unknown task kind ${(task as { kind: unknown }).kind}`);
  }
}

/**
 * Runs the tasks on `workers` threads (in this thread when 1); replies in
 * task order. A task that throws in a worker, or a worker that stops before
 * its tasks are done, rejects; a `ZeroVarianceStop` rejects as itself with
 * either count of threads. `workerUrl` is replaceable for the tests.
 */
export async function runTasks(
  setup: Setup,
  tasks: readonly Task[],
  workers: number = availableParallelism(),
  onReply?: (done: number) => void,
  workerUrl: URL = WORKER_URL,
): Promise<Reply[]> {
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
            worker.on("message", (reply: Reply | StopMessage) => {
              if ("stop" in reply) {
                reject(new ZeroVarianceStop(reply.trial, reply.dataset));
                return;
              }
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
export function powerMisfit(design: string, sizes: readonly number[]): Misfit {
  if (design === "A2") return { kind: "A2", occurrence: CALIBRATION.A2_SHIFTED_OCCURRENCE, shift: CALIBRATION.A2_THRESHOLD_SHIFT };
  if (design === "A1") {
    const first = CALIBRATION.A1_FIRST_SET_SIZES;
    const second = CALIBRATION.A1_SECOND_SET_SIZES;
    if ([...first, ...second].sort().join() !== [...sizes].sort().join()) throw new Error("the two groups of design A1 must cover the set sizes");
    return { kind: "A1", second: second.map((k) => sizes.indexOf(k)), correlation: CALIBRATION.A1_FACTOR_CORRELATION };
  }
  throw new Error(`unknown power design ${design}`);
}
