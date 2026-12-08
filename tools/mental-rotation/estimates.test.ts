import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { conditionMet } from "../../src/core/mental-rotation/acceptance.ts";
import { collapseCategories } from "./collapse.ts";
import { readCommitted, type Reader } from "./dataset.ts";
import { compareEstimates, ESTIMATES_URL, estimateInputsHash, readEstimates, runEstimate, type RunOptions } from "./estimates.ts";
import { OUT_DIR } from "./generate.ts";
import { BOOTSTRAP, DATASET, DESIGN, MARGIN, METHOD_VERSION, MODEL, SEEDS } from "./rule.ts";

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

/** Everything the estimate or the generator could write, as text (absent files as null). */
const outputsSnapshot = () => {
  const dir = fileURLToPath(OUT_DIR);
  const files = existsSync(dir) ? readdirSync(dir).sort() : [];
  return [
    ...files.map((name) => [name, readFileSync(join(dir, name), "utf8")]),
    ["estimates.json", existsSync(ESTIMATES_URL) ? readFileSync(ESTIMATES_URL, "utf8") : null],
  ];
};

/** Runs the estimate with an injected failure into a temporary path; returns the exit code, the messages and whether anything was written. */
async function stopped(options: RunOptions): Promise<{ code: number; errors: string; written: boolean }> {
  const dir = mkdtempSync(join(tmpdir(), "mrot-est-"));
  dirs.push(dir);
  const out = pathToFileURL(join(dir, "estimates.json"));
  const errors: string[] = [];
  const before = outputsSnapshot();
  const code = await runEstimate({ workers: 1, restarts: 2, gofReplications: 2, normReplications: 2, report: false, skipLock: true, out, log: () => {}, error: (l) => errors.push(l), ...options });
  expect(outputsSnapshot()).toEqual(before);
  return { code, errors: errors.join("\n"), written: existsSync(out) };
}

/** A reader that changes one committed file. */
const changing =
  (name: string, change: (text: string) => string): Reader =>
  (n) =>
    n === name ? Buffer.from(change(readCommitted(n).toString("utf8"))) : readCommitted(n);

// Each case fits the real selected sample (a few seconds).
describe("gen:mental-rotation:estimate hard stops", { timeout: 120_000 }, () => {
  it("H1: a changed extract stops before anything is fitted", async () => {
    // One selected person dropped from the selection.
    const r = await stopped({ read: changing(DATASET.SCORES, (t) => t.replace(/,1\n/, ",0\n")) });
    expect(r).toMatchObject({ code: 1, written: false });
    expect(r.errors).toMatch(/^hard stop H1: /);
    expect(r.errors).toMatch(/nothing was written/);
    const s = await stopped({ read: changing(DATASET.FIGURE_CELLS, (t) => t.replace(/"successes": (\d+)/, (_, x: string) => `"successes": ${Number(x) + 1}`)) });
    expect(s).toMatchObject({ code: 1, written: false });
    expect(s.errors).toMatch(/^hard stop H1: /);
  });

  it("H2: EM cut short", async () => {
    const r = await stopped({ maxIter: 3 });
    expect(r).toMatchObject({ code: 1, written: false });
    expect(r.errors).toMatch(/hard stop H2: EM did not converge in 3 cycles/);
  });

  it("H3: a block left with one model category stops before anything is fitted", async () => {
    const r = await stopped({ minCategoryCount: 1_000_000 });
    expect(r).toMatchObject({ code: 1, written: false });
    expect(r.errors).toMatch(/hard stop H3: block 2-mixed keeps 1 model category after the sparse-category rule/);
  });

  it("H4: a Hessian that is not negative definite", async () => {
    const r = await stopped({ curvatureOf: () => ({ hessian: [], negativeDefinite: false, se: null }) });
    expect(r).toMatchObject({ code: 1, written: false });
    expect(r.errors).toMatch(/hard stop H4/);
  });

  it("H5: a restart above the reported maximum, or not finite", async () => {
    const r = await stopped({ restartTol: -1 });
    expect(r).toMatchObject({ code: 1, written: false });
    expect(r.errors).toMatch(/hard stop H5: a restart reaches/);
    const s = await stopped({ restartValues: (v) => [Number.NaN, ...v.slice(1)] });
    expect(s).toMatchObject({ code: 1, written: false });
    expect(s.errors).toMatch(/hard stop H5: restart 0 ends at NaN, not a finite objective/);
  });

  it("H6: a norm fit without a finite mean or a positive SD", async () => {
    const r = await stopped({ normFit: () => ({ mean: Number.NaN, sd: 1, iterations: 1 }) });
    expect(r).toMatchObject({ code: 1, written: false });
    expect(r.errors).toMatch(/hard stop H6/);
    const s = await stopped({ normFit: () => ({ mean: 0, sd: 0, iterations: 1 }) });
    expect(s).toMatchObject({ code: 1, written: false });
    expect(s.errors).toMatch(/hard stop H6/);
  });

  it("H8: a figure cell at 0 or 1", async () => {
    const r = await stopped({ figureCells: (cells) => cells.map((c, i) => (i === 5 ? { ...c, successes: c.units } : c)) });
    expect(r).toMatchObject({ code: 1, written: false });
    expect(r.errors).toMatch(/hard stop H8: p̂ of 2-mixed figure 7 is 1, not strictly between 0 and 1/);
  });

  it("H9: a block whose model category has zero variance", async () => {
    // Without the sparse-category rule a constant block keeps its 25 categories, so H3 passes and H9 stops.
    const r = await stopped({ minCategoryCount: 0, rows: (rows) => rows.map((row) => [row[0] as number, 12, row[2] as number, row[3] as number]) });
    expect(r).toMatchObject({ code: 1, written: false });
    expect(r.errors).toMatch(/hard stop H9: block 2-paired has one model category for every person/);
  });

  it("a small run without a failure writes the record", async () => {
    const r = await stopped({});
    expect(r).toMatchObject({ code: 0, written: true });
  });

  it("an error that is not a hard stop is rethrown, not reported as one", async () => {
    const errors: string[] = [];
    const boom = new Error("not a hard stop");
    const dir = mkdtempSync(join(tmpdir(), "mrot-est-"));
    dirs.push(dir);
    await expect(
      runEstimate({
        workers: 1,
        restarts: 2,
        gofReplications: 2,
        normReplications: 2,
        report: false,
        skipLock: true,
        out: pathToFileURL(join(dir, "estimates.json")),
        log: () => {},
        error: (l) => errors.push(l),
        normFit: () => {
          throw boom;
        },
      }),
    ).rejects.toBe(boom);
    expect(errors).toEqual([]);
  });
});

describe("gen:mental-rotation:estimate --check", { timeout: 120_000 }, () => {
  const small = { workers: 1, restarts: 2, gofReplications: 2, normReplications: 2, report: false, skipLock: true } as const;
  const run = async (out: URL, check: boolean) => {
    const errors: string[] = [];
    const logs: string[] = [];
    const code = await runEstimate({ ...small, out, check, log: (l) => logs.push(l), error: (l) => errors.push(l) });
    return { code, errors, logs };
  };
  const target = () => {
    const dir = mkdtempSync(join(tmpdir(), "mrot-est-"));
    dirs.push(dir);
    return pathToFileURL(join(dir, "estimates.json"));
  };

  it("a missing committed file fails and writes nothing", async () => {
    const out = target();
    const r = await run(out, true);
    expect(r.code).toBe(1);
    expect(r.errors).toEqual([`${fileURLToPath(out)} does not exist`]);
    expect(existsSync(out)).toBe(false);
  });

  it("passes on its own write, and fails on a moved value without rewriting the file", async () => {
    const out = target();
    expect((await run(out, false)).code).toBe(0);
    const ok = await run(out, true);
    expect(ok.code).toBe(0);
    expect(ok.logs.at(-1)).toBe(`${fileURLToPath(out)} matches a recomputation`);

    const moved = JSON.parse(readFileSync(out, "utf8")) as { blocks: { a: number }[]; margin: { sigmaDelta: number } };
    (moved.blocks[1] as { a: number }).a += 0.01;
    moved.margin.sigmaDelta += 0.01;
    const text = JSON.stringify(moved);
    writeFileSync(out, text);
    const r = await run(out, true);
    expect(r.code).toBe(1);
    expect(r.errors).toEqual([
      expect.stringMatching(/^estimates\.blocks\[1\]\.a: committed [\d.]+, recomputed [\d.]+$/),
      expect.stringMatching(/^estimates\.margin\.sigmaDelta: committed [\d.]+, recomputed [\d.]+$/),
      `${fileURLToPath(out)} does not match a recomputation`,
    ]);
    expect(readFileSync(out, "utf8")).toBe(text);
  });
});

describe("committed estimates.json", () => {
  const e = readEstimates();

  it("has the pinned inputs, constants and counts", () => {
    expect(e.methodVersion).toBe(METHOD_VERSION);
    expect(e.inputsHash).toBe(estimateInputsHash());
    expect(e.counts).toEqual({ rows: DATASET.NON_OUTLIERS, selected: DATASET.SELECTED });
    expect(e.n).toBe(DATASET.SELECTED);
    expect(e.constants).toMatchObject({
      grid: [MODEL.GRID_MIN, MODEL.GRID_MAX, MODEL.GRID_POINTS],
      minCategoryCount: MODEL.MIN_CATEGORY_COUNT,
      emTol: MODEL.EM_TOL,
      emMaxIter: MODEL.EM_MAX_ITER,
      restarts: MODEL.RESTARTS,
      restartTol: MODEL.RESTART_TOL,
      seed: SEEDS.SEED,
      gofReplications: BOOTSTRAP.GOF_REPLICATIONS,
      normReplications: BOOTSTRAP.NORM_REPLICATIONS,
      margin: { sourceFigures: MARGIN.SOURCE_FIGURES, ownFigures: MARGIN.OWN_FIGURES },
    });
    expect(e.norm.replications).toBe(BOOTSTRAP.NORM_REPLICATIONS);
    expect(e.conditions.A1.refits.total).toBe(BOOTSTRAP.GOF_REPLICATIONS);
    expect(e.report).not.toBeNull();
  });

  it("follows the sparse-category rule and passes H2–H6 and H8 as recorded", () => {
    expect(e.blocks.map((b) => b.id)).toEqual([...DESIGN.CONDITIONS]);
    for (const s of e.blocks) {
      expect(s.counts).toHaveLength(DESIGN.BLOCK_MAX + 1);
      expect(s.counts.reduce((a, b) => a + b, 0)).toBe(e.n);
      expect(s.categoryOf).toEqual(collapseCategories(s.counts));
      expect(s.b.length).toBe(Math.max(...s.categoryOf));
      expect(s.bSe).toHaveLength(s.b.length);
    }
    expect(e.fit.converged).toBe(true);
    expect(e.fit.gradMax).toBeLessThanOrEqual(MODEL.GRADIENT_TOL);
    expect(e.fit.negativeDefinite).toBe(true);
    expect(e.fit.restarts.maxExcess).toBeLessThanOrEqual(MODEL.RESTART_TOL);
    expect(Number.isFinite(e.norm.mean)).toBe(true);
    expect(e.norm.sd).toBeGreaterThan(0);
    expect(e.margin.D).toBeGreaterThan(0);
    expect(Number.isFinite(e.margin.sigmaDelta)).toBe(true);
    expect(e.margin.effects).toHaveLength(MARGIN.SOURCE_FIGURES);
  });

  it("judges A1 and A2 with conditionMet", () => {
    for (const id of ["A1", "A2"] as const) {
      const c = e.conditions[id];
      expect(c.refits.failed).toBe(c.failedH2 + c.failedH4 + c.failedZeroVariance);
      expect(c.met).toBe(conditionMet({ id, value: c.value, refits: c.refits }));
    }
  });

  it("compares with the --check tolerances", () => {
    expect(compareEstimates(e, e)).toEqual([]);
    const moved = structuredClone(e);
    (moved.blocks[0] as { a: number }).a += 2e-6;
    expect(compareEstimates(e, moved)).toEqual([expect.stringMatching(/blocks\[0\]\.a/)]);
    const p = structuredClone(e);
    p.conditions.A1.value += 0.0015;
    expect(compareEstimates(e, p)).toEqual([]);
    p.conditions.A1.value += 0.001;
    expect(compareEstimates(e, p)).toEqual([expect.stringMatching(/conditions\.A1\.value/)]);
    const map = structuredClone(e);
    (map.blocks[0] as { categoryOf: number[] }).categoryOf = [0, 1, 1];
    expect(compareEstimates(e, map).length).toBeGreaterThan(0);
    const margin = structuredClone(e);
    margin.margin.sigmaDelta += 2e-4;
    expect(compareEstimates(e, margin)).toEqual([expect.stringMatching(/margin\.sigmaDelta/)]);
  });

  it("compares gradient sizes and the restarts' excess only by their side of the tolerance, and ignores EM cycles", () => {
    const g = structuredClone(e);
    g.fit.gradMax = MODEL.GRADIENT_TOL / 1000;
    g.fit.restarts.maxExcess = MODEL.RESTART_TOL;
    g.fit.iterations += 100;
    expect(compareEstimates(e, g)).toEqual([]);
    g.fit.gradMax = MODEL.GRADIENT_TOL * 1.01;
    expect(compareEstimates(e, g)).toEqual([expect.stringMatching(/^estimates\.fit\.gradMax:/)]);
  });

  it("compares every constant exactly", () => {
    const c = structuredClone(e) as typeof e & { constants: Record<string, unknown> };
    c.constants.hessianStep = (c.constants.hessianStep as number) * (1 + 1e-12);
    expect(compareEstimates(c, e)).toEqual([expect.stringMatching(/^estimates\.constants\.hessianStep:/)]);
  });
});
