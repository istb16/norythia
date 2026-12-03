// Worker thread of the number-series simulation (design.ts): runs each task it
// is sent and replies with the result's arrays.
import { parentPort, workerData } from "node:worker_threads";
import { runTask, type SimTask, type TaskReply } from "./tasks.ts";
import type { SimSetup } from "./simulate.ts";

const port = parentPort;
if (!port) throw new Error("worker.ts runs as a worker thread of design.ts");

const setup = workerData as SimSetup;

port.on("message", (task: SimTask) => {
  const reply: TaskReply = runTask(setup, task);
  port.postMessage(
    reply,
    reply.arrays.map((a) => a.buffer as ArrayBuffer),
  );
});
