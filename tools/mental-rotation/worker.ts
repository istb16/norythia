// Worker thread of the mental rotation estimate and calibration (tasks.ts):
// runs each task it is sent and replies with the result.
import { parentPort, workerData } from "node:worker_threads";
import { runTask, type Setup, type Task } from "./tasks.ts";

const port = parentPort;
if (!port) throw new Error("worker.ts runs as a worker thread of tasks.ts");

const setup = workerData as Setup;

port.on("message", (task: Task) => {
  port.postMessage(runTask(setup, task));
});
