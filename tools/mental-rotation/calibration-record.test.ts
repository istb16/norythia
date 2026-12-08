import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import { CALIBRATION_CODE_FILES, CALIBRATION_RECORD_URL, calibrationCodeHash, rejectShare, summarizeCalibration, type CalibrationRecord } from "./calibration.ts";
import { estimateInputsHash } from "./estimates.ts";
import { preregCommit } from "./prereg-check.ts";
import { CALIBRATION, SEEDS } from "./rule.ts";
import type { CalReply } from "./tasks.ts";

const record = JSON.parse(readFileSync(CALIBRATION_RECORD_URL, "utf8")) as CalibrationRecord;

describe("calibration-record.json (the check of the mental rotation A1/A2 bootstrap, #13)", () => {
  it("holds the frozen constants, the seed, the pre-registration commit and the input hash", () => {
    expect(record.constants).toEqual(JSON.parse(JSON.stringify(CALIBRATION)));
    expect(record.seed).toBe(SEEDS.SEED);
    expect(record.prereg.commit).toBe(preregCommit());
    expect(record.estimatesInputsHash).toBe(estimateInputsHash());
  });

  it("was computed by the current estimator and simulation code (rerun npm run sim:mental-rotation:calibration after a change)", () => {
    expect(record.codeHash).toBe(calibrationCodeHash());
  });

  it("the code hash covers each file, ignores CRLF line ends, and changes with any file's text", () => {
    const names = CALIBRATION_CODE_FILES.map((url) => url.pathname.split("/").slice(-2).join("/"));
    for (const file of ["mental-rotation/estimate.ts", "mental-rotation/collapse.ts", "mental-rotation/fit.ts", "mental-rotation/gof.ts", "mental-rotation/tasks.ts", "mental-rotation/worker.ts", "mental-rotation/calibration.ts", "symmetry-span/gpcm.ts", "irt/rng.ts"]) {
      expect(names).toContain(file);
    }
    const dir = mkdtempSync(join(tmpdir(), "mrot-code-"));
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

  it("the power shares are recomputed from the p-values, with a dataset without variance counted as not rejected", () => {
    for (const design of CALIBRATION.POWER_DESIGNS as readonly ("A1" | "A2")[]) {
      const p = record.power[design];
      expect(p.p.A1).toHaveLength(CALIBRATION.POWER_DATASETS);
      const matching = rejectShare(p.p[design], p.zeroVariance);
      expect(p.matching).toMatchObject(matching);
      expect(p.matching.bound).toBe(CALIBRATION.POWER_MIN_SHARE);
      expect(p.matching.pass).toBe(matching.share >= CALIBRATION.POWER_MIN_SHARE);
      expect(p.other).toEqual(rejectShare(p.p[design === "A1" ? "A2" : "A1"], p.zeroVariance));
    }
  });

  it("every p is a valid bootstrap p with at most REFITS refits", () => {
    const all = [record.calibration.p, record.power.A1.p, record.power.A2.p].flatMap((p) => [...p.A1, ...p.A2]).filter((x): x is number => x !== null);
    for (const p of all) {
      expect(p).toBeGreaterThanOrEqual(1 / (CALIBRATION.REFITS + 1) - 1e-4);
      expect(p).toBeLessThanOrEqual(1);
    }
  });
});

describe("summarizeCalibration", () => {
  const reply = (failure: CalReply["failure"], pA1: number | null, pA2: number | null, failed = 0): CalReply => ({
    id: 0,
    kind: "cal",
    failure,
    srmsr: null,
    distance: null,
    pA1,
    pA2,
    refits: { total: 4, failed },
  });

  it("leaves failed calibration fits out of the shares; counts a power dataset without variance as not rejected", () => {
    const replies = [
      reply(null, 0.01, 0.5, 1),
      reply("H2", null, null),
      reply(null, 0.6, 0.02),
      // Power A1: one rejecting, one without variance, one failed fit.
      reply(null, 0.01, 0.4),
      reply("zero-variance", null, null),
      reply("H4", null, null),
      // Power A2.
      reply(null, 0.3, 0.01),
      reply(null, 0.3, 0.2),
      reply(null, 0.3, 0.03),
    ];
    const s = summarizeCalibration(replies, { datasets: 3, powerDatasets: 3, refits: 4 });
    expect(s.calibration.failedFits).toBe(1);
    expect(s.calibration.refits).toEqual({ total: 8, failed: 1 });
    expect(s.calibration.A1).toMatchObject({ datasets: 2, rejects: 1, share: 0.5, pass: false });
    expect(s.power.A1).toMatchObject({ failedFits: 2, zeroVariance: 1 });
    expect(s.power.A1.matching).toMatchObject({ datasets: 2, rejects: 1, share: 0.5, pass: true });
    expect(s.power.A2.matching).toMatchObject({ datasets: 3, rejects: 2 });
    expect(() => summarizeCalibration(replies.slice(1), { datasets: 3, powerDatasets: 3, refits: 4 })).toThrow(/8 replies/);
  });
});
