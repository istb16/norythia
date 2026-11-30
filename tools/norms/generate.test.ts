import { readFileSync } from "node:fs";
import * as v from "valibot";
import { beforeAll, describe, expect, it } from "vitest";
import { NormsSchema, ScaleSchema, type NormGroup, type NormReference, type Norms } from "../../src/core/data/schemas.ts";
import { withoutAllowance } from "../../src/core/norms/norms.ts";
import { toJson } from "../items/generate.ts";
import { japanNorms } from "./bridge.ts";
import { checkScale, computeNorms, domainId, scaleFile, toNorms, type NormsComputation } from "./generate.ts";

/**
 * Numbers differ by float noise across engines (Math.exp/Math.log last digits,
 * ties at the 4th decimal), so they match within a tolerance. Structure and
 * configured values must match exactly.
 */
const NUMBER_TOLERANCE = 1e-3;

/** Numbers within `NUMBER_TOLERANCE`; keys, lengths, strings, integers, booleans and null exactly. */
function expectClose(actual: unknown, expected: unknown, path: string): void {
  if (typeof expected === "number" && typeof actual === "number") {
    if (Number.isInteger(expected) && Number.isInteger(actual)) {
      expect(actual, path).toBe(expected);
    } else {
      expect(Math.abs(actual - expected), path).toBeLessThanOrEqual(NUMBER_TOLERANCE);
    }
  } else if (Array.isArray(expected)) {
    expect(Array.isArray(actual), path).toBe(true);
    const list = actual as unknown[];
    expect(list.length, `${path}.length`).toBe(expected.length);
    expected.forEach((item, i) => expectClose(list[i], item, `${path}[${i}]`));
  } else if (expected !== null && typeof expected === "object") {
    expect(actual !== null && typeof actual === "object", path).toBe(true);
    const got = actual as Record<string, unknown>;
    expect(Object.keys(got).sort(), `${path} keys`).toEqual(Object.keys(expected).sort());
    for (const [key, value] of Object.entries(expected)) expectClose(got[key], value, `${path}.${key}`);
  } else {
    expect(actual, path).toBe(expected);
  }
}
/** Half a unit in the 4th decimal, plus float noise. */
const ROUNDED = 1e-4;

const expectNear = (actual: number, expected: number, tolerance: number, label: string) =>
  expect(Math.abs(actual - expected), `${label}: ${actual} vs ${expected}`).toBeLessThanOrEqual(tolerance);

describe("norms generator", () => {
  let computation: NormsComputation;
  let norms: Norms;
  const reference = (id: NormReference["id"]): NormReference => {
    const found = norms.references.find((r) => r.id === id);
    if (!found) throw new Error(`generated norms lack ${id}`);
    return found;
  };

  beforeAll(() => {
    computation = computeNorms();
    norms = toNorms(computation);
  }, 120_000);

  it("generated scale passes its schema", () => {
    const scale = scaleFile(norms);
    expect(v.safeParse(ScaleSchema, scale).issues?.map((i) => i.message)).toBeUndefined();
    expect(v.safeParse(NormsSchema, norms).success).toBe(true);
    expect(scale.normed).toBe(false);
  });

  // The only place that compares the committed file with the generator, so the
  // bootstrap runs once per test run.
  it("committed scale matches generator output (structure exactly, numbers within rounding)", () => {
    const committed: unknown = JSON.parse(
      readFileSync(new URL("../../public/data/scale.v1.json", import.meta.url), "utf8"),
    );
    // Round trip through JSON so that both sides hold plain data.
    expectClose(committed, JSON.parse(toJson(scaleFile(norms))), "scale");
  });

  it("US overall follows the formula", () => {
    const [[c00, c01], [, c11]] = computation.usCov;
    const delta = 0.15;
    const meanSe = Math.sqrt(c00 + delta * delta);
    const sdRelSe = Math.sqrt(c11);
    const corr = c01 / (meanSe * sdRelSe);
    const us = reference("us").overall;
    expectNear(us.meanSe, meanSe, ROUNDED, "meanSe");
    expectNear(us.sdRelSe, sdRelSe, ROUNDED, "sdRelSe");
    expectNear(us.corr, corr, ROUNDED, "corr");
    expect(us.mean).toBe(norms.chain.us.mean);
    expect(us.sd).toBe(norms.chain.us.sd);
    // chain.us stays the raw step-2 result, without any allowance.
    expectNear(norms.chain.us.meanSe, Math.sqrt(c00), ROUNDED, "chain.us.meanSe");
  });

  it("US overall is near the hand values", () => {
    const us = reference("us").overall;
    expectNear(us.meanSe, 0.1641, NUMBER_TOLERANCE, "meanSe");
    expectNear(us.sdRelSe, 0.0383, NUMBER_TOLERANCE, "sdRelSe");
    expectNear(us.corr, -0.2345, NUMBER_TOLERANCE, "corr");
  });

  it("allowances and structure are exact", () => {
    expect(norms.chain.allowances).toEqual({ selection: 0.15, transfer: 0.15 });
    expect(norms.references.map((r) => r.id)).toEqual(["jp", "us"]);
    expect(reference("jp").allowance).toBe(0.3);
    expect(reference("us").allowance).toBe(0.15);
    expect(norms.defaultReference).toEqual({ ja: "jp", en: "us" });
    expect(reference("jp").population).toEqual({ country: "JP", ageMin: 16, ageMax: 65 });
    expect(reference("us").population).toEqual({ country: "US", ageMin: 18, ageMax: 64 });
    expect(reference("jp").ageGroups.map((g) => g.id)).toEqual(["16-24", "25-34", "35-44", "45-54", "55-65"]);
    expect(reference("us").ageGroups).toEqual([]);
    expect(norms.chain.calibration).toMatchObject({ dataset: "ds-004", recruited: 1584, excluded: 83, n: 1501 });
    expect(norms.chain.us).toMatchObject({ dataset: "ds-005", year: 2022, ageMin: 18, ageMax: 64 });
    expect(norms.chain.bridge.domains.map((d) => d.id)).toEqual(["literacy", "numeracy", "adaptive-problem-solving"]);
    expect(norms.chain).not.toHaveProperty("selectionAllowance");
    expect(norms).not.toHaveProperty("population");
  });

  it("Japanese reference is unchanged", () => {
    const jp = reference("jp").overall;
    const expected: NormGroup = { mean: 0.2527, sd: 0.787, meanSe: 0.3129, sdRelSe: 0.0556, corr: -0.1548 };
    for (const key of Object.keys(expected) as (keyof NormGroup)[]) {
      expectNear(jp[key], expected[key], NUMBER_TOLERANCE, key);
    }
  });

  it("removing the allowance reproduces the groups computed without it", () => {
    const jp = reference("jp");
    const raw = japanNorms(computation.us, computation.usCov, computation.aggregates, 0);
    const pairs: [string, NormGroup, NormGroup][] = [
      ["overall", jp.overall, raw.overall],
      ...jp.ageGroups.map((g, a): [string, NormGroup, NormGroup] => [g.id, g, raw.bands[a] as NormGroup]),
    ];
    expect(pairs).toHaveLength(6);
    for (const [label, group, expected] of pairs) {
      const removed = withoutAllowance(group, jp.allowance);
      // The rounded inputs amplify by about 3.5 in corr'.
      expectNear(removed.meanSe, expected.meanSe, 1e-3, `${label} meanSe'`);
      expectNear(removed.corr, expected.corr, 5e-3, `${label} corr'`);
    }

    const us = reference("us");
    const removed = withoutAllowance(us.overall, us.allowance);
    expectNear(removed.meanSe, norms.chain.us.meanSe, 1e-3, "US meanSe'");
    expectNear(removed.corr, norms.chain.us.corr, 5e-3, "US corr'");
  });

  it("rejects a calibration scale outside the bound", () => {
    expect(() => checkScale({ mean: 0.1, sd: 1.09 })).not.toThrow();
    expect(() => checkScale({ mean: -0.11, sd: 1 })).toThrow(/scale check/);
    expect(() => checkScale({ mean: 0, sd: 0.89 })).toThrow(/scale check/);
  });

  it("turns ds-006 domain ids into kebab case", () => {
    expect(domainId("adaptiveProblemSolving")).toBe("adaptive-problem-solving");
    expect(domainId("literacy")).toBe("literacy");
  });
});
