import { describe, expect, it } from "vitest";
import { conditionMet } from "../../src/core/vocabulary/acceptance.ts";
import { compareEstimates, inputsHash, readEstimates } from "./estimates.ts";
import { preregCommit } from "./prereg-check.ts";
import { BOOTSTRAP, ITEMS, METHOD_VERSION, MODEL } from "./rule.ts";

describe("estimates.json (gen:vocabulary:estimate)", () => {
  const e = readEstimates();

  it("comes from the committed inputs, the lock and the method", () => {
    expect(e.methodVersion).toBe(METHOD_VERSION);
    expect(e.prereg.commit).toBe(preregCommit());
    expect(e.inputsHash).toBe(inputsHash());
    expect(e.items.map((i) => i.target)).toEqual(ITEMS.TARGETS);
  });

  it("passed H2 and H5 with the full numbers of refits", () => {
    expect(e.fit.gradMax).toBeLessThanOrEqual(MODEL.GRADIENT_TOL);
    expect(e.restarts.count).toBe(MODEL.RESTARTS);
    expect(e.restarts.worstGap).toBeLessThanOrEqual(MODEL.RESTART_TOL);
    expect(e.conditions.A1.refits.total).toBe(BOOTSTRAP.GOF_REPLICATIONS);
    expect(e.norm.replications).toBe(BOOTSTRAP.NORM_REPLICATIONS);
  });

  it("records verdicts that follow conditionMet", () => {
    for (const id of ["A1", "A2"] as const) {
      const c = e.conditions[id];
      expect(c.met).toBe(conditionMet({ id, value: c.value, refits: c.refits }));
      expect(Object.values(c.failedBy).reduce((s, v) => s + v, 0)).toBe(c.refits.failed);
    }
  });

  it("finds a difference beyond the tolerances", () => {
    expect(compareEstimates(e, e)).toEqual([]);
    const moved = { ...e, items: e.items.map((i, j) => (j === 0 ? { ...i, b: i.b + 0.01 } : i)) };
    expect(compareEstimates(moved, e)).toEqual([expect.stringMatching(/^items\[0\]\.b/)]);
  });
});

describe("estimate, a small run", () => {
  it("reproduces the committed parameters with few replicates", async () => {
    const { estimate } = await import("./estimates.ts");
    const small = await estimate({ workers: 1, gofReplications: 2, normReplications: 3, restarts: 1, report: false });
    const e = readEstimates();
    expect(small.items.map((i) => i.b)).toEqual(e.items.map((i) => i.b));
    expect(small.freeSample).toEqual(e.freeSample);
    expect(small.norm.mean).toBe(e.norm.mean);
  }, 120_000);
});
