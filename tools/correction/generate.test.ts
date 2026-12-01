import { readFileSync } from "node:fs";
import * as v from "valibot";
import { describe, expect, it } from "vitest";
import { loadAllData, type FetchLike } from "../../src/core/data/load.ts";
import { CorrectionFileSchema, type CorrectionFile } from "../../src/core/data/schemas.ts";
import { correctionInputsHash, correctionTablesHash } from "../../src/core/irt/correction.ts";
import { estimateEap, makeGrid } from "../../src/core/irt/eap.ts";
import { mulberry32 } from "../../src/core/irt/rng.ts";
import { formLength, SESSION_MODES } from "../../src/core/session/engine.ts";
import { formOrder } from "../../src/core/session/form.ts";
import { DATA_VERSION, FILE_NAMES, generateManifest } from "../items/generate.ts";
import {
  CHECK_TOLERANCE,
  CORRECTION_REPLICATIONS,
  CORRECTION_SEED,
  CORRECTION_TAIL,
  DATA_DIR,
  compareCorrection,
  fastEap,
  makeFastEap,
  readInputs,
  replicationDraw,
  roundDown,
  roundNearest,
  roundUp,
  simulateForm,
  tailQuantiles,
  trueThetaNodes,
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
  const eap = makeFastEap(inputs);

  it.each(SESSION_MODES)("takes the %s item set from formOrder", (form) => {
    for (const r of [0, 1, 2, 999, 39_999]) {
      const draw = replicationDraw(inputs, eap, form, r);
      expect(Number.isInteger(draw.sessionSeed)).toBe(true);
      expect(draw.sessionSeed).toBeGreaterThanOrEqual(0);
      expect(draw.sessionSeed).toBeLessThan(4294967296);
      const expected = formOrder(inputs.items.items, draw.sessionSeed, inputs.model.form.blockSize)
        .slice(0, formLength(inputs, form))
        .sort();
      expect(draw.indices.map((j) => eap.items[j]?.id)).toEqual(expected);
      expect(draw.uniforms).toHaveLength(draw.indices.length);
      expect(replicationDraw(inputs, eap, form, r)).toEqual(draw);
    }
  });

  it("gives different short item sets across replications", () => {
    const sets = new Set([0, 1, 2, 3, 4].map((r) => replicationDraw(inputs, eap, "short", r).indices.join(",")));
    expect(sets.size).toBe(5);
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
 * Every 10th node with the first 4,000 replications of the committed streams.
 * Tail shares are checked against 0.025 ± 0.010 (4 standard errors); the
 * strict and inclusive pair allows atoms and the outward rounding.
 */
describe("subset regeneration", () => {
  const SUBSET_REPLICATIONS = 4000;
  const file = committed();
  const nodeIndices = file.theta.map((_, k) => k).filter((k) => k % 10 === 0);
  const theta = nodeIndices.map((k) => file.theta[k] ?? NaN);

  it("uses the nodes −4, −3, …, 4", () => {
    expect(theta).toEqual([-4, -3, -2, -1, 0, 1, 2, 3, 4]);
  });

  it.each(SESSION_MODES)("%s agrees with the committed tables", (form) => {
    const values = simulateForm(inputs, form, { replications: SUBSET_REPLICATIONS, theta });
    const table = file.forms[form];
    nodeIndices.forEach((k, i) => {
      const x = values[i] as Float64Array;
      const n = x.length;
      const mean = x.reduce((acc, y) => acc + y, 0) / n;
      const sd = Math.sqrt(x.reduce((acc, y) => acc + (y - mean) ** 2, 0) / (n - 1));
      const label = `${form} θ ${theta[i]}`;
      expect(Math.abs(mean - (table.mean[k] ?? NaN)), label).toBeLessThanOrEqual((4 * sd) / Math.sqrt(n));

      const lower = table.lower[k] ?? NaN;
      const upper = table.upper[k] ?? NaN;
      const share = (test: (y: number) => boolean) => x.filter(test).length / n;
      expect(share((y) => y < lower), `${label} below lower`).toBeLessThanOrEqual(0.035);
      expect(share((y) => y <= lower + 0.0001), `${label} at or below lower`).toBeGreaterThanOrEqual(0.015);
      expect(share((y) => y > upper), `${label} above upper`).toBeLessThanOrEqual(0.035);
      expect(share((y) => y >= upper - 0.0001), `${label} at or above upper`).toBeGreaterThanOrEqual(0.015);
    });
  });

  it("gives curves that rise with θ in every replication", () => {
    const values = simulateForm(inputs, "short", { replications: 200, theta: file.theta });
    for (let r = 0; r < 200; r++) {
      for (let k = 1; k < values.length; k++) {
        expect(values[k]?.[r]).toBeGreaterThanOrEqual(values[k - 1]?.[r] ?? NaN);
      }
    }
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
