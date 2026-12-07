import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { buildCalibration, calibrationTasks, runCalibration, summarizeCalibration } from "./calibration.ts";
import { CALIBRATION, SEEDS } from "./rule.ts";
import type { Reply, Setup } from "./tasks.ts";

type CalReply = Extract<Reply, { kind: "cal" }>;

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

/** A reply whose p-values tell its index: A1 below ALPHA, A2 above it; the refits failed equal the index. */
function reply(i: number, failed = false): CalReply {
  if (failed) return { id: i, kind: "cal", failure: "H2", srmsr: null, exchangeability: null, pA1: null, pA2: null, refits: { total: 4, failed: 0 } };
  return { id: i, kind: "cal", failure: null, srmsr: 0.1, exchangeability: 0.2, pA1: i / 1000, pA2: 0.5 + i / 1000, refits: { total: 4, failed: i } };
}

describe("calibration tasks and their summary (#13)", () => {
  it("orders the tasks: calibration datasets, then each power design, with their salts", () => {
    const tasks = calibrationTasks(3, 2);
    expect(tasks.map((t) => (t.kind === "cal" ? [t.id, t.salt, t.misfit.kind] : null))).toEqual([
      [0, `${SEEDS.CALIBRATION}0`, "none"],
      [1, `${SEEDS.CALIBRATION}1`, "none"],
      [2, `${SEEDS.CALIBRATION}2`, "none"],
      [3, `${SEEDS.POWER}A1:0`, "A1"],
      [4, `${SEEDS.POWER}A1:1`, "A1"],
      [5, `${SEEDS.POWER}A2:0`, "A2"],
      [6, `${SEEDS.POWER}A2:1`, "A2"],
    ]);
    expect(CALIBRATION.POWER_DESIGNS).toEqual(["A1", "A2"]);
  });

  it("slices the replies into the groups, leaves failed first fits out, and matches each design with its own p", () => {
    // 3 calibration datasets (the second failed), then A1 × 2, then A2 × 2 (the second failed).
    const replies = [reply(0), reply(1, true), reply(2), reply(3), reply(4), reply(5), reply(6, true)];
    const s = summarizeCalibration(replies, { datasets: 3, powerDatasets: 2, refits: 4 });
    expect(s.calibration).toMatchObject({ failedFits: 1, refits: { total: 8, failed: 2 }, p: { A1: [0, null, 0.002], A2: [0.5, null, 0.502] } });
    expect(s.calibration.A1).toMatchObject({ datasets: 2, rejects: 2, share: 1, bound: CALIBRATION.MAX_REJECT_SHARE, pass: false });
    expect(s.calibration.A2).toMatchObject({ datasets: 2, rejects: 0, share: 0, pass: true });
    // A1: replies 3 and 4; the matching condition is A1 (below ALPHA), the other A2.
    expect(s.power.A1).toMatchObject({ failedFits: 0, refits: { total: 8, failed: 7 }, p: { A1: [0.003, 0.004], A2: [0.503, 0.504] } });
    expect(s.power.A1.matching).toMatchObject({ datasets: 2, rejects: 2, share: 1, bound: CALIBRATION.POWER_MIN_SHARE, pass: true });
    expect(s.power.A1.other).toMatchObject({ datasets: 2, rejects: 0 });
    // A2: replies 5 and 6 (6 failed); the matching condition is A2 (above ALPHA), the other A1.
    expect(s.power.A2).toMatchObject({ failedFits: 1, refits: { total: 4, failed: 5 }, p: { A1: [0.005, null], A2: [0.505, null] } });
    expect(s.power.A2.matching).toMatchObject({ datasets: 1, rejects: 0, share: 0, pass: false });
    expect(s.power.A2.other).toMatchObject({ datasets: 1, rejects: 1, share: 1 });
  });

  it("rejects replies that do not fill the groups", () => {
    expect(() => summarizeCalibration([reply(0), reply(1)], { datasets: 1, powerDatasets: 1, refits: 4 })).toThrow(/2 replies for 1 \+ 2 × 1 datasets/);
  });
});

describe("sim:symmetry-span:calibration stops", () => {
  // Set size 2 far below every θ: in 60 persons all its trials fall in the top category (as in tasks.test.ts).
  const shape = { m: [2, 3, 4, 5] };
  const ceiling: Setup = {
    shape,
    params: [Math.log(1.2), -20, -20, Math.log(0.9), -1.5, -0.5, 0.5, Math.log(0.8), -1, -0.2, 0.4, 1.2, Math.log(0.7), -0.5, 0, 0.5, 1, 1.8],
    layout: { itemOf: [0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3], occurrenceOf: [0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1, 2] },
    n: 60,
    cat: [],
    logLik: [],
    refits: 1,
  };

  it("stops before any dataset when the fit it simulates from fails H2", async () => {
    await expect(buildCalibration({ workers: 1, datasets: 1, powerDatasets: 1, refits: 1, maxIter: 3 })).rejects.toThrow(/fails H2/);
  }, 120_000);

  it("rethrows an error that is not a named stop, and writes nothing", async () => {
    const dir = mkdtempSync(join(tmpdir(), "sspan-cal-"));
    dirs.push(dir);
    const out = pathToFileURL(join(dir, "calibration-record.json"));
    await expect(runCalibration({ workers: 1, datasets: 1, powerDatasets: 1, refits: 1, maxIter: 3, out, log: () => {}, error: () => {} })).rejects.toThrow(/fails H2/);
    expect(existsSync(out)).toBe(false);
  }, 120_000);

  it.each([1, 2])("exits 1 on a trial without variance, names it, and writes nothing (%i worker(s))", async (workers) => {
    const dir = mkdtempSync(join(tmpdir(), "sspan-cal-"));
    dirs.push(dir);
    const out = pathToFileURL(join(dir, "calibration-record.json"));
    const errors: string[] = [];
    const logs: string[] = [];
    const code = await runCalibration({ workers, datasets: 1, powerDatasets: 1, refits: 1, setup: ceiling, out, log: (l) => logs.push(l), error: (l) => errors.push(l) });
    expect(code).toBe(1);
    expect(errors).toHaveLength(2);
    // With 2 workers, whichever of the 3 datasets stops first is named.
    const salts = [`${SEEDS.CALIBRATION}0`, ...(workers === 1 ? [] : [`${SEEDS.POWER}A1:0`, `${SEEDS.POWER}A2:0`])];
    const match = /^stopped: trial 1 has no variance in the dataset with salt "([^"]+)" \(seed \d+\); the pre-registration does not define this case$/.exec(errors[0] ?? "");
    expect(salts).toContain(match?.[1]);
    expect(errors[1]).toBe("nothing was written");
    expect(logs).toEqual([]);
    expect(existsSync(out)).toBe(false);
  }, 60_000);
});
