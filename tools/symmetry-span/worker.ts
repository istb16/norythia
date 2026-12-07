// Worker thread of the symmetry span estimate and calibration (tasks.ts):
// runs each task it is sent and replies with the result. A ZeroVarianceStop
// is sent as a message, so the main thread rejects with the same class (an
// error thrown across the thread boundary loses it).
import { parentPort, workerData } from "node:worker_threads";
import { ZeroVarianceStop } from "./fit.ts";
import { runTask, type Setup, type StopMessage, type Task } from "./tasks.ts";

const port = parentPort;
if (!port) throw new Error("worker.ts runs as a worker thread of tasks.ts");

const setup = workerData as Setup;

port.on("message", (task: Task) => {
  try {
    port.postMessage(runTask(setup, task));
  } catch (e) {
    if (!(e instanceof ZeroVarianceStop)) throw e;
    const stop: StopMessage = { stop: "zero-variance", trial: e.trial, dataset: e.dataset };
    port.postMessage(stop);
  }
});
