import { afterEach, describe, expect, it, vi } from "vitest";
import * as rng from "../../src/core/irt/rng.ts";
import { GRID, simulate } from "./estimate.ts";
import { judge } from "./gof.ts";
import { DESIGN, SEEDS } from "./rule.ts";
import { calibrationDataset, powerMisfit, resampleIndices, runTask, runTasks, type Setup, type Task } from "./tasks.ts";

// Every draw goes through this spy, so the tests see each seed and salt used.
vi.mock("../../src/core/irt/rng.ts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../src/core/irt/rng.ts")>();
  return { ...actual, rngFor: vi.fn(actual.rngFor) };
});

const shape = { m: [3, 3, 2, 2] };
const params = [
  Math.log(1.2), -1.5, -0.3, 1,
  Math.log(0.9), -1, 0, 1.2,
  Math.log(1.1), -0.5, 0.6,
  Math.log(0.8), -0.2, 0.9,
];
const n = 150;
const setup: Setup = {
  shape,
  params,
  n,
  cat: Array.from(simulate(shape, params, n, rng.rngFor(3, "tasks")).cat),
  // Smooth prior-free rows on the grid, one per person.
  logLik: Array.from({ length: 60 }, (_, i) => GRID.map((t) => -0.5 * (t - (i - 30) / 15) ** 2)),
  refits: 2,
};

const tasks: Task[] = [
  { id: 0, kind: "gof", b: 0 },
  { id: 1, kind: "restart", i: 0 },
  { id: 2, kind: "norm", b: 0 },
  { id: 3, kind: "cal", salt: `${SEEDS.CALIBRATION}0`, misfit: { kind: "none" } },
  { id: 4, kind: "gof", b: 1 },
  { id: 5, kind: "restart", i: 1 },
  { id: 6, kind: "norm", b: 1 },
  { id: 7, kind: "cal", salt: `${SEEDS.POWER}A2:0`, misfit: powerMisfit("A2") },
  { id: 8, kind: "cal", salt: `${SEEDS.POWER}A1:0`, misfit: powerMisfit("A1") },
];

afterEach(() => vi.mocked(rng.rngFor).mockClear());

describe("mental rotation task pool (#13)", () => {
  it("gives the same replies, in task order, with 1 and with 2 workers", async () => {
    const progress: number[] = [];
    const one = await runTasks(setup, tasks, 1, (done) => progress.push(done));
    const two = await runTasks(setup, tasks, 2);
    expect(one.map((r) => [r.id, r.kind])).toEqual(tasks.map((t) => [t.id, t.kind]));
    expect(two).toEqual(one);
    expect(progress).toEqual(tasks.map((_, i) => i + 1));
    expect(runTask(setup, tasks[7] as Task)).toEqual(one[7]);
    const cal = one[3] as Extract<(typeof one)[number], { kind: "cal" }>;
    expect(cal).toEqual({ ...calibrationDataset(setup, `${SEEDS.CALIBRATION}0`, { kind: "none" }), id: 3 });
    expect(cal.refits.total).toBe(2);
  }, 120_000);

  it("draws only from seed 132027 with this task's own salts", () => {
    for (const task of tasks) runTask(setup, task);
    const calls = vi.mocked(rng.rngFor).mock.calls;
    expect(calls.length).toBeGreaterThan(0);
    const own = [SEEDS.RESTART, SEEDS.GOF, SEEDS.NORM, SEEDS.CALIBRATION, SEEDS.POWER];
    for (const [seed, salt] of calls) {
      expect(seed).toBe(132027);
      expect(seed).not.toBe(132026);
      expect(own.some((prefix) => String(salt).startsWith(prefix)), String(salt)).toBe(true);
      // The symmetry span's salts are bare ("gof:", "cal:", ...); this task's carry "mrot:".
      expect(String(salt)).toMatch(/^mrot:/);
    }
    const salts = calls.map(([, salt]) => salt);
    expect(salts).toEqual(
      expect.arrayContaining(["mrot:gof:0", "mrot:restart:0", "mrot:norm:0", "mrot:cal:0", "mrot:cal:0:0", "mrot:cal:0:1", "mrot:power:A2:0", "mrot:power:A1:0:1"]),
    );
  });

  it("resamples persons with replacement, reproducibly", () => {
    const a = resampleIndices(500, "mrot:norm:3");
    expect(a).toEqual(resampleIndices(500, "mrot:norm:3"));
    expect(a).not.toEqual(resampleIndices(500, "mrot:norm:4"));
    expect(Math.min(...a)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...a)).toBeLessThan(500);
    expect(new Set(a).size).toBeLessThan(500);
  });

  it("rejects, and does not hang, when a task throws in a worker", async () => {
    const broken = [tasks[2] as Task, { id: 1, kind: "bogus" } as unknown as Task, { ...(tasks[6] as Task), id: 2 }];
    await expect(runTasks(setup, broken, 2)).rejects.toThrow(/unknown task kind bogus/);
    await expect(runTasks(setup, broken, 1)).rejects.toThrow(/unknown task kind bogus/);
  }, 60_000);

  it("rejects, and does not hang, when a worker stops with code 0 before its tasks are done", async () => {
    const exits = new URL("./worker-exit.fixture.ts", import.meta.url);
    const norms = [0, 1, 2].map((b): Task => ({ id: b, kind: "norm", b }));
    await expect(runTasks(setup, norms, 2, undefined, exits)).rejects.toThrow(/stopped with code 0 before its tasks were done/);
  }, 60_000);
});

describe("a simulated block without variance", () => {
  // Block 1 far below every θ: in 40 persons every response falls in its top category.
  const ceiling: Setup = { ...setup, n: 40, params: [Math.log(1.2), -30, -30, -30, ...params.slice(4)], refits: 2 };

  it("is a failed refit of the bootstrap, not a stop", () => {
    const reply = runTask(ceiling, { id: 0, kind: "gof", b: 0 });
    expect(reply).toMatchObject({ kind: "gof", failure: "zero-variance", srmsr: null, distance: null, params: null });
  });

  it("gives a calibration or power dataset no p (counted as not rejected by the summary)", () => {
    const reply = calibrationDataset(ceiling, `${SEEDS.POWER}A1:0`, powerMisfit("A1"));
    expect(reply).toMatchObject({ failure: "zero-variance", pA1: null, pA2: null });
  });

  it("is found before any fit", () => {
    const data = simulate(ceiling.shape, ceiling.params, 40, rng.rngFor(SEEDS.SEED, "mrot:test:ceiling"));
    expect(judge(ceiling.shape, data, 1).failure).toBe("zero-variance");
  });
});

describe("power designs", () => {
  it("builds A1 and A2 from the frozen constants", () => {
    expect(powerMisfit("A2")).toEqual({ kind: "A2", df: 4 });
    // The second group (the 8-alternative blocks) by index in the conditions.
    expect(powerMisfit("A1")).toEqual({ kind: "A1", second: [2, 3], correlation: 0.3 });
    expect(DESIGN.CONDITIONS.slice(2)).toEqual(["8-mixed", "8-paired"]);
  });

  it("throws on an unknown design or groups that do not cover the blocks", () => {
    expect(() => powerMisfit("A3")).toThrow(/unknown power design A3/);
    expect(() => powerMisfit("A1", ["2-mixed", "2-paired", "8-mixed"])).toThrow(/must cover the blocks/);
  });
});
