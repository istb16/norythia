import * as v from "valibot";
import { describe, expect, it } from "vitest";
import correctionJson from "../../../public/data/correction.v1.json";
import itemsJson from "../../../public/data/items.v1.json";
import modelJson from "../../../public/data/model.v1.json";
import { CorrectionFileSchema, ItemsFileSchema, ModelSchema } from "../data/schemas.ts";
import { CAT_RULE_VERSION, applyCatResponse, createCatWalk, makeCatBank, selectCatItem } from "./cat.ts";
import {
  correctEstimate,
  correctionInputsHash,
  correctionTablesHash,
  curveAt,
  fnv1a64,
  type CorrectedEstimate,
} from "./correction.ts";
import { estimateEap, makeGrid } from "./eap.ts";

const items = () => v.parse(ItemsFileSchema, structuredClone(itemsJson)).items;
const model = () => v.parse(ModelSchema, structuredClone(modelJson));
const correction = () => v.parse(CorrectionFileSchema, structuredClone(correctionJson));

describe("fnv1a64", () => {
  it.each([
    ["", "cbf29ce484222325"],
    ["a", "af63dc4c8601ec8c"],
    ["foobar", "85944171f73967e8"],
  ])("matches the reference value for %j", (text, hash) => {
    expect(fnv1a64(text)).toBe(hash);
  });

  it("hashes UTF-8 bytes", () => {
    expect(fnv1a64("θ")).not.toBe(fnv1a64("¸"));
    expect(fnv1a64("θ")).toMatch(/^[0-9a-f]{16}$/);
  });
});

describe("correctionInputsHash", () => {
  const base = correctionInputsHash(items(), model());

  it("is what the committed tables were built from", () => {
    expect(correction().method.inputsHash).toBe(base);
  });

  it("does not depend on the order of the bank", () => {
    expect(correctionInputsHash([...items()].reverse(), model())).toBe(base);
  });

  it("changes with one item's parameter", () => {
    for (const key of ["a", "b", "c"] as const) {
      const list = items();
      const first = list[0];
      if (!first) throw new Error("no items");
      first[key] += 0.001;
      expect(correctionInputsHash(list, model()), key).not.toBe(base);
    }
  });

  it("changes with an item id", () => {
    const list = items();
    const last = list[list.length - 1];
    if (!last) throw new Error("no items");
    last.id = "zz";
    expect(correctionInputsHash(list, model())).not.toBe(base);
  });

  it("changes with an item's structure", () => {
    const list = items();
    const first = list[0];
    if (!first) throw new Error("no items");
    first.source = { ...first.source, template: 999 };
    expect(correctionInputsHash(list, model())).not.toBe(base);
  });

  it("changes with the quadrature and the selection constants", () => {
    const changes: ((m: ReturnType<typeof model>) => void)[] = [
      (m) => (m.quadrature.points = 41),
      (m) => (m.quadrature.min = -5),
      (m) => (m.quadrature.max = 5),
      (m) => (m.cat.shortItems = 25),
      (m) => (m.cat.topK = 4),
    ];
    for (const change of changes) {
      const m = model();
      change(m);
      expect(correctionInputsHash(items(), m)).not.toBe(base);
    }
  });

  it("changes with the selection rule version", () => {
    expect(correctionInputsHash(items(), model(), CAT_RULE_VERSION)).toBe(base);
    expect(correctionInputsHash(items(), model(), `${CAT_RULE_VERSION}-edited`)).not.toBe(base);
  });
});

describe("correctionTablesHash", () => {
  it("matches the committed tables", () => {
    const file = correction();
    expect(correctionTablesHash(file)).toBe(file.method.tablesHash);
  });

  it("does not cover the hashes themselves", () => {
    const file = correction();
    const hash = correctionTablesHash(file);
    file.method.inputsHash = "0000000000000000";
    file.method.tablesHash = "0000000000000000";
    expect(correctionTablesHash(file)).toBe(hash);
  });

  it("changes with any constant, node or curve value", () => {
    const hash = correctionTablesHash(correction());
    const changes: ((c: ReturnType<typeof correction>) => void)[] = [
      (c) => (c.method.seed += 1),
      (c) => (c.method.replications += 1),
      (c) => (c.method.tail = 0.05),
      (c) => (c.theta[3] = (c.theta[3] ?? 0) + 0.0001),
      (c) => (c.forms.standard.items += 1),
      (c) => (c.forms.short.items += 1),
      (c) => (c.forms.standard.mean[40] = (c.forms.standard.mean[40] ?? 0) + 0.0001),
      (c) => (c.forms.short.lower[10] = (c.forms.short.lower[10] ?? 0) - 0.0001),
      (c) => (c.forms.short.upper[70] = (c.forms.short.upper[70] ?? 0) + 0.0001),
    ];
    for (const change of changes) {
      const file = correction();
      change(file);
      expect(correctionTablesHash(file)).not.toBe(hash);
    }
  });
});

/**
 * A small hand table: five nodes, a flat stretch of the mean between θ = −1
 * and θ = 0, and quantile curves that keep lower ≤ mean ≤ upper.
 */
const FIXTURE_THETA = [-2, -1, 0, 1, 2];
const FIXTURE = {
  mean: [-1, -0.5, -0.5, 0.5, 1],
  lower: [-1.5, -1.2, -0.9, 0, 0.6],
  upper: [-0.6, 0, 0.1, 1, 1.4],
};
type Table = typeof FIXTURE;

const FORMS = ["standard", "short"] as const;

const tables = (): { name: string; theta: number[]; table: Table }[] => {
  const file = correction();
  return [
    { name: "the hand table", theta: FIXTURE_THETA, table: FIXTURE },
    ...FORMS.map((form) => ({ name: `the shipped ${form} table`, theta: file.theta, table: file.forms[form] })),
  ];
};

/** Values of x on and around every table value, and far beyond both ends. */
function sweep(table: Table): number[] {
  const out = new Set<number>([-1e9, -5, 5, 1e9]);
  for (const curve of [table.mean, table.lower, table.upper]) {
    for (const y of curve) {
      for (const d of [-1e-6, 0, 1e-6, 0.03]) out.add(y + d);
    }
  }
  return [...out].sort((x, y) => x - y);
}

describe("curveAt", () => {
  it("interpolates linearly and keeps the end values outside the nodes", () => {
    expect(curveAt(FIXTURE.mean, FIXTURE_THETA, -1.5)).toBeCloseTo(-0.75, 12);
    expect(curveAt(FIXTURE.mean, FIXTURE_THETA, -0.5)).toBe(-0.5);
    expect(curveAt(FIXTURE.mean, FIXTURE_THETA, 0.1)).toBeCloseTo(-0.4, 12);
    expect(curveAt(FIXTURE.mean, FIXTURE_THETA, 1)).toBe(0.5);
    expect(curveAt(FIXTURE.mean, FIXTURE_THETA, -9)).toBe(-1);
    expect(curveAt(FIXTURE.mean, FIXTURE_THETA, 9)).toBe(1);
  });

  it("rejects a curve whose length differs from its nodes, and empty nodes", () => {
    expect(() => curveAt(FIXTURE.mean.slice(1), FIXTURE_THETA, 0)).toThrow(RangeError);
    expect(() => curveAt([...FIXTURE.mean, 2], FIXTURE_THETA, 0)).toThrow(RangeError);
    expect(() => curveAt([], [], 0)).toThrow(RangeError);
  });
});

describe("correctEstimate on the hand table", () => {
  const run = (x: number) => correctEstimate(x, FIXTURE, FIXTURE_THETA);

  it("inverts the mean in the right segment", () => {
    // The segments either side of [0, 1] would give other values.
    expect(run(0).theta).toEqual({ value: 0.5, bound: null });
    expect(run(-0.75).theta.value).toBeCloseTo(-1.5, 12);
    expect(run(0.75).theta.value).toBeCloseTo(1.5, 12);
    expect(run(-0.75).theta.bound).toBeNull();
  });

  it("gives the left end of a flat stretch and interpolates just above it", () => {
    expect(run(-0.5).theta).toEqual({ value: -1, bound: null });
    expect(run(-0.4).theta.value).toBeCloseTo(0.1, 12);
    expect(run(-0.5 + 1e-9).theta.value).toBeGreaterThan(0);
  });

  it("flags values at or beyond the ends of the mean", () => {
    expect(run(-1).theta).toEqual({ value: -2, bound: "atOrBelow" });
    expect(run(1).theta).toEqual({ value: 2, bound: "atOrAbove" });
  });

  it("snaps the interval ends outward to nodes", () => {
    expect(run(0)).toMatchObject({ lo: { value: -2, bound: null }, hi: { value: 2, bound: null } });
    expect(run(-0.75)).toMatchObject({ lo: { value: -2, bound: "atOrBelow" }, hi: { value: 1, bound: null } });
    expect(run(0.5)).toMatchObject({ lo: { value: 0, bound: null }, hi: { value: 2, bound: null } });
    expect(run(0.7)).toMatchObject({ lo: { value: 0, bound: null }, hi: { value: 2, bound: "atOrAbove" } });
    expect(run(1.2)).toMatchObject({ lo: { value: 1, bound: null }, hi: { value: 2, bound: "atOrAbove" } });
  });

  it("rejects a single node", () => {
    expect(() => correctEstimate(0, { mean: [0], lower: [-1], upper: [1] }, [0])).toThrow(RangeError);
  });

  it.each(["mean", "lower", "upper"] as const)("rejects a %s curve whose length differs from the nodes", (key) => {
    const short = { ...FIXTURE, [key]: FIXTURE[key].slice(1) };
    expect(() => correctEstimate(0, short, FIXTURE_THETA)).toThrow(RangeError);
    const long = { ...FIXTURE, [key]: [...FIXTURE[key], 9] };
    expect(() => correctEstimate(0, long, FIXTURE_THETA)).toThrow(RangeError);
  });
});

describe.each(tables().map((t) => [t.name, t] as const))("correctEstimate on %s", (_name, { theta, table }) => {
  const last = theta.length - 1;
  const xs = sweep(table);
  const results = xs.map((x) => correctEstimate(x, table, theta));
  const below = { value: theta[0], bound: "atOrBelow" };
  const above = { value: theta[last], bound: "atOrAbove" };

  it("rejects NaN", () => {
    expect(() => correctEstimate(NaN, table, theta)).toThrow(RangeError);
  });

  it("gives everything at or below the first node when nothing lies below", () => {
    for (const x of [(table.lower[0] ?? NaN) - 0.1, -Infinity]) {
      expect(correctEstimate(x, table, theta)).toEqual({ theta: below, lo: below, hi: below });
    }
  });

  it("gives everything at or above the last node when nothing lies above", () => {
    for (const x of [(table.upper[last] ?? NaN) + 0.1, Infinity]) {
      expect(correctEstimate(x, table, theta)).toEqual({ theta: above, lo: above, hi: above });
    }
  });

  it("maps interior values back exactly (round trip)", () => {
    const m0 = table.mean[0] ?? NaN;
    const mK = table.mean[last] ?? NaN;
    for (let s = 1; s < 200; s++) {
      const x = m0 + ((mK - m0) * s) / 200;
      const { theta: point } = correctEstimate(x, table, theta);
      expect(point.bound).toBeNull();
      expect(Math.abs(curveAt(table.mean, theta, point.value) - x)).toBeLessThanOrEqual(1e-9);
      // The smallest θ that reaches x: just below it the mean is lower.
      expect(curveAt(table.mean, theta, point.value - 1e-6)).toBeLessThan(x);
    }
  });

  it("puts each end and flag exactly where its condition holds", () => {
    const l = (k: number) => table.lower[k] ?? NaN;
    const u = (k: number) => table.upper[k] ?? NaN;
    xs.forEach((x, n) => {
      const { theta: point, lo, hi } = results[n] as CorrectedEstimate;
      const label = `x = ${x}`;
      expect(point.bound === "atOrBelow", label).toBe(x <= (table.mean[0] ?? NaN));
      expect(point.bound === "atOrAbove", label).toBe(x >= (table.mean[last] ?? NaN));
      expect(lo.bound === "atOrBelow", label).toBe(x <= u(0));
      expect(lo.bound === "atOrAbove", label).toBe(x > u(last));
      expect(hi.bound === "atOrAbove", label).toBe(x >= l(last));
      expect(hi.bound === "atOrBelow", label).toBe(x < l(0));
      if (hi.bound === null) {
        const j = theta.indexOf(hi.value);
        expect(j, label).toBeGreaterThan(0);
        expect(l(j - 1) <= x && x < l(j), label).toBe(true);
      }
      if (lo.bound === null) {
        const j = theta.indexOf(lo.value);
        expect(j, label).toBeGreaterThanOrEqual(0);
        expect(j, label).toBeLessThan(last);
        expect(u(j) < x && x <= u(j + 1), label).toBe(true);
      }
    });
  });

  it("keeps lower end ≤ θ* ≤ upper end, never NaN, each rising with x", () => {
    results.forEach((r, n) => {
      for (const value of [r.lo.value, r.theta.value, r.hi.value]) expect(Number.isFinite(value)).toBe(true);
      expect(r.lo.value).toBeLessThanOrEqual(r.theta.value);
      expect(r.theta.value).toBeLessThanOrEqual(r.hi.value);
      const prev = results[n - 1];
      if (prev) {
        expect(r.lo.value).toBeGreaterThanOrEqual(prev.lo.value);
        expect(r.theta.value).toBeGreaterThanOrEqual(prev.theta.value);
        expect(r.hi.value).toBeGreaterThanOrEqual(prev.hi.value);
      }
    });
  });
});

describe("correctEstimate on shipped short sessions", () => {
  const file = correction();
  const m = model();
  const grid = makeGrid(m.quadrature);
  const bank = items();
  const byId = new Map(bank.map((item) => [item.id, item]));
  const catBank = makeCatBank(bank, m.quadrature);
  /** A short session through the adaptive rule, answering step n with `correct(n)`. */
  const eapOf = (correct: (index: number) => boolean) => {
    const walk = createCatWalk(catBank);
    const responses = [];
    for (let index = 0; index < file.forms.short.items; index++) {
      const j = selectCatItem(walk, 12345, m.cat.topK);
      const id = catBank.ids[j] ?? "";
      const item = byId.get(id);
      if (!item) throw new Error(`unknown item ${id}`);
      applyCatResponse(walk, j, correct(index));
      responses.push({ itemId: id, a: item.a, b: item.b, c: item.c, correct: correct(index) });
    }
    return estimateEap(grid, responses).theta;
  };

  it.each([
    ["all correct", () => true],
    ["near chance (one in eight correct)", (index: number) => index % 8 === 0],
  ])("moves the EAP away from 0 when %s", (_, correct) => {
    const x = eapOf(correct);
    const corrected = correctEstimate(x, file.forms.short, file.theta);
    expect(Math.abs(corrected.theta.value)).toBeGreaterThan(Math.abs(x));
    expect(Math.sign(corrected.theta.value)).toBe(Math.sign(x));
  });
});
