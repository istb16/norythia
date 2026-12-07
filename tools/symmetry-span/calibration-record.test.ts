import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import { CALIBRATION_CODE_FILES, CALIBRATION_RECORD_URL, calibrationCodeHash, rejectShare, type CalibrationRecord } from "./calibration.ts";
import { estimateInputsHash } from "./estimates.ts";
import { preregCommit } from "./prereg-check.ts";
import { CALIBRATION, SEEDS } from "./rule.ts";

const record = JSON.parse(readFileSync(CALIBRATION_RECORD_URL, "utf8")) as CalibrationRecord;

describe("calibration-record.json (the check of the A1/A2 bootstrap, #13)", () => {
  it("holds the frozen constants, the seed, the pre-registration commit and the input hash", () => {
    expect(record.constants).toEqual(JSON.parse(JSON.stringify(CALIBRATION)));
    expect(record.seed).toBe(SEEDS.SEED);
    expect(record.prereg.commit).toBe(preregCommit());
    expect(record.estimatesInputsHash).toBe(estimateInputsHash());
  });

  it("was computed by the current estimator and simulation code (rerun npm run sim:symmetry-span:calibration after a change)", () => {
    expect(record.codeHash).toBe(calibrationCodeHash());
  });

  it("the code hash covers each file, ignores CRLF line ends, and changes with any file's text", () => {
    const names = CALIBRATION_CODE_FILES.map((url) => url.pathname.split("/").slice(-2).join("/"));
    for (const file of ["symmetry-span/estimate.ts", "symmetry-span/fit.ts", "symmetry-span/gof.ts", "symmetry-span/tasks.ts", "symmetry-span/worker.ts", "symmetry-span/calibration.ts", "symmetry-span/gpcm.ts", "symmetry-span/eap.ts", "irt/rng.ts"]) {
      expect(names).toContain(file);
    }
    const dir = mkdtempSync(join(tmpdir(), "sspan-code-"));
    try {
      const a = pathToFileURL(join(dir, "a.ts"));
      const b = pathToFileURL(join(dir, "b.ts"));
      writeFileSync(a, "export const x = 1;\nexport const y = 2;\n");
      writeFileSync(b, "export const z = 3;\n");
      const lf = calibrationCodeHash([a, b]);
      writeFileSync(a, "export const x = 1;\r\nexport const y = 2;\r\n");
      expect(calibrationCodeHash([a, b])).toBe(lf);
      writeFileSync(b, "export const z = 4;\n");
      expect(calibrationCodeHash([a, b])).not.toBe(lf);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("the calibration bound is the rounded ALPHA + SE_FACTOR·√(ALPHA(1 − ALPHA)/DATASETS)", () => {
    const { ALPHA, SE_FACTOR, DATASETS, MAX_REJECT_SHARE } = CALIBRATION;
    expect(Math.round((ALPHA + SE_FACTOR * Math.sqrt((ALPHA * (1 - ALPHA)) / DATASETS)) * 1000) / 1000).toBe(MAX_REJECT_SHARE);
  });

  it("the calibration shares are recomputed from the p-values and judged against the bound", () => {
    const c = record.calibration;
    expect(c.p.A1).toHaveLength(CALIBRATION.DATASETS);
    expect(c.p.A2).toHaveLength(CALIBRATION.DATASETS);
    for (const id of ["A1", "A2"] as const) {
      const row = rejectShare(c.p[id]);
      expect(c[id]).toMatchObject(row);
      expect(c[id].datasets + c.failedFits).toBe(CALIBRATION.DATASETS);
      expect(c[id].bound).toBe(CALIBRATION.MAX_REJECT_SHARE);
      expect(c[id].pass).toBe(row.share <= CALIBRATION.MAX_REJECT_SHARE);
    }
    expect(c.refits.total).toBe((CALIBRATION.DATASETS - c.failedFits) * CALIBRATION.REFITS);
  });

  it("the power shares are recomputed from the p-values and judged against the minimum", () => {
    for (const design of CALIBRATION.POWER_DESIGNS as readonly ("A1" | "A2")[]) {
      const p = record.power[design];
      expect(p.p.A1).toHaveLength(CALIBRATION.POWER_DATASETS);
      const matching = rejectShare(p.p[design]);
      expect(p.matching).toMatchObject(matching);
      expect(p.matching.bound).toBe(CALIBRATION.POWER_MIN_SHARE);
      expect(p.matching.pass).toBe(matching.share >= CALIBRATION.POWER_MIN_SHARE);
      expect(p.other).toEqual(rejectShare(p.p[design === "A1" ? "A2" : "A1"]));
    }
  });

  it("every p is a valid bootstrap p with REFITS refits", () => {
    const all = [record.calibration.p, record.power.A1.p, record.power.A2.p].flatMap((p) => [...p.A1, ...p.A2]).filter((x): x is number => x !== null);
    for (const p of all) {
      expect(p).toBeGreaterThanOrEqual(1 / (CALIBRATION.REFITS + 1) - 1e-4);
      expect(p).toBeLessThanOrEqual(1);
    }
  });
});
