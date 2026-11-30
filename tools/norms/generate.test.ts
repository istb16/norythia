import { readFileSync } from "node:fs";
import * as v from "valibot";
import { describe, expect, it } from "vitest";
import { ScaleSchema } from "../../src/core/data/schemas.ts";
import { toJson } from "../items/generate.ts";
import { attributionNotice } from "./piaac.ts";
import { checkScale, domainId, generateScale } from "./generate.ts";

const SCALE_FILE = new URL("../../public/data/scale.v1.json", import.meta.url);

/**
 * Numbers differ by float noise across engines (Math.exp/Math.log last digits,
 * ties at the 4th decimal), so they match within a tolerance. Everything else
 * (keys, array lengths, strings, integers, booleans, null) must match exactly.
 */
const NUMBER_TOLERANCE = 1e-3;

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

describe("norms generator", () => {
  it("committed scale matches generator output (structure exactly, numbers within rounding)", { timeout: 120_000 }, () => {
    const scale = generateScale();
    const committed: unknown = JSON.parse(readFileSync(SCALE_FILE, "utf8"));
    // Round trip through JSON so that both sides hold plain data.
    expectClose(committed, JSON.parse(toJson(scale)), "scale");
    expect(v.safeParse(ScaleSchema, scale).success).toBe(true);
    expect(scale.normed).toBe(false);
    expect(scale.norms).not.toBeNull();
  });

  it("attribution", () => {
    const scale = JSON.parse(readFileSync(SCALE_FILE, "utf8")) as { norms: { attribution: string } };
    expect(scale.norms.attribution).toBe(attributionNotice());
  });

  it("records the chain", () => {
    const { norms } = JSON.parse(readFileSync(SCALE_FILE, "utf8")) as v.InferOutput<typeof ScaleSchema>;
    expect(norms?.chain.calibration).toMatchObject({ dataset: "ds-004", recruited: 1584, excluded: 83, n: 1501 });
    expect(norms?.chain.us).toMatchObject({ dataset: "ds-005", year: 2022, ageMin: 18, ageMax: 64 });
    expect(norms?.chain.bridge.domains.map((d) => d.id)).toEqual(["literacy", "numeracy", "adaptive-problem-solving"]);
    expect(norms?.chain.selectionAllowance).toBe(0.3);
    expect(norms?.ageGroups.map((g) => g.id)).toEqual(["16-24", "25-34", "35-44", "45-54", "55-65"]);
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
