import { describe, expect, it } from "vitest";
import { codeHash } from "./extract.ts";
import { CODE_URL, readCalibrationRecord } from "./calibration.ts";
import { preregCommit } from "./prereg-check.ts";
import { CALIBRATION } from "./rule.ts";

type Part = { datasets: number; failedDatasets: number; rejectA1: number; rejectA2: number; failedRefitShare: number };
type Record = {
  prereg: { commit: string };
  codeHash: string;
  calibration: Part & { maxRejectShare: number; passedA1: boolean; passedA2: boolean };
  power: { [design: string]: Part & { passed: boolean } };
};

describe("calibration-record.json (sim:vocabulary:calibration, run by hand)", () => {
  const record = readCalibrationRecord() as unknown as Record;

  it("was written by the current calibration code under the lock", () => {
    expect(record.codeHash, "the calibration code changed: rerun npm run sim:vocabulary:calibration").toBe(codeHash(CODE_URL));
    expect(record.prereg.commit).toBe(preregCommit());
  });

  it("has the pre-registered numbers of datasets and verdicts that follow them", () => {
    expect(record.calibration.datasets).toBe(CALIBRATION.DATASETS);
    expect(record.calibration.maxRejectShare).toBe(CALIBRATION.MAX_REJECT_SHARE);
    expect(record.calibration.passedA1).toBe(record.calibration.rejectA1 <= CALIBRATION.MAX_REJECT_SHARE);
    expect(record.calibration.passedA2).toBe(record.calibration.rejectA2 <= CALIBRATION.MAX_REJECT_SHARE);
    expect(Object.keys(record.power)).toEqual([...CALIBRATION.POWER_DESIGNS]);
    for (const design of CALIBRATION.POWER_DESIGNS) {
      const p = record.power[design] as Part & { passed: boolean };
      expect(p.datasets).toBe(CALIBRATION.POWER_DATASETS);
      expect(p.passed).toBe((design === "A1" ? p.rejectA1 : p.rejectA2) >= CALIBRATION.POWER_MIN_SHARE);
    }
  });
});
