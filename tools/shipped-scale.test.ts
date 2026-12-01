import { readFileSync } from "node:fs";
import * as v from "valibot";
import { describe, expect, it } from "vitest";
import { loadAllData, type FetchLike } from "../src/core/data/load.ts";
import {
  NormsSchema,
  ScaleSchema,
  type AgeGroup,
  type NormGroup,
  type NormReference,
  type Norms,
  type ReferenceId,
  type Scale,
} from "../src/core/data/schemas.ts";
import type { CorrectedEstimate } from "../src/core/irt/correction.ts";
import { Z_95 } from "../src/core/irt/eap.ts";
import {
  estimateNormed,
  referenceById,
  sensitivity,
  withoutAllowance,
  type NormedEstimate,
} from "../src/core/norms/norms.ts";
import { attributionNotice } from "./norms/piaac.ts";

/**
 * Checks the committed `public/data/scale.v1.json` on its own. Its match with
 * the generator's output is checked in `tools/norms/generate.test.ts`, which
 * already runs the (slow) bootstrap once. Every other test takes the scale from
 * fixtures (`src/core/norms/testing.ts`).
 */

const DATA_DIR = new URL("../public/data/", import.meta.url);
const readJson = (name: string): unknown => JSON.parse(readFileSync(new URL(name, DATA_DIR), "utf8"));

/** Float noise across engines, and the 4th-decimal rounding of the committed numbers. */
const NUMBER_TOLERANCE = 1e-3;

const expectNear = (actual: number, expected: number, tolerance: number, label: string) =>
  expect(Math.abs(actual - expected), `${label}: ${actual} vs ${expected}`).toBeLessThanOrEqual(tolerance);

/** The Japanese numbers of the previous data version (2026.11.30-3), before the US reference was added. */
const PREVIOUS_JP_OVERALL: NormGroup = { mean: 0.2527, sd: 0.787, meanSe: 0.3129, sdRelSe: 0.0556, corr: -0.1548 };
const PREVIOUS_JP_BANDS: readonly AgeGroup[] = [
  { id: "16-24", ageMin: 16, ageMax: 24, mean: 0.4034, sd: 0.722, meanSe: 0.3123, sdRelSe: 0.0581, corr: -0.1052 },
  { id: "25-34", ageMin: 25, ageMax: 34, mean: 0.4196, sd: 0.7713, meanSe: 0.31, sdRelSe: 0.0692, corr: -0.1139 },
  { id: "35-44", ageMin: 35, ageMax: 44, mean: 0.3683, sd: 0.7578, meanSe: 0.3081, sdRelSe: 0.0632, corr: -0.0738 },
  { id: "45-54", ageMin: 45, ageMax: 54, mean: 0.2283, sd: 0.7736, meanSe: 0.3149, sdRelSe: 0.062, corr: -0.1117 },
  { id: "55-65", ageMin: 55, ageMax: 65, mean: -0.046, sd: 0.7848, meanSe: 0.3421, sdRelSe: 0.0566, corr: -0.1841 },
];

/**
 * A corrected θ in the middle of the scale with a symmetric interval (θ* = 0,
 * ±1.96·0.3), used only as a numeric example to compare interval widths.
 */
const ESTIMATE: CorrectedEstimate = {
  theta: { value: 0, bound: null },
  lo: { value: -Z_95 * 0.3, bound: null },
  hi: { value: Z_95 * 0.3, bound: null },
};

/** Half-width of the upper side of z's interval. */
const upper = (e: NormedEstimate) => e.zHi - e.z;

const scaleJson = readJson("scale.v1.json");
const manifestJson = readJson("manifest.json") as { schemaVersion: number; dataVersion: string };
const scale: Scale = v.parse(ScaleSchema, scaleJson);

function shippedNorms(): Norms {
  if (scale.norms === null) throw new Error("the shipped scale has no norms");
  return scale.norms;
}

function reference(id: ReferenceId): NormReference {
  const found = referenceById(shippedNorms(), id);
  if (!found) throw new Error(`the shipped scale lacks ${id}`);
  return found;
}

function expectGroupNear(actual: NormGroup, expected: NormGroup, label: string): void {
  for (const key of ["mean", "sd", "meanSe", "sdRelSe", "corr"] as const) {
    expectNear(actual[key], expected[key], NUMBER_TOLERANCE, `${label}.${key}`);
  }
}

describe("shipped scale.v1.json", () => {
  it("passes its schema", () => {
    expect(v.safeParse(ScaleSchema, scaleJson).issues?.map((i) => i.message)).toBeUndefined();
    const { norms } = scaleJson as { norms: unknown };
    expect(norms).not.toBeNull();
    expect(v.safeParse(NormsSchema, norms).issues?.map((i) => i.message)).toBeUndefined();
  });

  it("shares the data version", () => {
    expect(scale.dataVersion).toBe(manifestJson.dataVersion);
    expect(scale.schemaVersion).toBe(manifestJson.schemaVersion);
  });

  it("keeps the documented constants", () => {
    expect(scaleJson).toMatchObject({ type: "theta", normed: false, norms: { status: "estimated" } });
    expect(scaleJson).not.toHaveProperty("bands");
    const norms = shippedNorms();
    expect(norms.scores).toEqual({ iq: { mean: 100, sd: 15 }, deviation: { mean: 50, sd: 10 } });
    expect(reference("jp").population).toEqual({ country: "JP", ageMin: 16, ageMax: 65 });
    expect(reference("us").population).toEqual({ country: "US", ageMin: 18, ageMax: 64 });
  });

  it("the loader accepts the bundled files", async () => {
    const files = ["manifest.json", "items.v1.json", "practice.v1.json", "model.v1.json", "scale.v1.json", "correction.v1.json"];
    const served = Object.fromEntries(files.map((name) => [`/data/${name}`, readFileSync(new URL(name, DATA_DIR), "utf8")]));
    const fetchImpl: FetchLike = async (input) =>
      input in served
        ? new Response(served[input], { status: 200, headers: { "content-type": "application/json; charset=utf-8" } })
        : new Response("<!doctype html>", { status: 200, headers: { "content-type": "text/html" } });
    const data = await loadAllData(fetchImpl);
    expect(data.scale.dataVersion).toBe(manifestJson.dataVersion);
    expect(data.scale.norms?.references.map((r) => r.id)).toEqual(["jp", "us"]);
  });

  it("attribution", () => {
    expect(shippedNorms().attribution).toBe(attributionNotice());
  });

  it("records the chain", () => {
    const { chain } = shippedNorms();
    expect(chain.calibration).toMatchObject({ dataset: "ds-004", recruited: 1584, excluded: 83, n: 1501 });
    expect(chain.us).toMatchObject({ dataset: "ds-005", year: 2022, ageMin: 18, ageMax: 64 });
    expect(chain.bridge.domains.map((d) => d.id)).toEqual(["literacy", "numeracy", "adaptive-problem-solving"]);
    expect(chain.allowances).toEqual({ selection: 0.15, transfer: 0.15 });
    expect(chain).not.toHaveProperty("selectionAllowance");
    expect(reference("jp").ageGroups.map((g) => g.id)).toEqual(["16-24", "25-34", "35-44", "45-54", "55-65"]);
  });

  it("ships both references", () => {
    const norms = shippedNorms();
    expect(norms.references.map((r) => r.id)).toEqual(["jp", "us"]);
    expect(norms.defaultReference).toEqual({ ja: "jp", en: "us" });
    expect(reference("jp").ageGroups).toHaveLength(5);
    expect(reference("us").ageGroups).toEqual([]);
    expect(reference("jp").allowance).toBe(0.3);
    expect(reference("us").allowance).toBe(0.15);
    expect(norms).not.toHaveProperty("population");
    expect(norms).not.toHaveProperty("overall");
    expect(norms).not.toHaveProperty("ageGroups");
  });

  it("shipped US reference includes the allowance", () => {
    const us = reference("us").overall;
    expectNear(us.meanSe, 0.1641, NUMBER_TOLERANCE, "meanSe");
    expectNear(us.sdRelSe, 0.0383, NUMBER_TOLERANCE, "sdRelSe");
    expectNear(us.corr, -0.2345, NUMBER_TOLERANCE, "corr");
    expect(us.mean).toBe(shippedNorms().chain.us.mean);
    expect(us.sd).toBe(shippedNorms().chain.us.sd);
  });

  it("shipped Japanese reference is unchanged", () => {
    const jp = reference("jp");
    expectGroupNear(jp.overall, PREVIOUS_JP_OVERALL, "overall");
    expect(jp.ageGroups).toHaveLength(PREVIOUS_JP_BANDS.length);
    PREVIOUS_JP_BANDS.forEach((expected, i) => {
      const band = jp.ageGroups[i] as AgeGroup;
      expect([band.id, band.ageMin, band.ageMax]).toEqual([expected.id, expected.ageMin, expected.ageMax]);
      expectGroupNear(band, expected, expected.id);
    });
  });

  it("shipped Japanese sensitivity, all adults", () => {
    const jp = reference("jp");
    const norms = shippedNorms();
    const removed = withoutAllowance(jp.overall, jp.allowance);
    expectNear(removed.meanSe, 0.0889, 0.001, "meanSe'");
    expectNear(removed.corr, -0.545, 0.005, "corr'");

    const main = estimateNormed(ESTIMATE, jp.overall, norms);
    const shifted = sensitivity(ESTIMATE, jp.overall, jp.allowance, norms);
    expect(upper(shifted.meanLower)).toBeLessThan(upper(main));
    expect(upper(shifted.meanHigher)).toBeLessThan(upper(main));

    // The allowance comes from the reference (0.30), not from the selection part alone.
    expectNear(withoutAllowance(jp.overall, 0.15).meanSe, 0.2746, 0.001, "meanSe' with 0.15");
  });

  it("shipped Japanese sensitivity, every age band", () => {
    const jp = reference("jp");
    const norms = shippedNorms();
    expect(jp.ageGroups).toHaveLength(5);
    for (const band of jp.ageGroups) {
      const removed = withoutAllowance(band, jp.allowance);
      expect(removed.meanSe, band.id).toBeGreaterThan(0);
      expect(removed.corr, band.id).toBeGreaterThan(-1);
      expect(removed.corr, band.id).toBeLessThan(1);
      const main = estimateNormed(ESTIMATE, band, norms);
      const shifted = sensitivity(ESTIMATE, band, jp.allowance, norms);
      expect(upper(shifted.meanLower), band.id).toBeLessThan(upper(main));
      expect(upper(shifted.meanHigher), band.id).toBeLessThan(upper(main));
    }
    const band35 = jp.ageGroups.find((g) => g.id === "35-44") as AgeGroup;
    const removed = withoutAllowance(band35, jp.allowance);
    expectNear(removed.meanSe, 0.07, 0.002, "35-44 meanSe'");
    expectNear(removed.corr, -0.32, 0.01, "35-44 corr'");
  });
});
