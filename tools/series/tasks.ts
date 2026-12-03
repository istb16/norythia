import { availableParallelism } from "node:os";
import { Worker } from "node:worker_threads";
import { makeFormSim, simulateSessions, simulateTableReplications, type FormSim, type Scene, type SimSetup } from "./simulate.ts";

/**
 * Units of simulation work, run in this thread or spread over worker threads.
 * Every replication has its own stream, so results do not depend on the
 * number of workers or the split into tasks.
 */
export type SimTask =
  | { id: number; kind: "table"; k: number; r0: number; r1: number }
  | { id: number; kind: "sessions"; k: number; scene: Scene; theta: number | "normal"; r0: number; r1: number };

/** A task's result: for a table, one array per node; for sessions, the true θ and the EAP. */
export interface TaskReply {
  id: number;
  arrays: Float64Array[];
}

const sims = new WeakMap<SimSetup, Map<number, FormSim>>();

function formSim(setup: SimSetup, k: number): FormSim {
  let byK = sims.get(setup);
  if (!byK) {
    byK = new Map();
    sims.set(setup, byK);
  }
  let sim = byK.get(k);
  if (!sim) {
    sim = makeFormSim(setup, k);
    byK.set(k, sim);
  }
  return sim;
}

export function runTask(setup: SimSetup, task: SimTask): TaskReply {
  const sim = formSim(setup, task.k);
  if (task.kind === "table") return { id: task.id, arrays: simulateTableReplications(sim, task.r0, task.r1) };
  const { theta, eap } = simulateSessions(sim, task.scene, task.theta, task.r0, task.r1);
  return { id: task.id, arrays: [theta, eap] };
}

export const WORKER_URL = new URL("./worker.ts", import.meta.url);

/**
 * Runs `tasks` and returns their replies by task id. `workers` = 1 runs them
 * in this thread. A worker that fails, or stops (with any code) before the
 * queue is empty, rejects the whole run. `workerUrl` exists for the tests.
 */
export async function runTasks(
  setup: SimSetup,
  tasks: readonly SimTask[],
  workers: number = availableParallelism(),
  workerUrl: URL = WORKER_URL,
): Promise<TaskReply[]> {
  const out = new Array<TaskReply>(tasks.length);
  const count = Math.max(1, Math.min(workers, tasks.length));
  if (count === 1) {
    for (const task of tasks) out[task.id] = runTask(setup, task);
    return out;
  }
  const queue = [...tasks];
  const pool = Array.from({ length: count }, () => new Worker(workerUrl, { workerData: setup }));
  try {
    await Promise.all(
      pool.map(
        (worker) =>
          new Promise<void>((resolve, reject) => {
            let done = false;
            const next = () => {
              const task = queue.shift();
              if (!task) {
                done = true;
                resolve();
                return;
              }
              worker.postMessage(task);
            };
            worker.on("message", (reply: TaskReply) => {
              out[reply.id] = reply;
              next();
            });
            worker.on("error", reject);
            worker.on("exit", (code) => {
              if (!done) reject(new Error(`a worker stopped with code ${code} before its tasks were done`));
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
