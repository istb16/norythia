import { describe, expect, it } from "vitest";
import { correctEstimate } from "../../src/core/irt/correction.ts";
import { seriesTablesHash } from "../../src/core/series/hash.ts";
import { toJson } from "../items/generate.ts";
import { evaluateStep, type Criteria } from "./criteria.ts";
import { readDifficulties, readQMatrix, readWeights } from "./dataset.ts";
import { SESSION_CHUNK, buildDesign, compareRecord, roundDeep, summarizeFixed, unansweredItems, type DesignOptions } from "./design.ts";
import { CAP_SCENARIO, CORRECTION, CRITERIA, SEEDS } from "./rule.ts";

// A small deterministic run of the whole design. The full run with every
// pre-registered count is `npm run sim:series -- --check`, in CI only.
const SMALL: DesignOptions = {
  ladder: [2, 3],
  tableReplications: 600,
  fixedReplications: 200,
  marginalReplications: 2000,
  batches: 20,
  capReplications: 100,
};

describe("series design (small run)", () => {
  it("is the same for 1 and 2 workers and carries every part of the record", async () => {
    const one = await buildDesign({ ...SMALL, workers: 1 });
    const two = await buildDesign({ ...SMALL, workers: 2 });
    expect(JSON.stringify(two.record)).toBe(JSON.stringify(one.record));
    expect(compareRecord(one.record, two.record)).toEqual([]);

    const r = one.record;
    expect(r.methodVersion).toBe("series-1");
    expect(r.counts).toMatchObject({ tableReplications: 600, nodes: 81, ladder: [2, 3] });
    expect(r.steps.map((s) => [s.k, s.items])).toEqual([
      [2, 22],
      [3, 33],
    ]);
    for (const s of r.steps) {
      expect(s.fixed).toHaveLength(23);
      expect(s.conditions.map((c) => c.id)).toEqual(["P1", "P2", "P3", "P4", "P5"]);
      expect(Object.keys(s.variants)).toEqual(["noError", "altItemSd", "correlated", "tauUpper"]);
      // The cap scenario: both shares at every θ, report only.
      expect(s.cap.map((c) => [c.share, c.theta])).toEqual(
        CAP_SCENARIO.UNANSWERED_SHARES.flatMap((share) => CAP_SCENARIO.THETA.map((theta) => [share, theta])),
      );
      expect(s.cap.map((c) => c.unanswered)).toEqual(
        CAP_SCENARIO.UNANSWERED_SHARES.flatMap((share) => CAP_SCENARIO.THETA.map(() => unansweredItems(share, s.items))),
      );
      const again = evaluateStep({ k: s.k, fixed: s.fixed, marginal: s.marginal }, { first: -4, last: 4 });
      expect(again.pass).toBe(s.pass);
    }
    if (r.outcome === "passed") {
      expect(r.table?.k).toBe(r.chosenK);
      expect(r.table?.items).toBe(11 * (r.chosenK ?? NaN));
    } else {
      expect(r.table).toBeNull();
    }
  });

  it("assembles session tasks of several chunks as one", async () => {
    // Just over SESSION_CHUNK: every marginal and variant job splits into a full chunk and a short one.
    const replications = SESSION_CHUNK + 200;
    const over: DesignOptions = { ...SMALL, ladder: [2], marginalReplications: replications, fixedReplications: 50, capReplications: 20 };
    const one = await buildDesign({ ...over, workers: 1 });
    const two = await buildDesign({ ...over, workers: 2 });
    const single = await buildDesign({ ...over, workers: 2, sessionChunk: replications });
    // Small chunks also split the fixed and cap jobs, with a short last chunk (50 = 3·16 + 2).
    const small = await buildDesign({ ...over, workers: 2, sessionChunk: 16 });
    expect(one.record.counts.marginalReplications).toBe(replications);
    expect(one.record.steps[0]?.marginal.n).toBe(replications);
    for (const other of [two, single, small]) expect(JSON.stringify(other.record)).toBe(JSON.stringify(one.record));
  }, 120_000);

  it("stores a number that is not finite as null, so a written record compares equal", () => {
    const table = { items: 22, theta: [-1, 0, 1], mean: [-1, 0, 1], lower: [-2, -1, 0], upper: [0, 1, 2] };
    // Every interval is open below, and one session has no SD.
    const row = summarizeFixed(0, Float64Array.of(-5), table);
    expect(row.finite).toBe(0);
    expect(row.meanWidth).toBeNull();
    expect(row.eapSd).toBeNaN();
    const rounded = roundDeep({ row, values: [NaN, Infinity, -Infinity, 0.1234567, 3] });
    expect(rounded.row.eapSd).toBeNull();
    expect(rounded.values).toEqual([null, null, null, 0.123457, 3]);
    const written = JSON.parse(toJson(rounded)) as unknown;
    expect(written).toEqual(rounded);
    expect(compareRecord(written, rounded)).toEqual([]);
    expect(compareRecord(roundDeep({ x: NaN }), roundDeep({ x: NaN }))).toEqual([]);
  });

  it("the tables are monotone and invert as the app will invert them", async () => {
    // Thresholds no small run can miss, so the step passes and its table is recorded.
    const open: Criteria = {
      ...CRITERIA,
      P1_RELIABILITY: -1,
      P2_COVERAGE: 0,
      P3_MEAN_BIAS: 9,
      P3_MEDIAN_BIAS: 9,
      P3_EDGE_THETA: [],
      P4_SD_FACTOR: 1e9,
      P5_OPEN_SHARE: 0,
      P5_BOUND_SHARE_MIN: 0,
      P5_BOUND_SHARE_MAX: 1,
    };
    const { record } = await buildDesign({ ...SMALL, ladder: [2], criteria: open });
    expect(record.chosenK).toBe(2);
    const t = record.table;
    if (!t) throw new Error("no table");
    for (const curve of [t.mean, t.lower, t.upper]) {
      curve.forEach((x, i) => i > 0 && expect(x).toBeGreaterThanOrEqual(curve[i - 1] ?? -Infinity));
    }
    const c = correctEstimate(0, t, t.theta);
    expect(c.lo.value).toBeLessThan(c.theta.value);
    expect(c.hi.value).toBeGreaterThan(c.theta.value);
    // The recorded table carries its own hash, the same as its step's.
    expect(t.k).toBe(2);
    expect(t.items).toBe(22);
    expect(t.method).toEqual({ seed: SEEDS.TABLE, replications: SMALL.tableReplications, tail: CORRECTION.TAIL });
    expect(t.tablesHash).toBe(seriesTablesHash(t.method, t));
    expect(t.tablesHash).toBe(record.steps[0]?.tablesHash);
    expect(t.theta).toHaveLength(record.counts.nodes);
    // A changed value or method no longer matches.
    expect(seriesTablesHash(t.method, { ...t, mean: t.mean.map((x, i) => (i === 40 ? x + 1e-6 : x)) })).not.toBe(t.tablesHash);
    expect(seriesTablesHash({ ...t.method, replications: 601 }, t)).not.toBe(t.tablesHash);
  });

  it("records a miss with no k and no table when τ is inflated", async () => {
    const { record } = await buildDesign({ ...SMALL, ladder: [2], components: { tau: 3 } });
    expect(record.outcome).toBe("missed");
    expect(record.chosenK).toBeNull();
    expect(record.narrowPass).toBe(false);
    expect(record.table).toBeNull();
    expect(record.steps[0]?.conditions.find((c) => c.id === "P1")?.pass).toBe(false);
  });

  it("records a miss on a ladder cut to k = 2 with an unreachable floor", async () => {
    const { record } = await buildDesign({ ...SMALL, ladder: [2], criteria: { ...CRITERIA, P1_RELIABILITY: 1.01 } });
    expect(record.outcome).toBe("missed");
    expect(record.chosenK).toBeNull();
    expect(record.table).toBeNull();
  });

  it("stops on D1, D2 and D3 before simulating anything", async () => {
    const items = readDifficulties();
    const qMatrix = readQMatrix();
    const weights = readWeights();
    await expect(buildDesign({ ...SMALL, inputs: { items: items.slice(1) } })).rejects.toThrow(/^D1 fails/);
    const shifted = { ...weights, lltm_e: { ...weights.lltm_e, constant: weights.lltm_e.constant + 0.05 } };
    await expect(buildDesign({ ...SMALL, inputs: { weights: shifted } })).rejects.toThrow(/^D2 fails/);
    // Every item of a model at the same Rasch value: σ_w² goes to its lower bound.
    const flat = items.map((i) => ({ ...i, rasch: i.lltmE }));
    await expect(buildDesign({ ...SMALL, inputs: { items: flat, qMatrix } })).rejects.toThrow(/^D3 fails/);
  });

  it("compares records number by number within the tolerance", () => {
    const a = { x: 1, y: [0.5, "s"], z: { w: true } };
    expect(compareRecord(a, { x: 1 + 1e-7, y: [0.5, "s"], z: { w: true } })).toEqual([]);
    expect(compareRecord(a, { x: 1.001, y: [0.5, "s"], z: { w: true } })).toHaveLength(1);
    expect(compareRecord(a, { x: 1, y: [0.5], z: { w: true } })).toHaveLength(1);
    expect(compareRecord(a, { x: 1, y: [0.5, "t"], z: { w: false } })).toHaveLength(2);
    expect(compareRecord(a, { x: 1, y: [0.5, "s"], z: { w: true }, extra: 1 })).toHaveLength(1);
  });

  it("rounds the unanswered share up to whole items", () => {
    expect([22, 33, 44, 55, 66].map((n) => unansweredItems(0.1, n))).toEqual([3, 4, 5, 6, 7]);
    expect([22, 33, 44, 55, 66].map((n) => unansweredItems(0.25, n))).toEqual([6, 9, 11, 14, 17]);
    expect(unansweredItems(0.1, 30)).toBe(3);
  });
});
