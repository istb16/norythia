import { describe, expect, it } from "vitest";
import { SOURCE_STEPS } from "../core/sources/sources.ts";
import { en } from "./messages/en.ts";
import { ja } from "./messages/ja.ts";

const METHOD_KEYS = [
  "method.items",
  "method.model",
  "method.estimation",
  "method.interval",
  "method.selection",
  "method.stopping",
  "method.timing",
  "method.band",
  "method.notScored",
  "method.status",
];

const REQUIRED_KEYS = [
  "practice.explain.p1",
  "practice.explain.p2",
  "disclaimer.noIq",
  "sources.title",
  "sources.note",
  "sources.empty",
  ...SOURCE_STEPS.map((step) => `sources.usage.${step}`),
  ...METHOD_KEYS,
];

const METHOD_PLACEHOLDERS = [
  "minItems",
  "maxItems",
  "seTarget",
  "itemSeconds",
  "gridMin",
  "gridMax",
  "gridPoints",
  "topK",
  "maxSameRule",
  "bankSize",
  "c1",
  "c2",
  "c3",
  "c4",
];

const catalogs = { ja, en } as const;

function placeholders(text: string): string[] {
  return [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1] ?? "").sort();
}

describe("catalogs", () => {
  it("key parity", () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(ja).sort());
    for (const key of Object.keys(ja) as (keyof typeof ja)[]) {
      expect(new Set(placeholders(en[key])), key).toEqual(new Set(placeholders(ja[key])));
    }
    for (const [name, catalog] of Object.entries(catalogs)) {
      for (const key of REQUIRED_KEYS) {
        expect(Object.hasOwn(catalog, key), `${name}: ${key}`).toBe(true);
      }
    }
    const methodKeys = Object.keys(ja).filter((k) => k.startsWith("method."));
    expect(methodKeys.sort()).toEqual([...METHOD_KEYS].sort());
  });

  it("method text uses every listed placeholder and no others", () => {
    for (const [name, catalog] of Object.entries(catalogs)) {
      const used = new Set(
        METHOD_KEYS.flatMap((key) => placeholders(catalog[key as keyof typeof ja])),
      );
      expect([...used].sort(), name).toEqual([...METHOD_PLACEHOLDERS].sort());
    }
  });

  it("method text has no literal numbers", () => {
    for (const [name, catalog] of Object.entries(catalogs)) {
      for (const key of METHOD_KEYS) {
        const text = catalog[key as keyof typeof ja]
          .replace(/\{\w+\}/g, "")
          .replaceAll("2PL", "")
          .replaceAll("N(0,1)", "")
          .replace(/\b95(?=%)/g, "");
        expect(text, `${name}: ${key}`).not.toMatch(/[0-9０-９]/);
      }
    }
  });

  it("uses the fixed source usage sentences", () => {
    expect(ja["sources.usage.construct"]).toBe("測定対象の定義にあたり参考にしました。");
    expect(en["sources.usage.selection"]).toBe(
      "Referenced when designing the item-selection procedure.",
    );
    expect(en["sources.empty"]).toBe("No materials are listed yet.");
  });

  it("has no exclamation marks", () => {
    for (const catalog of Object.values(catalogs)) {
      for (const text of Object.values(catalog)) {
        expect(text).not.toMatch(/[!！]/);
      }
    }
  });
});
