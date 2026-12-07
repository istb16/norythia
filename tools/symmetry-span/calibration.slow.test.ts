import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { calibrationCodeHash, calibrationSetup, runCalibration, type CalibrationRecord } from "./calibration.ts";
import { preregCommit } from "./prereg-check.ts";
import { CALIBRATION, DESIGN, SEEDS } from "./rule.ts";
import { calibrationDataset, powerMisfit } from "./tasks.ts";

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

// Fits the real online sample and simulates every dataset twice, so it stays out of npm test.
describe("sim:symmetry-span:calibration on a small size", () => {
  it("writes the record, and each p is that of the dataset with its own salt and design", async () => {
    const dir = mkdtempSync(join(tmpdir(), "sspan-cal-"));
    dirs.push(dir);
    const out = pathToFileURL(join(dir, "calibration-record.json"));
    const lines: string[] = [];
    const sizes = { datasets: 1, powerDatasets: 2, refits: 2 };
    const code = await runCalibration({ workers: 2, ...sizes, out, log: (l) => lines.push(l) });
    expect(code).toBe(0);
    const record = JSON.parse(readFileSync(out, "utf8")) as CalibrationRecord;
    expect(Object.keys(record)).toEqual(["prereg", "estimatesInputsHash", "codeHash", "constants", "seed", "calibration", "power", "workers", "seconds"]);
    expect(record).toMatchObject({ prereg: { commit: preregCommit() }, codeHash: calibrationCodeHash(), constants: { ...CALIBRATION }, seed: SEEDS.SEED, workers: 2 });
    expect(record.calibration.p.A1.length).toBe(1);
    expect(record.power.A1.p.A1.length).toBe(2);
    expect(record.power.A2.p.A2.length).toBe(2);
    expect(lines.at(-1)).toMatch(/wrote .*calibration-record\.json/);

    // The same datasets, one by one, with the salts and designs of the plan.
    const setup = calibrationSetup(sizes.refits);
    const round = (p: number | null) => (p === null ? null : Math.round(p * 1e4) / 1e4);
    const direct = (salt: string, design: "none" | "A1" | "A2") => calibrationDataset(setup, salt, design === "none" ? { kind: "none" } : powerMisfit(design, DESIGN.SET_SIZES));
    const groups = [
      { at: record.calibration, rows: [direct(`${SEEDS.CALIBRATION}0`, "none")] },
      { at: record.power.A1, rows: [0, 1].map((r) => direct(`${SEEDS.POWER}A1:${r}`, "A1")) },
      { at: record.power.A2, rows: [0, 1].map((r) => direct(`${SEEDS.POWER}A2:${r}`, "A2")) },
    ];
    for (const { at, rows } of groups) {
      expect(at.p).toEqual({ A1: rows.map((r) => round(r.pA1)), A2: rows.map((r) => round(r.pA2)) });
      expect(at.failedFits).toBe(rows.filter((r) => r.failure !== null).length);
      expect(at.refits.total).toBe(rows.filter((r) => r.failure === null).length * sizes.refits);
    }
    // The matching condition of each design reads its own p column.
    const share = (ps: (number | null)[]) => {
      const valid = ps.filter((p): p is number => p !== null);
      return { datasets: valid.length, rejects: valid.filter((p) => p < CALIBRATION.ALPHA).length };
    };
    expect(record.power.A1.matching).toMatchObject(share(record.power.A1.p.A1));
    expect(record.power.A1.other).toMatchObject(share(record.power.A1.p.A2));
    expect(record.power.A2.matching).toMatchObject(share(record.power.A2.p.A2));
    expect(record.power.A2.other).toMatchObject(share(record.power.A2.p.A1));
  }, 300_000);
});
