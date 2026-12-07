import { describe, expect, it } from "vitest";
import { rngFor } from "../../src/core/irt/rng.ts";
import { GRID, simulate } from "./estimate.ts";
import { ZeroVarianceStop } from "./fit.ts";
import { DESIGN } from "./rule.ts";
import { calibrationDataset, powerMisfit, runTask, runTasks, type Setup, type Task } from "./tasks.ts";

const shape = { m: [2, 3, 4, 5] };
const params = [
  Math.log(1.2), -2, -1,
  Math.log(0.9), -1.5, -0.5, 0.5,
  Math.log(0.8), -1, -0.2, 0.4, 1.2,
  Math.log(0.7), -0.5, 0, 0.5, 1, 1.8,
];
const layout = { itemOf: [0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3], occurrenceOf: [0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1, 2] };
const n = 150;
const setup: Setup = {
  shape,
  params,
  layout,
  n,
  cat: Array.from(simulate(shape, params, layout, n, rngFor(3, "tasks")).cat),
  // Smooth prior-free rows on the grid, one per person.
  logLik: Array.from({ length: 60 }, (_, i) => GRID.map((t) => -0.5 * (t - (i - 30) / 15) ** 2)),
  refits: 2,
};

const tasks: Task[] = [
  { id: 0, kind: "gof", b: 0 },
  { id: 1, kind: "restart", i: 0 },
  { id: 2, kind: "norm", b: 0 },
  { id: 3, kind: "cal", salt: "cal:0", misfit: { kind: "none" } },
  { id: 4, kind: "gof", b: 1 },
  { id: 5, kind: "restart", i: 1 },
  { id: 6, kind: "norm", b: 1 },
  { id: 7, kind: "cal", salt: "power:A2:0", misfit: powerMisfit("A2", DESIGN.SET_SIZES) },
  { id: 8, kind: "cal", salt: "power:A1:0", misfit: powerMisfit("A1", DESIGN.SET_SIZES) },
];

describe("symmetry span task pool (#13)", () => {
  it("gives the same replies, in task order, with 1 and with 2 workers", async () => {
    const progress: number[] = [];
    const one = await runTasks(setup, tasks, 1, (done) => progress.push(done));
    const two = await runTasks(setup, tasks, 2);
    expect(one.map((r) => [r.id, r.kind])).toEqual(tasks.map((t) => [t.id, t.kind]));
    expect(two).toEqual(one);
    expect(progress).toEqual(tasks.map((_, i) => i + 1));
    // Each reply is the task run on its own, so no reply depends on another task.
    expect(runTask(setup, tasks[7] as Task)).toEqual(one[7]);
    const cal = one[3] as Extract<(typeof one)[number], { kind: "cal" }>;
    expect(cal).toEqual({ ...calibrationDataset(setup, "cal:0", { kind: "none" }), id: 3 });
    expect(cal.refits.total).toBe(2);
  }, 120_000);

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

describe("a simulated trial without variance (not a counted failure)", () => {
  // Set size 2 far below every θ: in 60 persons all its trials fall in the top category, and the fit still passes H2 and H4.
  const ceiling: Setup = { ...setup, n: 60, params: [Math.log(1.2), -20, -20, ...params.slice(3)], cat: [], logLik: [], refits: 1 };
  const named = /^trial 1 has no variance in the dataset with salt "gof:0" \(seed \d+\); the pre-registration does not define this case$/;

  it.each([1, 2])("rejects with a ZeroVarianceStop naming the trial and the dataset (%i worker(s))", async (workers) => {
    const gof: Task[] = [{ id: 0, kind: "gof", b: 0 }, { id: 1, kind: "norm", b: 0 }];
    const run = runTasks({ ...ceiling, logLik: setup.logLik }, gof, workers);
    await expect(run).rejects.toBeInstanceOf(ZeroVarianceStop);
    await expect(runTasks({ ...ceiling, logLik: setup.logLik }, gof, workers)).rejects.toThrow(named);
  }, 60_000);

  it("names a calibration dataset by its salt", () => {
    expect(() => calibrationDataset(ceiling, "cal:0", { kind: "none" })).toThrow(/^trial 1 has no variance in the dataset with salt "cal:0" \(seed \d+\);/);
  });
});

describe("power designs", () => {
  it("builds A1 and A2 from the frozen constants", () => {
    expect(powerMisfit("A2", DESIGN.SET_SIZES)).toMatchObject({ kind: "A2" });
    // The second group (set sizes 4 and 5) by index in the set sizes.
    expect(powerMisfit("A1", DESIGN.SET_SIZES)).toMatchObject({ kind: "A1", second: [2, 3] });
  });

  it("throws on an unknown design", () => {
    expect(() => powerMisfit("A3", DESIGN.SET_SIZES)).toThrow(/unknown power design A3/);
  });

  it("throws when the two groups of A1 do not cover the set sizes", () => {
    expect(() => powerMisfit("A1", [2, 3, 4])).toThrow(/must cover the set sizes/);
    expect(() => powerMisfit("A1", [2, 3, 4, 5, 6])).toThrow(/must cover the set sizes/);
  });
});
