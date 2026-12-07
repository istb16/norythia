import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as v from "valibot";
import { describe, expect, it } from "vitest";
import { loadAllData, type FetchLike } from "../../src/core/data/load.ts";
import { CorrectionFileSchema, type CorrectionFile } from "../../src/core/data/schemas.ts";
import { correctionInputsHash, correctionTablesHash } from "../../src/core/irt/correction.ts";
import { CAT_RULE_VERSION, applyCatResponse, createCatWalk, makeCatBank, selectCatItem } from "../../src/core/irt/cat.ts";
import { estimateEap, makeGrid } from "../../src/core/irt/eap.ts";
import { probability } from "../../src/core/irt/model.ts";
import { mulberry32 } from "../../src/core/irt/rng.ts";
import { formLength, SESSION_MODES } from "../../src/core/session/engine.ts";
import { DATA_VERSION, FILE_NAMES, generateManifest } from "../items/generate.ts";
import {
  CHECK_TOLERANCE,
  CORRECTION_REPLICATIONS,
  CORRECTION_SEED,
  CORRECTION_TAIL,
  CURVES,
  DATA_DIR,
  REPAIR_SE_LIMIT,
  advanceWalk,
  buildCorrection,
  compareCorrection,
  compareRecord,
  countViolations,
  fastEap,
  makeFastEap,
  pathDigest,
  poolAdjacentViolators,
  readInputs,
  readRecord,
  repairCurves,
  replicationDraw,
  roundDown,
  roundNearest,
  roundUp,
  runningMaxFromLeft,
  runningMinFromRight,
  simulateTables,
  simulateTablesParallel,
  tailQuantiles,
  trueThetaNodes,
  type GenerationRecord,
  type NodeSummary,
} from "./generate.ts";

const inputs = readInputs();
const committedText = readFileSync(new URL(FILE_NAMES.correction, DATA_DIR), "utf8");
const committed = (): CorrectionFile => v.parse(CorrectionFileSchema, JSON.parse(committedText));

describe("tailQuantiles", () => {
  const range = (n: number) => Array.from({ length: n }, (_, i) => i);

  it("takes sorted[t] and sorted[R − 1 − t] with t = floor(tail·R)", () => {
    expect(tailQuantiles(range(40), 0.025)).toEqual({ lower: 1, upper: 38 });
    expect(tailQuantiles(range(41), 0.025)).toEqual({ lower: 1, upper: 39 });
  });

  it("sorts numerically, not as text", () => {
    const values = [10, -3, 9, 2, -20, 0, 1, 5, 3, 4, 6, 7, 8, -1, -2, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35];
    expect(values).toHaveLength(40);
    expect(tailQuantiles(values, 0.025)).toEqual({ lower: -3, upper: 34 });
  });

  it("returns the tied value at the cut", () => {
    const values = [0, 5, 5, 5, ...range(36).map((i) => 6 + i)];
    expect(tailQuantiles(values, 0.025).lower).toBe(5);
    const top = [...range(36), 50, 50, 50, 60];
    expect(tailQuantiles(top, 0.025).upper).toBe(50);
  });

  it("keeps lower ≤ upper and leaves at most t values outside", () => {
    const rng = mulberry32(7);
    for (const n of [1, 2, 39, 40, 41, 1000]) {
      const values = Array.from({ length: n }, () => Math.round(rng() * 20) - 10);
      const { lower, upper } = tailQuantiles(values, 0.025);
      const t = Math.floor(0.025 * n);
      expect(lower).toBeLessThanOrEqual(upper);
      expect(values.filter((x) => x < lower).length).toBeLessThanOrEqual(t);
      expect(values.filter((x) => x > upper).length).toBeLessThanOrEqual(t);
    }
  });
});

describe("rounding", () => {
  it("rounds outward to 4 decimals", () => {
    const rng = mulberry32(11);
    for (let i = 0; i < 2000; i++) {
      const x = (rng() - 0.5) * 8;
      const down = roundDown(x);
      const up = roundUp(x);
      expect(down).toBeLessThanOrEqual(x);
      expect(up).toBeGreaterThanOrEqual(x);
      expect(up - down).toBeLessThanOrEqual(1e-4 + 1e-12);
      for (const r of [down, up, roundNearest(x)]) expect(Math.round(r * 1e4) / 1e4).toBe(r);
    }
    expect(roundDown(0.3)).toBe(0.3);
    expect(roundUp(0.3)).toBe(0.3);
    expect(roundDown(-1.23456)).toBe(-1.2346);
    expect(roundUp(-1.23456)).toBe(-1.2345);
  });

  it("keeps a value that already has 4 decimals, even when x · 10⁴ is not an integer", () => {
    // 0.0003 · 10⁴ = 2.9999999999999996 and 0.0007 · 10⁴ = 7.000000000000001.
    expect(roundDown(0.0003)).toBe(0.0003);
    expect(roundUp(0.0007)).toBe(0.0007);
    for (let k = -60000; k <= 60000; k++) {
      const x = k / 1e4;
      expect(roundDown(x)).toBe(x);
      expect(roundUp(x)).toBe(x);
    }
  });
});

describe("trueThetaNodes", () => {
  it("spans the quadrature range in steps of 0.1", () => {
    const nodes = trueThetaNodes(inputs.model);
    expect(nodes).toHaveLength(81);
    expect(nodes[0]).toBe(-4);
    expect(nodes[80]).toBe(4);
    expect(nodes[40]).toBe(0);
    nodes.forEach((x, k) => expect(x).toBe(Math.round((-4 + k * 0.1) * 1e4) / 1e4));
  });

  it("rejects a range that is not whole steps", () => {
    expect(() => trueThetaNodes({ quadrature: { min: -4, max: 4.05, points: 81 } })).toThrow(/steps/);
  });
});

describe("fast EAP", () => {
  it("equals estimateEap on random patterns", () => {
    const eap = makeFastEap(inputs);
    const grid = makeGrid(inputs.model.quadrature);
    const rng = mulberry32(38);
    for (let trial = 0; trial < 200; trial++) {
      const indices = eap.items.map((_, j) => j).filter(() => rng() < 0.6);
      const correct = indices.map(() => rng() < 0.5);
      const responses = indices.map((j, n) => {
        const item = eap.items[j];
        if (!item) throw new Error("index out of range");
        return { itemId: item.id, a: item.a, b: item.b, c: item.c, correct: correct[n] ?? false };
      });
      // Shuffle the responses: estimateEap sorts them by id itself.
      responses.sort(() => rng() - 0.5);
      expect(fastEap(eap, indices, correct)).toBe(estimateEap(grid, responses).theta);
    }
  });
});

describe("replicationDraw", () => {
  const count = inputs.items.items.length;

  it("draws a uint32 session seed and one uniform per bank item, from the replication number only", () => {
    for (const r of [0, 1, 2, 999, CORRECTION_REPLICATIONS - 1]) {
      const draw = replicationDraw(count, r);
      expect(Number.isInteger(draw.sessionSeed)).toBe(true);
      expect(draw.sessionSeed).toBeGreaterThanOrEqual(0);
      expect(draw.sessionSeed).toBeLessThan(4294967296);
      expect(draw.uniforms).toHaveLength(count);
      for (const u of draw.uniforms) expect(u >= 0 && u < 1).toBe(true);
      expect(replicationDraw(count, r)).toEqual(draw);
    }
    expect(replicationDraw(count, 0).sessionSeed).not.toBe(replicationDraw(count, 1).sessionSeed);
  });
});

/**
 * One replication played from scratch with the shared rule (no prefix reuse):
 * the EAPs after the short and the standard length, from `estimateEap`.
 */
function scratchReplication(r: number, theta: number): { short: number; standard: number; ids: string[] } {
  const bank = makeCatBank(inputs.items.items, inputs.model.quadrature);
  const grid = makeGrid(inputs.model.quadrature);
  const byId = new Map(inputs.items.items.map((item) => [item.id, item]));
  const { sessionSeed, uniforms } = replicationDraw(bank.ids.length, r);
  const walk = createCatWalk(bank);
  const responses: { itemId: string; a: number; b: number; c: number; correct: boolean }[] = [];
  let short = NaN;
  while (walk.n < formLength(inputs, "standard")) {
    const j = selectCatItem(walk, sessionSeed, inputs.model.cat.topK);
    const item = byId.get(bank.ids[j] ?? "");
    if (!item) throw new Error("no candidate");
    const correct = (uniforms[j] ?? 1) < probability(theta, item.a, item.b, item.c);
    applyCatResponse(walk, j, correct);
    responses.push({ itemId: item.id, a: item.a, b: item.b, c: item.c, correct });
    if (walk.n === formLength(inputs, "short")) short = estimateEap(grid, responses).theta;
  }
  return { short, standard: estimateEap(grid, responses).theta, ids: responses.map((x) => x.itemId) };
}

describe("simulated sessions", () => {
  it("give the EAP of estimateEap on the item sets the shared rule chooses, with prefix reuse across nodes", () => {
    const theta = [-2, -1.9, -0.3, 0, 0.1, 1.5, 3];
    const replications = 6;
    const tables = simulateTables(inputs, { replications, theta });
    for (let r = 0; r < replications; r++) {
      theta.forEach((t, k) => {
        const scratch = scratchReplication(r, t);
        expect(tables.standard[k]?.[r], `r ${r} θ ${t}`).toBe(scratch.standard);
        expect(tables.short[k]?.[r], `r ${r} θ ${t}`).toBe(scratch.short);
      });
    }
  });

  it("give different item sets across replications", () => {
    const sets = new Set([0, 1, 2, 3, 4].map((r) => scratchReplication(r, 0).ids.slice(0, 24).sort().join(",")));
    expect(sets.size).toBe(5);
  });
});

describe("monotone repair", () => {
  const node = (theta: number, mean: number, lower: number, upper: number, se = 0.01): NodeSummary => ({
    theta,
    mean,
    sd: 0.3,
    lower,
    upper,
    meanSe: se,
    lowerSe: se,
    upperSe: se,
  });

  it("pools adjacent violators of the mean and widens the quantile curves only", () => {
    expect(poolAdjacentViolators([0, 2, 1, 3])).toEqual([0, 1.5, 1.5, 3]);
    expect(poolAdjacentViolators([0, 1, 2])).toEqual([0, 1, 2]);
    expect(runningMinFromRight([0, 2, 1, 3])).toEqual([0, 1, 1, 3]);
    expect(runningMaxFromLeft([0, 2, 1, 3])).toEqual([0, 2, 2, 3]);
    expect(countViolations([0, 2, 1, 3, 2.5])).toBe(2);
  });

  it("records the changed nodes with their values before the repair", () => {
    const nodes = [
      node(-1, -1, -1.5, -0.5),
      node(0, 0.005, -0.495, 0.505),
      node(1, 0, -0.5, 0.5),
      node(2, 1, 0.5, 1.5),
    ];
    const { repaired, repairs } = repairCurves("test", nodes);
    expect(repairs.mean).toEqual({ violations: 1, nodes: [{ index: 1, before: 0.005 }, { index: 2, before: 0 }] });
    expect(repairs.lower).toEqual({ violations: 1, nodes: [{ index: 1, before: -0.495 }] });
    expect(repairs.upper).toEqual({ violations: 1, nodes: [{ index: 2, before: 0.5 }] });
    for (const curve of CURVES) expect(countViolations(repaired.map((s) => s[curve]))).toBe(0);
    expect(repaired[1]?.lower).toBe(-0.5);
    expect(repaired[2]?.upper).toBe(0.505);
  });

  it(`fails when a value moves more than ${REPAIR_SE_LIMIT} Monte Carlo SE`, () => {
    // Pooling moves each mean by 0.025, more than 3 × 0.005.
    const nodes = [node(0, 0.05, -0.5, 0.5, 0.005), node(1, 0, -0.45, 0.55, 0.005)];
    expect(() => repairCurves("test", nodes)).toThrow(/mean at θ 0: .*Monte Carlo SE/);
    // Within the limit it passes.
    expect(() => repairCurves("test", [node(0, 0.05, -0.5, 0.5, 0.01), node(1, 0, -0.45, 0.55, 0.01)])).not.toThrow();
  });

  it("fails when lower < mean < upper does not hold", () => {
    expect(() => repairCurves("test", [node(0, 0, 0, 0.5), node(1, 1, 0.5, 1.5)])).toThrow(/strictly ordered/);
  });
});

describe("committed correction.v1.json", () => {
  it("passes its schema with the current versions", () => {
    const file = committed();
    expect(file.schemaVersion).toBe(1);
    expect(file.dataVersion).toBe(DATA_VERSION);
    expect(generateManifest().files.correction).toBe("correction.v1.json");
  });

  it("records the generator's constants", () => {
    const file = committed();
    expect(file.method).toMatchObject({ seed: CORRECTION_SEED, replications: CORRECTION_REPLICATIONS, tail: CORRECTION_TAIL });
    expect(file.theta).toEqual(trueThetaNodes(inputs.model));
    for (const form of SESSION_MODES) expect(file.forms[form].items).toBe(formLength(inputs, form));
  });

  it("matches both recomputed hashes", () => {
    const file = committed();
    expect(file.method.inputsHash).toBe(correctionInputsHash(inputs.items.items, inputs.model));
    expect(file.method.tablesHash).toBe(correctionTablesHash(file));
  });

  it("stores 4-decimal numbers with rising curves and lower ≤ mean ≤ upper", () => {
    const file = committed();
    for (const form of SESSION_MODES) {
      const { mean, lower, upper } = file.forms[form];
      for (const curve of [mean, lower, upper]) {
        curve.forEach((x, k) => {
          expect(Math.round(x * 1e4) / 1e4).toBe(x);
          if (k > 0) expect(x).toBeGreaterThanOrEqual(curve[k - 1] ?? NaN);
        });
      }
      mean.forEach((m, k) => {
        expect(lower[k]).toBeLessThanOrEqual(m);
        expect(upper[k]).toBeGreaterThanOrEqual(m);
      });
    }
  });

  it("is accepted by the loader with the committed files", async () => {
    const names = ["manifest.json", ...Object.values(FILE_NAMES)];
    const served = Object.fromEntries(names.map((name) => [`/data/${name}`, readFileSync(new URL(name, DATA_DIR), "utf8")]));
    const fetchImpl: FetchLike = async (input) =>
      input in served
        ? new Response(served[input], { status: 200, headers: { "content-type": "application/json" } })
        : new Response("<!doctype html>", { status: 200, headers: { "content-type": "text/html" } });
    const data = await loadAllData(fetchImpl);
    expect(data.correction).toEqual(committed());
  });
});

/**
 * Every 10th node with the first 4,000 replications of the committed streams,
 * without any repair. Each value is compared with the committed table, or
 * with its value before the repair where the generation record lists the
 * node as repaired. Tail shares are checked against 0.025 ± 0.010 (4
 * standard errors); the strict and inclusive pair allows atoms and the
 * outward rounding. No further allowance.
 */
describe("subset regeneration", () => {
  const SUBSET_REPLICATIONS = 4000;
  const file = committed();
  const record = readRecord() as GenerationRecord;
  const nodeIndices = file.theta.map((_, k) => k).filter((k) => k % 10 === 0);
  const theta = nodeIndices.map((k) => file.theta[k] ?? NaN);
  const tables = simulateTables(inputs, { replications: SUBSET_REPLICATIONS, theta });

  /** The committed value, or the pre-repair one where the node was repaired. */
  const reference = (form: (typeof SESSION_MODES)[number], curve: (typeof CURVES)[number], k: number): number => {
    const repaired = record.repairs[form][curve].nodes.find((n) => n.index === k);
    return repaired ? repaired.before : (file.forms[form][curve][k] ?? NaN);
  };

  it("uses the nodes −4, −3, …, 4", () => {
    expect(theta).toEqual([-4, -3, -2, -1, 0, 1, 2, 3, 4]);
  });

  it.each(SESSION_MODES)("%s agrees with the committed tables", (form) => {
    nodeIndices.forEach((k, i) => {
      const x = tables[form][i] as Float64Array;
      const n = x.length;
      const mean = x.reduce((acc, y) => acc + y, 0) / n;
      const sd = Math.sqrt(x.reduce((acc, y) => acc + (y - mean) ** 2, 0) / (n - 1));
      const label = `${form} θ ${theta[i]}`;
      expect(Math.abs(mean - reference(form, "mean", k)), label).toBeLessThanOrEqual((4 * sd) / Math.sqrt(n));

      const lower = reference(form, "lower", k);
      const upper = reference(form, "upper", k);
      const share = (test: (y: number) => boolean) => x.filter(test).length / n;
      expect(share((y) => y < lower), `${label} below lower`).toBeLessThanOrEqual(0.035);
      expect(share((y) => y <= lower + 0.0001), `${label} at or below lower`).toBeGreaterThanOrEqual(0.015);
      expect(share((y) => y > upper), `${label} above upper`).toBeLessThanOrEqual(0.035);
      expect(share((y) => y >= upper - 0.0001), `${label} at or above upper`).toBeGreaterThanOrEqual(0.015);
    });
  });
});

describe("generation record", () => {
  const committedRecord = readRecord() as GenerationRecord;

  it("matches a recomputation of the rule version and the path digest", () => {
    expect(committedRecord.ruleVersion).toBe(CAT_RULE_VERSION);
    expect(committedRecord.pathDigest).toBe(pathDigest(inputs));
    expect(compareRecord(committedRecord, committedRecord)).toEqual([]);
  });

  it("lists, for each version and curve, the repaired nodes and the violation count", () => {
    for (const form of SESSION_MODES) {
      for (const curve of CURVES) {
        const r = committedRecord.repairs[form][curve];
        expect(Number.isInteger(r.violations), `${form} ${curve}`).toBe(true);
        for (const n of r.nodes) expect(Math.round(n.before * 1e6) / 1e6).toBe(n.before);
      }
    }
  });

  it("reports a changed digest, a changed rule version and a changed repair list", () => {
    const generated = structuredClone(committedRecord);
    generated.pathDigest = "0000000000000000";
    generated.ruleVersion = "cat-x";
    generated.repairs.short.upper = { violations: 1, nodes: [{ index: 5, before: 0.123456 }] };
    const drift = compareRecord(committedRecord, generated);
    expect(drift).toContainEqual(expect.stringMatching(/^pathDigest/));
    expect(drift).toContainEqual(expect.stringMatching(/^ruleVersion/));
    expect(drift).toContainEqual(expect.stringMatching(/^repairs\.short\.upper\.violations/));
    expect(drift).toContainEqual(expect.stringMatching(/^repairs\.short\.upper: committed repaired nodes/));
  });

  it("allows pre-repair values within the tolerance and reports larger ones", () => {
    const base = structuredClone(committedRecord);
    base.repairs.standard.mean = { violations: 1, nodes: [{ index: 7, before: 0.5 }] };
    const near = structuredClone(base);
    near.repairs.standard.mean.nodes = [{ index: 7, before: 0.5 + CHECK_TOLERANCE / 2 }];
    expect(compareRecord(near, base)).toEqual([]);
    const far = structuredClone(base);
    far.repairs.standard.mean.nodes = [{ index: 7, before: 0.5 + 2 * CHECK_TOLERANCE }];
    expect(compareRecord(far, base)).toEqual([expect.stringMatching(/^repairs\.standard\.mean node 7/)]);
  });

  it("reports a missing record", () => {
    expect(compareRecord(null, committedRecord)).toEqual([expect.stringMatching(/missing/)]);
  });

  it("reports a damaged shape, even where no node was repaired", () => {
    // A curve with no repaired node: an unreadable list there must not pass as empty.
    const form = SESSION_MODES.find((f) => CURVES.some((c) => committedRecord.repairs[f][c].nodes.length === 0));
    const curve = CURVES.find((c) => form !== undefined && committedRecord.repairs[form][c].nodes.length === 0);
    if (form === undefined || curve === undefined) throw new Error("every curve of the record has a repaired node");
    const damaged = (change: (r: Record<string, unknown>) => void) => {
      const r = structuredClone(committedRecord) as unknown as Record<string, unknown>;
      change(r);
      return compareRecord(r, committedRecord);
    };
    const curveOf = (r: Record<string, unknown>) =>
      ((r.repairs as Record<string, Record<string, unknown>>)[form] as Record<string, Record<string, unknown>>)[curve] as Record<
        string,
        unknown
      >;

    expect(damaged((r) => (curveOf(r).nodes = "x"))).toEqual([
      expect.stringMatching(new RegExp(`^repairs\\.${form}\\.${curve}\\.nodes: .* not a list`)),
    ]);
    expect(damaged((r) => (curveOf(r).nodes = [{ before: 1 }]))).toEqual([
      expect.stringMatching(new RegExp(`^repairs\\.${form}\\.${curve}\\.nodes: `)),
    ]);
    expect(damaged((r) => (curveOf(r).nodes = [null]))).toHaveLength(1);
    expect(damaged((r) => ((r.repairs as Record<string, unknown>)[form] = { ...(r.repairs as Record<string, object>)[form], [curve]: 3 }))).toEqual([
      expect.stringMatching(new RegExp(`^repairs\\.${form}\\.${curve}: .* not an object`)),
    ]);
    expect(damaged((r) => ((r.repairs as Record<string, unknown>)[form] = 5))).toEqual([
      expect.stringMatching(new RegExp(`^repairs\\.${form}: .* not an object`)),
    ]);
    expect(damaged((r) => (r.repairs = {}))).toEqual(SESSION_MODES.map((f) => expect.stringMatching(new RegExp(`^repairs\\.${f}: `))));
    expect(damaged((r) => (r.repairs = null))).toEqual([expect.stringMatching(/^repairs: .* not an object/)]);
  });
});

describe("advanceWalk", () => {
  it("throws when the length asks for more items than the bank's structures", () => {
    const bank = makeCatBank(inputs.items.items, inputs.model.quadrature);
    const walk = createCatWalk(bank);
    expect(() => advanceWalk(walk, 1, inputs.model.cat.topK, bank.structureCount + 1, () => true)).toThrow(/no candidate left/);
    expect(walk.n).toBe(bank.structureCount);
  });
});

describe("worker threads", () => {
  // The fewest replications that still give each worker a chunk: one full
  // chunk and one of a single replication, merged across the two workers.
  // The comparison with three workers and three full chunks is in
  // generate.slow.test.ts.
  it("give byte-identical tables and record for 1 and 2 workers", async () => {
    // The file needs at least two nodes.
    const options = { replications: 501, theta: [-1, 1] };
    const one = await buildCorrection(inputs, { ...options, workers: 1 });
    const two = await buildCorrection(inputs, { ...options, workers: 2 });
    expect(JSON.stringify(two.file)).toBe(JSON.stringify(one.file));
    expect(JSON.stringify(two.record)).toBe(JSON.stringify(one.record));
  }, 60_000);

  it("rejects when a worker fails, and does not hang", async () => {
    // Inputs a worker cannot build its simulation from: it throws at startup.
    const broken = { ...inputs, items: { ...inputs.items, items: null } } as unknown as typeof inputs;
    await expect(simulateTablesParallel(broken, { replications: 1000, theta: [0], workers: 2 })).rejects.toThrow();
  }, 60_000);
});

describe("cli", () => {
  const cli = fileURLToPath(new URL("./cli.ts", import.meta.url));
  it.each([["0"], ["-1"], ["1.5"], ["x"], []])("exits with 2 on --workers %s", (...value: string[]) => {
    const run = spawnSync(process.execPath, [cli, "--check", "--workers", ...value], { encoding: "utf8", timeout: 60_000 });
    expect(run.status).toBe(2);
    expect(run.stderr).toContain("--workers needs a positive integer");
  });
});

describe("compareCorrection", () => {
  it("finds no drift against itself", () => {
    expect(compareCorrection(JSON.parse(committedText), committed())).toEqual([]);
  });

  it("allows differences within the tolerance and reports larger ones", () => {
    const generated = committed();
    const near = committed();
    near.forms.standard.mean[40] = (near.forms.standard.mean[40] ?? 0) + CHECK_TOLERANCE / 2;
    near.method.tablesHash = correctionTablesHash(near);
    expect(compareCorrection(near, generated)).toEqual([]);

    const far = committed();
    far.forms.short.upper[80] = (far.forms.short.upper[80] ?? 0) + 2 * CHECK_TOLERANCE;
    far.method.tablesHash = correctionTablesHash(far);
    expect(compareCorrection(far, generated)).toEqual([expect.stringMatching(/^forms\.short\.upper\[80\]/)]);
  });

  it("reports a stale tablesHash, other inputs and other constants", () => {
    const generated = committed();
    const edited = committed();
    edited.forms.standard.lower[3] = (edited.forms.standard.lower[3] ?? 0) - 0.0001;
    expect(compareCorrection(edited, generated)).toEqual([expect.stringMatching(/tablesHash/)]);

    const other = { ...committed(), dataVersion: "x" };
    other.method = { ...other.method, inputsHash: "0000000000000000", replications: 1 };
    other.method.tablesHash = correctionTablesHash(other);
    const drift = compareCorrection(other, generated);
    expect(drift).toContainEqual(expect.stringMatching(/^dataVersion/));
    expect(drift).toContainEqual(expect.stringMatching(/^method\.inputsHash/));
    expect(drift).toContainEqual(expect.stringMatching(/^method\.replications/));
  });

  it("reports a file that fails its schema", () => {
    expect(compareCorrection({}, committed())).toEqual([expect.stringMatching(/schema/)]);
  });
});
