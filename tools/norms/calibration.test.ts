import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  DATASET_DIR,
  EXPECTED_SCREENING,
  TRIALS_PER_SUBJECT,
  modelGrid,
  parseMetadata,
  readCalibration,
  regressionDesign,
  scoredResponses,
  screen,
  screeningCounts,
  subjectLogLikelihoods,
  type Subject,
} from "./calibration.ts";
import { checkScale } from "./generate.ts";
import { fitMarginal } from "./latent.ts";

const subjects = readCalibration();
const { kept } = screen(subjects);
const grid = modelGrid();

describe("calibration sample", () => {
  it("screening counts", () => {
    expect(subjects).toHaveLength(1584);
    expect(screeningCounts(subjects)).toEqual({ rapid: 70, missing: 8, smallWindow: 7, union: 83, kept: 1501 });
    expect(kept).toHaveLength(1501);
    expect(() => screen(subjects, { ...EXPECTED_SCREENING, kept: 1500 })).toThrow(/kept/);
  });

  it("reduced metadata", () => {
    const text = readFileSync(new URL("metadata-reduced.tsv", DATASET_DIR), "utf8");
    const header = text.split("\n")[0];
    expect(header).toBe("subject\tage\teducation");
    const rows = parseMetadata(text);
    expect(rows).toHaveLength(1584);
    const ids = new Set(rows.map((r) => r.subject));
    expect(subjects.every((s) => ids.has(s.subject))).toBe(true);
    expect(subjects.every((s) => s.trials.length === TRIALS_PER_SUBJECT)).toBe(true);
    expect(() => parseMetadata("subject\tage\teducation\nabc\t30\tDoctorate\n")).toThrow(/unknown education/);
  });

  it("scores empty responses as incorrect", () => {
    const subject: Subject = {
      subject: "x",
      age: 30,
      education: "High school",
      trials: [{ itemId: 84, choice: "", accuracy: "", rt: "", minimumResolution: "1" }],
    };
    expect(scoredResponses(subject)[0]?.correct).toBe(false);
  });

  it("leaves subjects without an age or with no education answer out of the regression", () => {
    const { index, design } = regressionDesign(kept);
    expect(index).toHaveLength(1494);
    expect(design.every((row) => row.length === 10 && row[0] === 1)).toBe(true);
  });

  it("scale check", () => {
    const fit = fitMarginal(subjectLogLikelihoods(grid, kept), grid);
    expect(Math.abs(fit.mean)).toBeLessThanOrEqual(0.1);
    expect(Math.abs(fit.sd - 1)).toBeLessThanOrEqual(0.1);
    expect(Math.abs(fit.mean - 0.039)).toBeLessThanOrEqual(0.005);
    expect(Math.abs(fit.sd - 1.0257)).toBeLessThanOrEqual(0.005);
    expect(() => checkScale(fit)).not.toThrow();
  });

  it("the unscreened sample fails the scale check", () => {
    const fit = fitMarginal(subjectLogLikelihoods(grid, subjects), grid);
    expect(() => checkScale(fit)).toThrow(/scale check/);
  });
});
