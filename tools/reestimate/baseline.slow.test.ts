import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Item } from "../../src/core/data/schemas.ts";
import { correctionInputsHash } from "../../src/core/irt/correction.ts";
import { readInputs } from "../correction/generate.ts";
import { PRECISION_BASELINE } from "../correction/validate.ts";
import { cloneMean, readStats } from "../items/dataset.ts";
import { BASELINE_URL, fixedFormBaseline, toBaselineFile } from "./baseline.ts";
import { BASELINE } from "./rule.ts";

const inputs = readInputs();

describe("the fixed-form baseline at full size", () => {
  it("the committed file equals a recomputation", () => {
    const run = fixedFormBaseline(inputs.items.items, inputs.model);
    const file = toBaselineFile(run, inputs.items.dataVersion, correctionInputsHash(inputs.items.items, inputs.model));
    expect(JSON.parse(readFileSync(BASELINE_URL, "utf8"))).toEqual(file);
  });

  it("on the ds-001 clone-mean bank, every value lies within ANCHOR_TOL of PRECISION_BASELINE", () => {
    const stats = readStats();
    const items: Item[] = inputs.items.items.map((item) => {
      const { a, b } = cloneMean(item.source.template, item.source.distractor, stats);
      return { ...item, a, b };
    });
    const { values } = fixedFormBaseline(items, inputs.model);
    for (const mode of ["standard", "short"] as const) {
      for (const key of ["reliability", "rmse"] as const) {
        expect(Math.abs(values[mode][key] - PRECISION_BASELINE[mode][key]), `${mode} ${key}`).toBeLessThanOrEqual(BASELINE.ANCHOR_TOL);
      }
    }
  });
});
