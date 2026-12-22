import { describe, expect, it } from "vitest";
import modelJson from "../../../public/data/composite/model.v1.json";
import manifestJson from "../../../public/data/composite/manifest.json";
import scaleJson from "../../../public/data/scale.v1.json";
import * as v from "valibot";
import { Z_95 } from "../irt/eap.ts";
import { scodeComponent, thetaComponent } from "./components.ts";
import { compositeAt, compositeOf, componentSe, type CompositeScale, type WeightedComponent } from "./compute.ts";
import { CompositeManifestSchema, CompositeModelSchema } from "./schemas.ts";

const SCALE: CompositeScale = { scores: { iq: { mean: 100, sd: 15 }, deviation: { mean: 50, sd: 10 } }, display: { zMin: -3, zMax: 3 } };
const MODEL = { rho: 0.4, rhoRange: [0.3, 0.5] as const, tau: 0.33 };
const at = (z: number, se: number, weight = 1): WeightedComponent => ({ z, lo: z - Z_95 * se, hi: z + Z_95 * se, open: null, weight });

describe("composite data (#18)", () => {
  it("the shipped files validate and agree on versions", () => {
    const manifest = v.parse(CompositeManifestSchema, manifestJson);
    const model = v.parse(CompositeModelSchema, modelJson);
    expect(model.dataVersion).toBe(manifest.dataVersion);
    expect(model.components).toEqual(["matrix", "symmetry-span", "mental-rotation", "symbol-coding", "vocabulary"]);
  });

  it("refuses ρ outside its range and repeated components", () => {
    expect(v.safeParse(CompositeModelSchema, { ...modelJson, rho: 0.6 }).success).toBe(false);
    expect(v.safeParse(CompositeModelSchema, { ...modelJson, components: ["matrix", "matrix"] }).success).toBe(false);
    expect(v.safeParse(CompositeModelSchema, { ...modelJson, extra: 1 }).success).toBe(false);
  });

  it("refuses a missing task's weight, a missing form's and a weight of 0", () => {
    const missing = Object.fromEntries(Object.entries(modelJson.weights).filter(([id]) => id !== "vocabulary"));
    expect(v.safeParse(CompositeModelSchema, { ...modelJson, weights: missing }).success).toBe(false);
    expect(v.safeParse(CompositeModelSchema, { ...modelJson, weights: { ...modelJson.weights, matrix: { standard: 1.1 } } }).success).toBe(false);
    expect(v.safeParse(CompositeModelSchema, { ...modelJson, weights: { ...modelJson.weights, matrix: { standard: 1.1, short: 0 } } }).success).toBe(false);
  });

  it("the matrix scale's display bounds and score scales are the ones the composite uses", () => {
    const norms = (scaleJson as { norms: { scores: CompositeScale["scores"]; display: CompositeScale["display"] } }).norms;
    expect(norms.scores.iq).toMatchObject({ mean: 100, sd: 15 });
    expect(norms.display.zMin).toBeLessThan(0);
  });
});

describe("compositeAt", () => {
  it("divides the sum by the SD of a sum of correlated standardized scores", () => {
    const comps = [at(1, 0), at(1, 0), at(1, 0)];
    const d = 3 + 6 * 0.4;
    expect(compositeAt(comps, 0.4, 0).z).toBeCloseTo(3 / Math.sqrt(d), 12);
    expect(compositeAt(comps, 0.4, 0).se).toBe(0);
  });

  it("weights each component, and the SD of the sum with them", () => {
    const comps = [at(1, 0.3, 1), at(-0.5, 0.8, 0.5)];
    const d = 1 + 0.25 + 2 * 0.5 * 0.4;
    const got = compositeAt(comps, 0.4, 0.33);
    expect(got.z).toBeCloseTo((1 - 0.25) / Math.sqrt(d), 12);
    expect(got.se).toBeCloseTo(Math.sqrt((0.09 + 0.33 ** 2 + 0.25 * (0.64 + 0.33 ** 2)) / d), 12);
  });

  it("only the ratios of the weights matter", () => {
    const one = compositeAt([at(1, 0.3, 1), at(0.2, 0.5, 0.5)], 0.4, 0.33);
    const two = compositeAt([at(1, 0.3, 2), at(0.2, 0.5, 1)], 0.4, 0.33);
    expect(two.z).toBeCloseTo(one.z, 12);
    expect(two.se).toBeCloseTo(one.se, 12);
  });

  it("adds τ² to every component's error variance", () => {
    const comps = [at(0, 0.3), at(0, 0.4)];
    const d = 2 + 2 * 0.5;
    expect(compositeAt(comps, 0.5, 0.33).se).toBeCloseTo(Math.sqrt((0.09 + 0.16 + 2 * 0.33 ** 2) / d), 12);
  });

  it("a component's SE uses the finite sides of its interval", () => {
    expect(componentSe(at(0.5, 0.4))).toBeCloseTo(0.4, 12);
    expect(componentSe({ z: 0, lo: -Infinity, hi: Z_95 * 0.2, open: null })).toBeCloseTo(0.2, 12);
    expect(componentSe({ z: 0, lo: -Infinity, hi: Infinity, open: null })).toBe(0);
  });
});

describe("compositeOf", () => {
  it("the value is Z at the assumed ρ and the interval the hull over the ρ range", () => {
    const comps = [at(1, 0.3), at(0.5, 0.4), at(1.2, 0.35)];
    const c = compositeOf(comps, MODEL, SCALE);
    const runs = [0.3, 0.4, 0.5].map((rho) => compositeAt(comps, rho, 0.33));
    expect(c.z).toBe(runs[1]?.z);
    expect(c.zLo).toBeCloseTo(Math.min(...runs.map((r) => r.z - Z_95 * r.se)), 12);
    expect(c.zHi).toBeCloseTo(Math.max(...runs.map((r) => r.z + Z_95 * r.se)), 12);
    expect(c.iq.value).toEqual({ value: Math.round(100 + 15 * c.z), bound: null });
    expect(c.deviation.value).toEqual({ value: Math.round(50 + 10 * c.z), bound: null });
  });

  it("is symmetric around 100 for components at their means", () => {
    const c = compositeOf([at(0, 0.3), at(0, 0.3), at(0, 0.3)], MODEL, SCALE);
    expect(c.iq.value.value).toBe(100);
    expect(100 - c.iq.lo.value).toBe(c.iq.hi.value - 100);
  });

  it("an open end of any component opens that end of the composite", () => {
    const c = compositeOf([{ z: -2.5, lo: -Infinity, hi: -1.4, open: "atOrBelow", weight: 1 }, at(-1, 0.3), at(-0.5, 0.3)], MODEL, SCALE);
    expect(c.zLo).toBe(-Infinity);
    expect(c.iq.lo.bound).toBe("atOrBelow");
    expect(c.iq.value.bound).toBe("atOrBelow");
    expect(Number.isFinite(c.zHi)).toBe(true);
  });

  it("open values on both sides leave the value closed", () => {
    const c = compositeOf([{ z: -3, lo: -Infinity, hi: -2, open: "atOrBelow", weight: 1 }, { z: 3, lo: 2, hi: Infinity, open: "atOrAbove", weight: 1 }], MODEL, SCALE);
    expect(c.iq.value.bound).toBeNull();
    expect(c.iq.lo.bound).toBe("atOrBelow");
    expect(c.iq.hi.bound).toBe("atOrAbove");
  });

  it("clamps at the display bounds", () => {
    const c = compositeOf([at(4, 0.1), at(4, 0.1), at(4, 0.1)], MODEL, SCALE);
    expect(c.iq.value).toEqual({ value: 145, bound: "atOrAbove" });
  });

  it("needs two components", () => {
    expect(() => compositeOf([at(0, 0.3)], MODEL, SCALE)).toThrow();
  });
});

describe("components", () => {
  it("a θ-based task carries the normed z and the θ value's bound", () => {
    const corrected = { theta: { value: -4, bound: "atOrBelow" as const }, lo: { value: -4, bound: "atOrBelow" as const }, hi: { value: -1, bound: null } };
    expect(thetaComponent(corrected, { z: -2.2, zLo: -Infinity, zHi: -0.9 })).toEqual({ z: -2.2, lo: -Infinity, hi: -0.9, open: "atOrBelow" });
  });

  it("the symbol coding task's table ends are open", () => {
    expect(scodeComponent({ z: { kind: "low", z: -2.5 }, zLo: { kind: "low", z: -2.5 }, zHi: { kind: "value", z: -1.8 } })).toEqual({ z: -2.5, lo: -Infinity, hi: -1.8, open: "atOrBelow" });
    expect(scodeComponent({ z: { kind: "value", z: 0.2 }, zLo: { kind: "value", z: -0.4 }, zHi: { kind: "high", z: 2.6 } })).toEqual({ z: 0.2, lo: -0.4, hi: Infinity, open: null });
  });
});
