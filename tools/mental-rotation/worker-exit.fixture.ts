// A worker for tasks.test.ts: stops with code 0 on its first task, without replying.
import { parentPort } from "node:worker_threads";

parentPort?.on("message", () => process.exit(0));
