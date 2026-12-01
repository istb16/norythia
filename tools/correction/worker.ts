// Worker thread of `simulateTablesParallel` (generate.ts): simulates the
// replications of each task it is sent and replies with their tables.
import { parentPort, workerData } from "node:worker_threads";
import { SESSION_MODES } from "../../src/core/session/engine.ts";
import { makeSimulation, simulateReplications, type WorkerReply, type WorkerSetup, type WorkerTask } from "./generate.ts";

const port = parentPort;
if (!port) throw new Error("worker.ts runs as a worker thread of generate.ts");

const setup = workerData as WorkerSetup;
const sim = makeSimulation(setup.inputs, setup.theta);

port.on("message", (task: WorkerTask) => {
  const tables = simulateReplications(sim, task.r0, task.r1);
  const reply: WorkerReply = { ...task, tables };
  port.postMessage(
    reply,
    SESSION_MODES.flatMap((mode) => tables[mode].map((values) => values.buffer as ArrayBuffer)),
  );
});
