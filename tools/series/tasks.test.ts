import { describe, expect, it } from "vitest";
import { modelDifficulties } from "./difficulty.ts";
import { makeSetup } from "./simulate.ts";
import { runTasks, type SimTask } from "./tasks.ts";

const setup = makeSetup(modelDifficulties(), { tau: 0.6, sigmaW: 1, tauUpper: 1.6, altSd: 1.01 });
const scene = { name: "fixed", error: "independent" as const, unanswered: 0 };
const good = (id: number): SimTask => ({ id, kind: "sessions", k: 2, scene, theta: 0, r0: 0, r1: 5 });

describe("worker pool", () => {
  it("rejects, and does not hang, when a task throws in a worker", async () => {
    // k = 0 makes formModels throw inside the worker.
    const tasks: SimTask[] = [good(0), { ...good(1), k: 0 }, good(2), good(3)];
    await expect(runTasks(setup, tasks, 2)).rejects.toThrow(/k must be a positive integer/);
  }, 30_000);

  it("rejects, and does not hang, when a worker stops with code 0 before its tasks are done", async () => {
    const exits = new URL("./worker-exit.fixture.ts", import.meta.url);
    await expect(runTasks(setup, [good(0), good(1), good(2)], 2, exits)).rejects.toThrow(/stopped with code 0 before its tasks were done/);
  }, 30_000);

  it("fills every reply with 2 workers", async () => {
    const replies = await runTasks(setup, [good(0), good(1), good(2)], 2);
    expect(replies.map((r) => r.id)).toEqual([0, 1, 2]);
    expect(replies.every((r) => r.arrays[1]?.length === 5)).toBe(true);
  }, 30_000);
});
