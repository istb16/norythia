import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { correctionInputsHash } from "../../src/core/irt/correction.ts";
import { readInputs } from "../correction/generate.ts";
import {
  BASELINE_COMMAND,
  BASELINE_URL,
  anchorMisses,
  baselineFilesDiffer,
  fixedFormBaseline,
  fixedFormItems,
  parseBaselineFile,
  toBaselineFile,
  type BaselineRun,
  type PrecisionBaseline,
} from "./baseline.ts";
import { BASELINE } from "./rule.ts";

const inputs = readInputs();
const committed = () => JSON.parse(readFileSync(BASELINE_URL, "utf8")) as unknown;
const manifest = JSON.parse(readFileSync(new URL("../../public/data/manifest.json", import.meta.url), "utf8")) as { dataVersion: string };

describe("the committed fixed-form baseline", () => {
  it("has the expected shape", () => {
    const file = parseBaselineFile(committed());
    expect(file.command).toBe(BASELINE_COMMAND);
    for (const mode of ["standard", "short"] as const) {
      for (const key of ["reliability", "rmse"] as const) {
        const x = file[mode][key];
        expect(x).toBeGreaterThan(0);
        expect(x).toBeLessThan(1);
        expect(Math.round(x * 10 ** BASELINE.DECIMALS) / 10 ** BASELINE.DECIMALS).toBe(x);
      }
    }
    expect(() => parseBaselineFile({ ...file, extra: 1 })).toThrow(/keys/);
    expect(() => parseBaselineFile({ ...file, short: { reliability: 0.5 } })).toThrow(/short/);
  });

  it("is what baseline-cli writes: the command, the seed and the counts", () => {
    const file = parseBaselineFile(committed());
    const run = { values: { standard: file.standard, short: file.short } } as BaselineRun;
    expect(toBaselineFile(run, file.dataVersion, file.inputsHash)).toEqual(file);
    expect(file.command).toBe("npm run sim:baseline");
  });

  it.each<[string, (file: Record<string, unknown>) => Record<string, unknown>, RegExp]>([
    ["keys in another order", ({ command, ...rest }) => ({ ...rest, command }), /keys/],
    ["a non-integer seed", (f) => ({ ...f, seed: 1.5 }), /seed is not an integer/],
    ["a non-integer count", (f) => ({ ...f, tableReplications: "100" }), /tableReplications is not an integer/],
    ["a non-string command", (f) => ({ ...f, command: 1 }), /command is not a string/],
    ["a NaN rmse", (f) => ({ ...f, standard: { reliability: 0.9, rmse: Number.NaN } }), /standard/],
    ["a NaN reliability", (f) => ({ ...f, short: { reliability: Number.NaN, rmse: 0.5 } }), /short/],
    ["a string rmse", (f) => ({ ...f, standard: { reliability: 0.9, rmse: "0.3" } }), /standard/],
    ["an extra key in the values", (f) => ({ ...f, short: { reliability: 0.9, rmse: 0.3, extra: 1 } }), /short/],
    ["a non-object", () => ({}), /keys/],
  ])("rejects %s", (_, change, message) => {
    const file = parseBaselineFile(committed()) as unknown as Record<string, unknown>;
    expect(() => parseBaselineFile(change({ ...file }))).toThrow(message);
  });
  it("rejects an array and null", () => {
    expect(() => parseBaselineFile([])).toThrow(/keys/);
    expect(() => parseBaselineFile(null)).toThrow(/keys/);
  });

  it("belongs to the committed bank and model", () => {
    const file = parseBaselineFile(committed());
    expect(file.dataVersion).toBe(manifest.dataVersion);
    expect(file.inputsHash).toBe(correctionInputsHash(inputs.items.items, inputs.model));
  });

  it("records the seed and counts of rule.ts", () => {
    const file = parseBaselineFile(committed());
    expect({ seed: file.seed, tableReplications: file.tableReplications, marginalReplications: file.marginalReplications }).toEqual({
      seed: BASELINE.SEED,
      tableReplications: BASELINE.TABLE_REPLICATIONS,
      marginalReplications: BASELINE.MARGINAL_REPLICATIONS,
    });
  });
});

describe("fixedFormBaseline", () => {
  it("takes one item per structure, MD at even and PD at odd index", () => {
    const form = fixedFormItems(inputs.items.items);
    expect(form).toHaveLength(64);
    const templates = form.map((i) => i.source.template);
    expect(templates).toEqual([...templates].sort((x, y) => x - y));
    form.forEach((item, s) => expect(item.source.distractor).toBe(s % 2 === 0 ? "md" : "pd"));
  });

  it("is deterministic on a small run and depends on the seed", () => {
    const small = { tableReplications: 400, marginalReplications: 400 };
    const first = fixedFormBaseline(inputs.items.items, inputs.model, small);
    const again = fixedFormBaseline(inputs.items.items, inputs.model, small);
    expect(again).toEqual(first);
    expect(first.forms.standard.items).toBe(64);
    expect(first.forms.short.items).toBe(BASELINE.SHORT_ITEMS);
    expect(first.raw.standard.reliability).toBeGreaterThan(first.raw.short.reliability);
    expect(first.raw.standard.rmse).toBeLessThan(first.raw.short.rmse);
    const other = fixedFormBaseline(inputs.items.items, inputs.model, { ...small, seed: BASELINE.SEED + 1 });
    expect(other.raw).not.toEqual(first.raw);
  }, 60_000);
});

describe("the anchor and the --check comparison", () => {
  const reference: PrecisionBaseline = { standard: { reliability: 0.9, rmse: 0.3 }, short: { reliability: 0.8, rmse: 0.4 } };
  const shifted = (mode: "standard" | "short", key: "reliability" | "rmse", by: number): PrecisionBaseline => ({
    ...reference,
    [mode]: { ...reference[mode], [key]: reference[mode][key] + by },
  });
  const tol = BASELINE.ANCHOR_TOL;

  it("has no miss at the reference and just inside the tolerance, in either direction", () => {
    expect(anchorMisses(reference, reference, tol)).toEqual([]);
    expect(anchorMisses(shifted("standard", "rmse", tol * 0.99), reference, tol)).toEqual([]);
    expect(anchorMisses(shifted("short", "reliability", -tol * 0.99), reference, tol)).toEqual([]);
  });

  it("misses just outside the tolerance, naming the value", () => {
    expect(anchorMisses(shifted("standard", "rmse", tol * 1.01), reference, tol)).toEqual([expect.stringMatching(/^anchor standard rmse:/)]);
    expect(anchorMisses(shifted("short", "reliability", -tol * 1.01), reference, tol)).toEqual([expect.stringMatching(/^anchor short reliability:/)]);
  });

  it("reports every miss, and a NaN is a miss", () => {
    const nan: PrecisionBaseline = { standard: { reliability: Number.NaN, rmse: 0.9 }, short: reference.short };
    expect(anchorMisses(nan, reference, tol)).toHaveLength(2);
  });

  it("compares the committed file with a generated one value by value", () => {
    const file = parseBaselineFile(committed());
    expect(baselineFilesDiffer(file, structuredClone(file))).toBe(false);
    const digit = { ...file, standard: { ...file.standard, rmse: file.standard.rmse + 0.001 } };
    expect(baselineFilesDiffer(file, digit)).toBe(true);
    expect(baselineFilesDiffer(file, { ...file, inputsHash: file.inputsHash.replace(/.$/, (c) => (c === "0" ? "1" : "0")) })).toBe(true);
  });
});
