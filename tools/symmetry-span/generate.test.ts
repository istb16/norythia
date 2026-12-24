import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { checkSymmetrySpanFiles, experimental } from "../../src/core/symmetry-span/schemas.ts";
import { readEstimates } from "./estimates.ts";
import { buildModel, compareGenerated, DATA_VERSION, SHOWN_PRACTICE, FILE_NAMES, generate, OUT_DIR, RECORD_URL, runGenerate } from "./generate.ts";
import { CHECK, PRACTICE, PROCEDURE, STIMULUS, MODEL, DESIGN } from "./rule.ts";

const estimates = readEstimates();
const dirs: string[] = [];
function tempDir(): URL {
  const dir = mkdtempSync(join(tmpdir(), "sspan-"));
  dirs.push(dir);
  return pathToFileURL(`${dir}/`);
}
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

const metOf = (g: ReturnType<typeof generate>) => Object.fromEntries(g.files.status.conditions.map((c) => [c.id, c.met]));

describe("gen:symmetry-span", () => {
  it("regenerates the committed data files and record exactly", () => {
    const { files, record } = generate();
    for (const [key, value] of Object.entries(files)) {
      const name = key === "manifest" ? "manifest.json" : FILE_NAMES[key as keyof typeof FILE_NAMES];
      expect(JSON.parse(readFileSync(new URL(name, OUT_DIR), "utf8")), name).toEqual(value);
    }
    expect(JSON.parse(readFileSync(RECORD_URL, "utf8"))).toEqual(record);
    expect(readdirSync(OUT_DIR).sort()).toEqual(["manifest.json", ...Object.values(FILE_NAMES)].sort());
  });

  it("the committed files load, and the model file holds the frozen constants", () => {
    const read = (name: string) => JSON.parse(readFileSync(new URL(name, OUT_DIR), "utf8")) as unknown;
    const data = checkSymmetrySpanFiles({
      manifest: read("manifest.json"),
      items: read(FILE_NAMES.items),
      model: read(FILE_NAMES.model),
      scale: read(FILE_NAMES.scale),
      correction: read(FILE_NAMES.correction),
      status: read(FILE_NAMES.status),
    });
    expect(data.manifest.dataVersion).toBe(DATA_VERSION);
    const m = data.model;
    expect(m).toEqual(buildModel());
    expect(m.quadrature).toEqual({ min: MODEL.GRID_MIN, max: MODEL.GRID_MAX, points: MODEL.GRID_POINTS });
    expect(m.occurrencesPerSetSize).toBe(DESIGN.TRIALS_PER_SET_SIZE);
    expect(m.fixedOrder).toEqual(PROCEDURE.FIXED_ORDER);
    expect(m.conditions.processing.minAccuracy).toBe(PROCEDURE.PROCESSING_MIN_ACCURACY);
    expect(m.processingLimit).toEqual({
      sdMultiplier: PROCEDURE.PROCESSING_LIMIT.SD_MULTIPLIER,
      sdKind: PROCEDURE.PROCESSING_LIMIT.SD,
      practiceJudgments: SHOWN_PRACTICE.JUDGMENTS,
      minMs: PROCEDURE.PROCESSING_LIMIT.MIN_MS,
      maxMs: PROCEDURE.PROCESSING_LIMIT.MAX_MS,
    });
    // About half of the source's practice (the owner's decision), in its parts and order.
    expect(m.practice).toEqual({ squareSetSizes: [2, 3], judgments: 8, combinedTrials: 2, combinedSetSize: PRACTICE.COMBINED_SET_SIZE, feedback: PRACTICE.FEEDBACK });
    expect(m.pattern.asymPairs).toEqual(STIMULUS.ASYM_PAIRS);
    expect(m.timing).toEqual({ squareMs: STIMULUS.SQUARE_MS, gapMs: STIMULUS.GAP_MS });
    expect(data.items.setSizes.map((s) => [s.k, s.categoryOf, s.a, s.b])).toEqual(estimates.setSizes.map((s) => [s.k, s.categoryOf, s.a, s.b]));
  });

  it("a synthetic miss of each condition, injected alone, marks only that condition and the files still load", () => {
    const pass = { A1: 0.5, A2: 0.5, A3: 0.9, A4: 0.01 } as const;
    const miss = { A1: 0.01, A2: 0.0499, A3: 0.6999, A4: 0.1001 } as const;
    for (const id of ["A1", "A2", "A3", "A4"] as const) {
      const g = generate({ estimates, override: { ...pass, [id]: miss[id], refitsFailed: 0 } });
      expect(metOf(g)).toEqual({ A1: id !== "A1", A2: id !== "A2", A3: id !== "A3", A4: id !== "A4" });
      expect(experimental(checkSymmetrySpanFiles(g.files).status)).toBe(true);
    }
    const all = generate({ estimates, override: { ...pass, refitsFailed: 0 } });
    expect(experimental(all.files.status)).toBe(false);
  });

  it("a passing p with more than 1% failed refits misses A1 and A2; exactly 1% and the thresholds themselves are met", () => {
    const total = estimates.conditions.A1.refits.total;
    const over = generate({ estimates, override: { A1: 0.5, A2: 0.5, A3: 0.9, A4: 0.01, refitsFailed: Math.floor(total * 0.01) + 1 } });
    expect(metOf(over)).toMatchObject({ A1: false, A2: false, A3: true, A4: true });
    const edge = generate({ estimates, override: { A1: 0.05, A2: 0.05, A3: 0.7, A4: 0.1, refitsFailed: total * 0.01 } });
    expect(metOf(edge)).toEqual({ A1: true, A2: true, A3: true, A4: true });
  });

  it("A4 misses with an identity table (the tables are injectable)", () => {
    const identity = (t: { theta: number[] }) => ({ theta: t.theta, mean: t.theta, lower: t.theta.map((x) => x - 10), upper: t.theta.map((x) => x + 10) });
    const g = generate({ estimates, mutateTable: identity });
    expect(g.record.a4.maxAbsBias).toBeGreaterThan(0.1);
    expect(metOf(g).A4).toBe(false);
  });

  it("H7: a too-narrow table stops with a non-zero exit, names H7 and writes nothing", () => {
    const dir = tempDir();
    const record = new URL("record.json", dir);
    const errors: string[] = [];
    const narrow = (t: { theta: number[]; mean: number[] }) => ({ theta: t.theta, mean: t.mean, lower: t.mean, upper: t.mean });
    const code = runGenerate({ estimates, mutateTable: narrow, outDir: dir, recordUrl: record, skipLock: true, log: () => {}, error: (l) => errors.push(l) });
    expect(code).toBe(1);
    expect(errors.join("\n")).toMatch(/hard stop H7:/);
    expect(readdirSync(dir)).toEqual([]);
    expect(existsSync(record)).toBe(false);
  });

  it("--check passes on a fresh write and fails on an edited file", () => {
    const dir = tempDir();
    const record = new URL("record.json", dir);
    const quiet = { log: () => {}, error: () => {}, skipLock: true, outDir: dir, recordUrl: record, estimates };
    expect(runGenerate(quiet)).toBe(0);
    expect(runGenerate({ ...quiet, check: true })).toBe(0);
    const errors: string[] = [];
    const edited = { ...estimates, setSizes: estimates.setSizes.map((s, j) => (j === 0 ? { ...s, a: s.a + 0.01 } : s)) };
    expect(runGenerate({ ...quiet, estimates: edited, check: true, error: (l) => errors.push(l) })).toBe(1);
    const text = errors.join("\n");
    expect(text).toMatch(/items\.v1\.json\.setSizes\[0\]\.a: committed [\d.]+, recomputed [\d.]+/);
    expect(text).toMatch(/correction\.v1\.json\.method\.inputsHash: committed "[0-9a-f]{16}", recomputed "[0-9a-f]{16}"/);
    expect(text).toMatch(/correction\.v1\.json\.method\.tablesHash: committed "[0-9a-f]{16}", recomputed "[0-9a-f]{16}"/);
    expect(errors.at(-1)).toBe("the symmetry span data files do not match a regeneration");
  });

  it("--check reports a missing committed file and does not write it", () => {
    const dir = tempDir();
    const record = new URL("record.json", dir);
    const quiet = { log: () => {}, skipLock: true, outDir: dir, recordUrl: record, estimates };
    expect(runGenerate({ ...quiet, error: () => {} })).toBe(0);
    rmSync(record);
    const errors: string[] = [];
    expect(runGenerate({ ...quiet, check: true, error: (l) => errors.push(l) })).toBe(1);
    expect(errors).toEqual([expect.stringMatching(/record\.json does not exist$/), "the symmetry span data files do not match a regeneration"]);
    expect(existsSync(record)).toBe(false);
  });
});

describe("compareGenerated", () => {
  const tol = CHECK.TABLE_TOL;

  it("numbers: a difference of exactly the tolerance passes, just beyond it fails", () => {
    // Powers of two, so the differences are exact.
    expect(compareGenerated({ x: 1 }, { x: 1.25 }, 0.25)).toEqual([]);
    expect(compareGenerated({ x: 1.25 }, { x: 1 }, 0.25)).toEqual([]);
    expect(compareGenerated({ x: 1 }, { x: 1.25 + 2 ** -20 }, 0.25)).toEqual([".x: committed 1, recomputed 1.2500009536743164"]);
    // The check's own tolerance.
    expect(compareGenerated([0], [tol], tol)).toEqual([]);
    expect(compareGenerated([0], [tol * (1 + 1e-9)], tol)).toEqual([expect.stringMatching(/^\[0\]: committed 0, recomputed /)]);
  });

  it("structure, strings and booleans are exact", () => {
    expect(compareGenerated({ a: 1 }, { a: 1, b: 2 }, tol)).toEqual([".b: present on one side only"]);
    expect(compareGenerated({ a: 1, b: 2 }, { a: 1 }, tol)).toEqual([".b: present on one side only"]);
    expect(compareGenerated({ a: [1, 2] }, { a: [1, 2, 3] }, tol)).toEqual([".a: committed [1,2] differs in shape"]);
    expect(compareGenerated({ a: null }, { a: { b: 1 } }, tol)).toEqual([".a: committed null is not an object"]);
    expect(compareGenerated({ h: "aa" }, { h: "ab" }, tol)).toEqual(['.h: committed "aa", recomputed "ab"']);
    expect(compareGenerated({ met: true }, { met: false }, tol)).toEqual([".met: committed true, recomputed false"]);
    // A number where a string was committed is not compared within the tolerance.
    expect(compareGenerated({ v: "1" }, { v: 1 }, tol)).toEqual(['.v: committed "1", recomputed 1']);
  });
});
