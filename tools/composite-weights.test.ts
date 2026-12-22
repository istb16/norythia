import { readFileSync } from "node:fs";
import * as v from "valibot";
import { describe, expect, it } from "vitest";
import { CompositeModelSchema } from "../src/core/composite/schemas.ts";

const json = (name: string): unknown => JSON.parse(readFileSync(new URL(`../${name}`, import.meta.url), "utf8"));

const model = v.parse(CompositeModelSchema, json("public/data/composite/model.v1.json"));
const matrix = json("tools/correction/precision-record.json") as { marginal: Record<"standard" | "short", { reliability: number }> };
type WithShort = { short: { reliability: number } };
const sspan = json("tools/symmetry-span/generation-record.json") as WithShort & { a3: { reliability: number } };
const mrot = json("tools/mental-rotation/generation-record.json") as WithShort & { a3: { reliability: number } };
const scode = json("tools/symbol-coding/generation-record.json") as { bands: { reliability: { value: number } }[] };
const vocab = json("tools/vocabulary/generation-record.json") as WithShort & { reliability: number };

describe("the composite's weights (#18, owner's decision 2026-12-22)", () => {
  it("are 1 / (1 − ρ + error variance + τ²) from the recorded reliabilities, relative to the matrix test's short form, to one decimal", () => {
    const raw = (reliability: number) => 1 / (1 - model.rho + (1 - reliability) + model.tau ** 2);
    const base = raw(matrix.marginal.short.reliability);
    const weight = (reliability: number) => Math.round((raw(reliability) / base) * 10) / 10;
    expect(model.weights).toEqual({
      matrix: { standard: weight(matrix.marginal.standard.reliability), short: weight(matrix.marginal.short.reliability) },
      "symmetry-span": { standard: weight(sspan.a3.reliability), short: weight(sspan.short.reliability) },
      "mental-rotation": { standard: weight(mrot.a3.reliability), short: weight(mrot.short.reliability) },
      // The lowest age band's, not the overall one: the overall error is carried over from another version, not checked here.
      "symbol-coding": { standard: weight(Math.min(...scode.bands.map((b) => b.reliability.value))) },
      vocabulary: { standard: weight(vocab.reliability), short: weight(vocab.short.reliability) },
    });
  });
});
