import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { conditionMet } from "../../src/core/symmetry-span/acceptance.ts";
import { collapseCategories } from "./collapse.ts";
import { pinnedCounts } from "./dataset.ts";
import { compareEstimates, estimateInputsHash, readEstimates, runEstimate, type RunOptions } from "./estimates.ts";
import { ZeroVarianceStop } from "./fit.ts";
import { OUT_DIR } from "./generate.ts";
import { BOOTSTRAP, DATASET, METHOD_VERSION, MODEL, SEEDS } from "./rule.ts";

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

const publicSnapshot = () =>
  ["manifest.json", "items.v1.json", "model.v1.json", "scale.v1.json", "correction.v1.json", "status.v1.json"].map((name) => readFileSync(new URL(name, OUT_DIR), "utf8"));

/** Runs the estimate with an injected failure into a temporary path; returns the exit code, the messages and whether anything was written. */
async function stopped(options: RunOptions): Promise<{ code: number; errors: string; written: boolean }> {
  const dir = mkdtempSync(join(tmpdir(), "sspan-est-"));
  dirs.push(dir);
  const out = pathToFileURL(join(dir, "estimates.json"));
  const errors: string[] = [];
  const before = publicSnapshot();
  const code = await runEstimate({ workers: 1, restarts: 2, gofReplications: 2, normReplications: 2, report: false, skipLock: true, out, log: () => {}, error: (l) => errors.push(l), ...options });
  expect(publicSnapshot()).toEqual(before);
  return { code, errors: errors.join("\n"), written: existsSync(out) };
}

describe("gen:symmetry-span:estimate hard stops", () => {
  it("H1: a wrong pin or wrong counts stop before anything is fitted", async () => {
    const a = await stopped({ csvSha: "0".repeat(64) });
    expect(a).toMatchObject({ code: 1, written: false });
    expect(a.errors).toMatch(/hard stop H1: SHA-256/);
    const counts = pinnedCounts();
    const b = await stopped({ expectedCounts: { ...counts, selectedIds: { ...counts.selectedIds, online: 533 } } });
    expect(b).toMatchObject({ code: 1, written: false });
    expect(b.errors).toMatch(/hard stop H1: selectedIds\.online = 534, not 533/);
  });

  it("H2: EM cut short", async () => {
    const r = await stopped({ maxIter: 3 });
    expect(r).toMatchObject({ code: 1, written: false });
    expect(r.errors).toMatch(/hard stop H2: EM did not converge in 3 cycles/);
  });

  it("H3: a set size left with one model category stops before anything is fitted", async () => {
    // With a minimum above the sample's responses per set size, every set size collapses to one category.
    const r = await stopped({ minCategoryCount: 1_000_000 });
    expect(r).toMatchObject({ code: 1, written: false });
    expect(r.errors).toMatch(/hard stop H3: set size 2 keeps 1 model category after the sparse-category rule/);
    expect(r.errors).toMatch(/nothing was written/);
  });

  it("H4: a Hessian that is not negative definite", async () => {
    const r = await stopped({ curvatureOf: (_p, params) => ({ hessian: [], negativeDefinite: false, se: null, params } as never) });
    expect(r).toMatchObject({ code: 1, written: false });
    expect(r.errors).toMatch(/hard stop H4/);
  });

  it("H5: a restart above the reported maximum", async () => {
    const r = await stopped({ restartTol: -1 });
    expect(r).toMatchObject({ code: 1, written: false });
    expect(r.errors).toMatch(/hard stop H5: a restart reaches/);
  });

  it("H5: a restart whose objective is not finite stops the run, and does not hide the others", async () => {
    // Before the check, a NaN made Math.max NaN, and NaN > restartTol is false.
    const r = await stopped({ restartValues: (v) => [Number.NaN, ...v.slice(1)] });
    expect(r).toMatchObject({ code: 1, written: false });
    expect(r.errors).toMatch(/hard stop H5: restart 0 ends at NaN, not a finite objective/);
    const s = await stopped({ restartValues: (v) => [v[0] as number, Number.NEGATIVE_INFINITY] });
    expect(s).toMatchObject({ code: 1, written: false });
    expect(s.errors).toMatch(/hard stop H5: restart 1 ends at -Infinity/);
  });

  it("H6: a norm fit without a finite mean or a positive SD", async () => {
    const r = await stopped({ normFit: () => ({ mean: Number.NaN, sd: 1, iterations: 1 }) });
    expect(r).toMatchObject({ code: 1, written: false });
    expect(r.errors).toMatch(/hard stop H6/);
    const s = await stopped({ normFit: () => ({ mean: 0, sd: 0, iterations: 1 }) });
    expect(s.errors).toMatch(/hard stop H6/);
  });

  it("a trial without variance stops the run with its own message, not as a hard stop or a counted failure", async () => {
    const r = await stopped({
      normFit: () => {
        throw new ZeroVarianceStop(5, 'the dataset with salt "gof:3" (seed 1)');
      },
    });
    expect(r).toMatchObject({ code: 1, written: false });
    expect(r.errors).toBe('stopped: trial 5 has no variance in the dataset with salt "gof:3" (seed 1); the pre-registration does not define this case\nnothing was written');
  });

  it("a small run without a failure writes the record", async () => {
    const r = await stopped({});
    expect(r).toMatchObject({ code: 0, written: true });
  });
});

describe("committed estimates.json", () => {
  const e = readEstimates();

  it("has the pinned inputs, constants and counts", () => {
    expect(e.methodVersion).toBe(METHOD_VERSION);
    expect(e.inputsHash).toBe(estimateInputsHash());
    expect(e.counts).toEqual(pinnedCounts());
    expect(e.n).toBe(DATASET.SELECTED_IDS.online);
    expect(e.constants).toMatchObject({
      grid: [MODEL.GRID_MIN, MODEL.GRID_MAX, MODEL.GRID_POINTS],
      emTol: MODEL.EM_TOL,
      emMaxIter: MODEL.EM_MAX_ITER,
      restarts: MODEL.RESTARTS,
      restartTol: MODEL.RESTART_TOL,
      seed: SEEDS.SEED,
      gofReplications: BOOTSTRAP.GOF_REPLICATIONS,
      normReplications: BOOTSTRAP.NORM_REPLICATIONS,
    });
    expect(e.norm.replications).toBe(BOOTSTRAP.NORM_REPLICATIONS);
    expect(e.conditions.A1.refits.total).toBe(BOOTSTRAP.GOF_REPLICATIONS);
  });

  it("follows the sparse-category rule and passes H2–H6 as recorded", () => {
    for (const s of e.setSizes) {
      expect(s.counts.reduce((a, b) => a + b, 0)).toBe(3 * e.n);
      expect(s.categoryOf).toEqual(collapseCategories(s.counts));
      expect(s.b.length).toBe(Math.max(...s.categoryOf));
    }
    expect(e.fit.converged).toBe(true);
    expect(e.fit.gradMax).toBeLessThanOrEqual(MODEL.GRADIENT_TOL);
    expect(e.fit.negativeDefinite).toBe(true);
    expect(e.fit.restarts.maxExcess).toBeLessThanOrEqual(MODEL.RESTART_TOL);
    expect(e.norm.sd).toBeGreaterThan(0);
  });

  it("judges A1 and A2 with conditionMet", () => {
    for (const id of ["A1", "A2"] as const) {
      const c = e.conditions[id];
      expect(c.refits.failed).toBe(c.failedH2 + c.failedH4);
      expect(c.met).toBe(conditionMet({ id, value: c.value, refits: c.refits }));
    }
  });

  it("compares with the --check tolerances", () => {
    expect(compareEstimates(e, e)).toEqual([]);
    const moved = structuredClone(e);
    (moved.setSizes[0] as { a: number }).a += 2e-6;
    expect(compareEstimates(e, moved)).toEqual([expect.stringMatching(/setSizes\[0\]\.a/)]);
    const p = structuredClone(e);
    p.conditions.A1.value += 0.0015;
    expect(compareEstimates(e, p)).toEqual([]);
    p.conditions.A1.value += 0.001;
    expect(compareEstimates(e, p)).toEqual([expect.stringMatching(/conditions\.A1\.value/)]);
    const map = structuredClone(e);
    (map.setSizes[0] as { categoryOf: number[] }).categoryOf = [0, 1, 1];
    expect(compareEstimates(e, map).length).toBeGreaterThan(0);
  });

  it("compares gradient sizes and the restarts' excess only by their side of the tolerance", () => {
    for (const [key, limit] of [
      ["gradMax", MODEL.GRADIENT_TOL],
      ["maxExcess", MODEL.RESTART_TOL],
    ] as const) {
      const at = (value: number) => {
        const g = structuredClone(e);
        if (key === "gradMax") g.fit.gradMax = value;
        else g.fit.restarts.maxExcess = value;
        return compareEstimates(e, g);
      };
      const committed = key === "gradMax" ? e.fit.gradMax : e.fit.restarts.maxExcess;
      expect(committed).toBeLessThanOrEqual(limit);
      // Far from the committed value but on the same side: no difference.
      expect(at(limit / 1000)).toEqual([]);
      expect(at(limit)).toEqual([]);
      // Across the tolerance: a difference at that path.
      const path = key === "gradMax" ? /^estimates\.fit\.gradMax:/ : /^estimates\.fit\.restarts\.maxExcess:/;
      expect(at(limit * 1.01)).toEqual([expect.stringMatching(path)]);
    }
    // Also when the committed value is the one above the tolerance.
    const above = structuredClone(e);
    above.fit.gradMax = MODEL.GRADIENT_TOL * 2;
    expect(compareEstimates(above, e)).toEqual([expect.stringMatching(/^estimates\.fit\.gradMax:/)]);
  });

  it("ignores the number of EM cycles, and compares convergence exactly", () => {
    const g = structuredClone(e);
    g.fit.iterations += 100;
    if (g.report) g.report.priorFree.iterations += 7;
    expect(compareEstimates(e, g)).toEqual([]);
    g.fit.converged = !g.fit.converged;
    expect(compareEstimates(e, g)).toEqual([expect.stringMatching(/^estimates\.fit\.converged:/)]);
  });

  it("compares the fit's objective within 1e-4", () => {
    const at = (delta: number) => {
      const g = structuredClone(e);
      g.fit.value += delta;
      return compareEstimates(e, g);
    };
    expect(at(0.9e-4)).toEqual([]);
    expect(at(-0.9e-4)).toEqual([]);
    expect(at(1.1e-4)).toEqual([expect.stringMatching(/^estimates\.fit\.value:/)]);
    expect(at(-1.1e-4)).toEqual([expect.stringMatching(/^estimates\.fit\.value:/)]);
  });

  it("compares every constant exactly, integers or not", () => {
    const c = structuredClone(e) as typeof e & { constants: Record<string, unknown> };
    c.constants.emTol = 0;
    c.constants.restartTol = 0;
    expect(compareEstimates(c, e)).toEqual([expect.stringMatching(/^estimates\.constants\.emTol:/), expect.stringMatching(/^estimates\.constants\.restartTol:/)]);
    for (const [name, change] of [
      ["hessianStep", (x: number) => x * (1 + 1e-12)],
      ["gradientTol", (x: number) => x + 1e-12],
    ] as const) {
      const d = structuredClone(e) as typeof c;
      d.constants[name] = change(d.constants[name] as number);
      expect(compareEstimates(d, e)).toEqual([expect.stringMatching(new RegExp(`^estimates\\.constants\\.${name}:`))]);
    }
    const prior = structuredClone(e) as typeof c;
    const entries = Object.entries(prior.constants.prior as Record<string, number>);
    const [priorKey, priorValue] = entries.find(([, v]) => typeof v === "number" && v !== 0) as [string, number];
    (prior.constants.prior as Record<string, number>)[priorKey] = priorValue + 1e-9;
    expect(compareEstimates(prior, e)).toEqual([expect.stringMatching(new RegExp(`^estimates\\.constants\\.prior\\.${priorKey}:`))]);
    const grid = structuredClone(e) as typeof c;
    (grid.constants.grid as number[])[0] = ((grid.constants.grid as number[])[0] as number) + 1e-9;
    expect(compareEstimates(grid, e)).toEqual([expect.stringMatching(/^estimates\.constants\.grid\[0\]:/)]);
  });
});
