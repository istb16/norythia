import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { enumerateVectors, shiftMixture } from "../../src/core/mental-rotation/exact.ts";
import { mirrored, visibleCubes } from "../../src/core/mental-rotation/projection.ts";
import { checkMentalRotationFiles, experimental } from "../../src/core/mental-rotation/schemas.ts";
import { checkH1, readCommitted, type Reader } from "./dataset.ts";
import { readEstimates } from "./estimates.ts";
import {
  buildFigures,
  buildModel,
  buildStatus,
  compareGenerated,
  DATA_VERSION,
  FILE_NAMES,
  generate,
  mirroredHiddenPairs,
  OUT_DIR,
  outputs,
  QUADRATURE,
  RECORD_URL,
  runGenerate,
} from "./generate.ts";
import { CHECK, DATASET, DESIGN, GENERATOR, MARGIN, MIN_CELL, PRACTICE, PROCEDURE, SEEDS, TABLE } from "./rule.ts";
import { buildTable, roundDown, roundUp, tableNodes } from "./tables.ts";

const estimates = readEstimates();
const dirs: string[] = [];
function tempDir(): URL {
  const dir = mkdtempSync(join(tmpdir(), "mrot-"));
  dirs.push(dir);
  return pathToFileURL(`${dir}/`);
}
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

const metOf = (g: ReturnType<typeof generate>) => Object.fromEntries(g.files.status.conditions.map((c) => [c.id, c.met]));
const read = (name: string) => JSON.parse(readFileSync(new URL(name, OUT_DIR), "utf8")) as unknown;
const sha = (text: string) => createHash("sha256").update(text).digest("hex");

/**
 * The figures of each data version. A change of the figure file (its figures or
 * its generator) must come with a new `DATA_VERSION` and a new line here.
 */
const FIGURES_BY_VERSION: Record<string, string> = {
  "2026.12.08-1": "56daa844ee0d985e57218da3bd27dca9549eab044df47b076d37681039a332b2",
  "2026.12.08-2": "56daa844ee0d985e57218da3bd27dca9549eab044df47b076d37681039a332b2",
  "2026.12.17-1": "56daa844ee0d985e57218da3bd27dca9549eab044df47b076d37681039a332b2",
  "2026.12.26-1": "821fd84b4fbcd57d30e7846ad78374fdb5a1551559258d7f490594a1a37463b8",
};

// One table computation is shared, made on first use inside a test (so its time
// and any throw belong to that test, and a filtered run that needs none skips
// it); the H7 case computes its own.
let shared: ReturnType<typeof generate> | undefined;
const generated = () => (shared ??= generate());

describe("gen:mental-rotation", { timeout: 120_000 }, () => {

  it("regenerates the committed data files and record exactly", () => {
    for (const [key, value] of Object.entries(generated().files)) {
      const name = key === "manifest" ? "manifest.json" : FILE_NAMES[key as keyof typeof FILE_NAMES];
      expect(read(name), name).toEqual(value);
    }
    expect(JSON.parse(readFileSync(RECORD_URL, "utf8"))).toEqual(generated().record);
    expect(readdirSync(OUT_DIR).sort()).toEqual(["manifest.json", ...Object.values(FILE_NAMES)].sort());
  });

  it("the committed files load, and the model file holds the frozen constants", () => {
    const data = checkMentalRotationFiles({
      manifest: read("manifest.json"),
      items: read(FILE_NAMES.items),
      figures: read(FILE_NAMES.figures),
      model: read(FILE_NAMES.model),
      scale: read(FILE_NAMES.scale),
      correction: read(FILE_NAMES.correction),
      status: read(FILE_NAMES.status),
    });
    expect(data.manifest.dataVersion).toBe(DATA_VERSION);
    const m = data.model;
    expect(m).toEqual(buildModel(checkH1()));
    expect(m.quadrature).toEqual(QUADRATURE);
    expect(m.blockSeconds).toBe(DESIGN.BLOCK_SECONDS);
    expect(m.minCell).toBe(MIN_CELL);
    expect(m.practice).toEqual({ trials: PRACTICE.TRIALS, feedback: PRACTICE.FEEDBACK, timed: PRACTICE.TIMED });
    expect(m.conditions.attemptedAccuracy.min).toBe(PROCEDURE.FLAG_MIN_ATTEMPTED_ACCURACY);
    expect(m.orderScheme.orders.every((o) => o.count >= MIN_CELL)).toBe(true);
    expect(data.items.blocks.map((s) => [s.id, s.categoryOf, s.a, s.b])).toEqual(estimates.blocks.map((s) => [s.id, s.categoryOf, s.a, s.b]));
    expect(data.items.parameterSource.n).toBe(estimates.n);
    expect(data.scale.norms?.reference.overall).toEqual({
      mean: estimates.norm.mean,
      sd: estimates.norm.sd,
      meanSe: estimates.norm.meanSe,
      sdRelSe: estimates.norm.sdRelSe,
      corr: estimates.norm.corr,
    });
    expect(data.correction.method.figureMargin).toEqual({ sdTheta: estimates.margin.sigmaDelta, sourceFigures: MARGIN.SOURCE_FIGURES, ownFigures: MARGIN.OWN_FIGURES, points: MARGIN.POINTS });
  });

  it("writes only under public/data/mental-rotation/ and its own record, never the matrix or symmetry span files", () => {
    const root = new URL("../../", import.meta.url).href;
    const paths = outputs(generated()).map(([url]) => url.href.slice(root.length));
    expect(paths.sort()).toEqual(
      [...["manifest.json", ...Object.values(FILE_NAMES)].map((n) => `public/data/mental-rotation/${n}`), "tools/mental-rotation/generation-record.json"].sort(),
    );
    const matrix = JSON.parse(readFileSync(new URL("../../public/data/manifest.json", import.meta.url), "utf8")) as Record<string, unknown>;
    expect(JSON.stringify(matrix)).not.toMatch(/mental-rotation/);
  });

  it("the figure file is the generator's output, and a new figure file needs a new data version", () => {
    const committed = readFileSync(new URL(FILE_NAMES.figures, OUT_DIR), "utf8");
    expect(JSON.parse(committed)).toEqual(buildFigures().file);
    expect((JSON.parse(committed) as { figures: unknown[] }).figures).toHaveLength(GENERATOR.COUNT + 45);
    expect((JSON.parse(committed) as { generator: { salt: string } }).generator.salt).toBe(SEEDS.FIGURES);
    const withoutVersion = committed.replace(/"dataVersion": "[^"]*"/, '"dataVersion": ""');
    expect(FIGURES_BY_VERSION[DATA_VERSION]).toBe(sha(withoutVersion));
  });

  it("the table is the mixture over σ_Δ applied once, with the mean curve at Δ = 0", () => {
    const en = enumerateVectors(generated().files.items.blocks, QUADRATURE);
    const once = buildTable(en, shiftMixture(estimates.margin.sigmaDelta, MARGIN.POINTS, MARGIN.SPAN_SD), tableNodes(), TABLE.TAIL).table;
    const none = buildTable(en, shiftMixture(0, MARGIN.POINTS, MARGIN.SPAN_SD), tableNodes(), TABLE.TAIL).table;
    const form = generated().files.correction.forms.standard;
    expect(form.lower).toEqual(once.lower);
    expect(form.upper).toEqual(once.upper);
    expect(form.mean).toEqual(none.mean);
    expect(form.lower.every((x) => x === roundDown(x))).toBe(true);
    expect(form.upper.every((x) => x === roundUp(x))).toBe(true);
  });

  it("the record keeps H7 at or above its threshold, and its status follows the conditions", () => {
    const r = generated().record;
    expect(r.h7.minCoverage).toBeGreaterThanOrEqual(TABLE.MIN_COVERAGE);
    expect(r.h7.nodes).toHaveLength(81);
    expect(r.h7.midpoints).toHaveLength(80);
    expect(r.figureMargin.sdTheta).toBe(estimates.margin.sigmaDelta);
    expect(r.experimental).toBe(experimental(generated().files.status));
    expect(r.missed).toEqual(generated().files.status.conditions.filter((c) => !c.met).map((c) => c.id));
    expect(generated().files.status.conditions.find((c) => c.id === "A1")?.value).toBe(estimates.conditions.A1.value);
    expect(generated().files.status.conditions.find((c) => c.id === "A2")?.value).toBe(estimates.conditions.A2.value);
  });

  it("a synthetic miss of each condition, injected alone, marks only that condition and the files still load as experimental", () => {
    const pass = { A1: 0.5, A2: 0.5, A3: 0.9, A4: 0.01 } as const;
    const miss = { A1: 0.01, A2: 0.0499, A3: 0.6999, A4: 0.1001 } as const;
    for (const id of ["A1", "A2", "A3", "A4"] as const) {
      const g = generate({ estimates, override: { ...pass, [id]: miss[id], refitsFailed: 0 } });
      expect(metOf(g)).toEqual({ A1: id !== "A1", A2: id !== "A2", A3: id !== "A3", A4: id !== "A4" });
      expect(g.record.missed).toEqual([id]);
      expect(experimental(checkMentalRotationFiles(g.files).status)).toBe(true);
    }
    const all = generate({ estimates, override: { ...pass, refitsFailed: 0 } });
    expect(experimental(all.files.status)).toBe(false);
    expect(all.record.experimental).toBe(false);
  });

  it("a passing p with more than 1% failed refits misses A1 and A2; exactly 1% and the thresholds themselves are met", () => {
    const total = estimates.conditions.A1.refits.total;
    const over = buildStatus(estimates, { A3: 0.9, A4: 0.01 }, { A1: 0.5, A2: 0.5, refitsFailed: Math.floor(total * 0.01) + 1 });
    expect(over.conditions.map((c) => c.met)).toEqual([false, false, true, true]);
    const edge = buildStatus(estimates, { A3: 0.7, A4: 0.1 }, { A1: 0.05, A2: 0.05, refitsFailed: total * 0.01 });
    expect(edge.conditions.map((c) => c.met)).toEqual([true, true, true, true]);
  });

  it("records every (figure, angle) pair at which the mirrored figure hides a cube", () => {
    const fig = generated().record.figures;
    const want = generated().files.figures.figures.flatMap((f) =>
      DESIGN.ANGLES.filter((angle) => visibleCubes(mirrored(f.cubes as [number, number, number][]), angle).some((shown) => !shown)).map((angle) => ({ id: f.id, angle })),
    );
    expect(fig.mirroredHidden).toEqual(want);
    expect(mirroredHiddenPairs(generated().files.figures)).toEqual(want);
    expect(fig.mirroredAllVisible).toBe(want.length === 0);
    // The figures themselves never hide a cube (the generator drops those).
    expect(mirroredHiddenPairs({ figures: generated().files.figures.figures.map((f) => ({ ...f, cubes: mirrored(f.cubes as [number, number, number][]).map((c) => [...c]) })) })).toEqual([]);
  });

  it("H1: a changed extract stops with a non-zero exit, names H1 and writes nothing", () => {
    const dir = tempDir();
    const record = new URL("record.json", dir);
    const errors: string[] = [];
    // One selected person dropped from the selection.
    const read: Reader = (n) => (n === DATASET.SCORES ? Buffer.from(readCommitted(n).toString("utf8").replace(/,1\n/, ",0\n")) : readCommitted(n));
    const code = runGenerate({ estimates, read, outDir: dir, recordUrl: record, skipLock: true, log: () => {}, error: (l) => errors.push(l) });
    expect(code).toBe(1);
    expect(errors[0]).toMatch(/^hard stop H1: /);
    expect(errors.at(-1)).toBe("nothing was written");
    expect(readdirSync(dir)).toEqual([]);
    expect(existsSync(record)).toBe(false);
  });

  it("H7: a too-narrow table stops with a non-zero exit, names H7 and writes nothing, the status file included", () => {
    const dir = tempDir();
    const record = new URL("record.json", dir);
    const errors: string[] = [];
    const narrow = (t: { theta: number[]; mean: number[] }) => ({ theta: t.theta, mean: t.mean, lower: t.mean, upper: t.mean });
    const code = runGenerate({ estimates, mutateTable: narrow, outDir: dir, recordUrl: record, skipLock: true, log: () => {}, error: (l) => errors.push(l) });
    expect(code).toBe(1);
    expect(errors.join("\n")).toMatch(/hard stop H7:/);
    expect(readdirSync(dir)).toEqual([]);
    expect(existsSync(new URL(FILE_NAMES.status, dir))).toBe(false);
    expect(existsSync(record)).toBe(false);
  });

  it("--check passes on a fresh write and fails on an edited file", () => {
    const dir = tempDir();
    const record = new URL("record.json", dir);
    const quiet = { log: () => {}, error: () => {}, skipLock: true, outDir: dir, recordUrl: record, estimates };
    expect(runGenerate(quiet)).toBe(0);
    expect(runGenerate({ ...quiet, check: true })).toBe(0);
    const itemsUrl = new URL(FILE_NAMES.items, dir);
    const items = JSON.parse(readFileSync(itemsUrl, "utf8")) as { blocks: { a: number }[] };
    (items.blocks[0] as { a: number }).a += 0.01;
    writeFileSync(itemsUrl, JSON.stringify(items));
    const errors: string[] = [];
    expect(runGenerate({ ...quiet, check: true, error: (l) => errors.push(l) })).toBe(1);
    expect(errors.join("\n")).toMatch(/items\.v1\.json\.blocks\[0\]\.a: committed [\d.]+, recomputed [\d.]+/);
    expect(errors.at(-1)).toBe("the mental rotation data files do not match a regeneration");
  });

  it("--check reports a missing committed file and does not write it", () => {
    const dir = tempDir();
    const record = new URL("record.json", dir);
    const quiet = { log: () => {}, skipLock: true, outDir: dir, recordUrl: record, estimates };
    expect(runGenerate({ ...quiet, error: () => {} })).toBe(0);
    rmSync(record);
    const errors: string[] = [];
    expect(runGenerate({ ...quiet, check: true, error: (l) => errors.push(l) })).toBe(1);
    expect(errors).toEqual([expect.stringMatching(/record\.json does not exist$/), "the mental rotation data files do not match a regeneration"]);
    expect(existsSync(record)).toBe(false);
  });
});

describe("compareGenerated", () => {
  const tol = CHECK.TABLE_TOL;

  it("numbers within the tolerance; structure, strings and booleans exactly", () => {
    expect(compareGenerated({ x: 1 }, { x: 1.25 }, 0.25)).toEqual([]);
    expect(compareGenerated({ x: 1 }, { x: 1.25 + 2 ** -20 }, 0.25)).toEqual([".x: committed 1, recomputed 1.2500009536743164"]);
    expect(compareGenerated({ a: 1 }, { a: 1, b: 2 }, tol)).toEqual([".b: present on one side only"]);
    expect(compareGenerated({ a: [1, 2] }, { a: [1, 2, 3] }, tol)).toEqual([".a: committed [1,2] differs in shape"]);
    expect(compareGenerated({ h: "aa" }, { h: "ab" }, tol)).toEqual(['.h: committed "aa", recomputed "ab"']);
    expect(compareGenerated({ met: true }, { met: false }, tol)).toEqual([".met: committed true, recomputed false"]);
    expect(compareGenerated({ v: "1" }, { v: 1 }, tol)).toEqual(['.v: committed "1", recomputed 1']);
  });
});
