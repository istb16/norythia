import { describe, expect, it } from "vitest";
import { SOURCE_STEPS } from "../core/sources/sources.ts";
import { findCatalogViolations } from "./claims.ts";
import { en } from "./messages/en.ts";
import { ja } from "./messages/ja.ts";

const METHOD_KEYS = [
  "method.items",
  "method.model",
  "method.estimation",
  "method.interval",
  "method.order",
  "method.timing",
  "method.reference",
  "method.notScored",
  "method.status",
  "method.norms",
  "method.normsLimits",
];

/** Every key of the estimated values relative to Japanese adults. */
const NORM_KEYS = [
  ...["heading", "iq", "deviation", "interval", "note", "ageRow", "atOrAbove", "atOrBelow"].map(
    (k) => `norm.result.${k}`,
  ),
  ...["label", "none", "option", "hint"].map((k) => `norm.age.${k}`),
  ...["include", "line", "scope"].map((k) => `norm.share.${k}`),
  ...["what", "chain", "assumptions", "limits", "population", "sensitivity"].flatMap((k) => [
    `norm.details.${k}.heading`,
    `norm.details.${k}.body`,
  ]),
  "norm.top.note",
  "norm.top.link",
];

const REQUIRED_KEYS = [
  "practice.explain.p1",
  "practice.explain.p2",
  "disclaimer.main",
  "disclaimer.estimate",
  "sources.title",
  "sources.note",
  "sources.empty",
  ...SOURCE_STEPS.map((step) => `sources.usage.${step}`),
  ...METHOD_KEYS,
  ...NORM_KEYS,
  "sources.section.order",
  "sources.section.reference",
  "sources.section.norms",
  "sources.section.normsLimits",
  "details.reference.heading",
  "details.reference.body",
  "result.referenceNote",
  "test.timer.warning",
];

/** Keys of the removed band, item-selection, stopping and no-IQ texts. */
const REMOVED_KEYS = [
  "result.band",
  "result.bandSpan",
  "result.bandNote",
  "sources.section.band",
  "sources.section.selection",
  "sources.section.stopping",
  "sources.usage.selection",
  "disclaimer.noIq",
];

const METHOD_PLACEHOLDERS = [
  "itemSeconds",
  "warningSeconds",
  "gridMin",
  "gridMax",
  "gridPoints",
  "bankSize",
  "blockSize",
  "guess",
  "popAgeMin",
  "popAgeMax",
  "iqMean",
  "iqSd",
  "devMean",
  "devSd",
  "calRecruited",
  "calExcluded",
  "calN",
  "calMean",
  "calSd",
  "usYear",
  "usAgeMin",
  "usAgeMax",
  "usMean",
  "usSd",
  "bridgeYear",
  "gap",
  "gapDomainSd",
  "sdRatio",
  "sdRatioDomainSd",
  "allowance",
  "zMin",
  "zMax",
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
    for (const [name, catalog] of Object.entries(catalogs)) {
      for (const key of REMOVED_KEYS) {
        expect(Object.hasOwn(catalog, key), `${name}: ${key}`).toBe(false);
      }
    }
    const methodKeys = Object.keys(ja).filter((k) => k.startsWith("method."));
    expect(methodKeys.sort()).toEqual([...METHOD_KEYS].sort());
  });

  it("has the same estimate keys in both languages, and only the listed ones", () => {
    const estimateKeys = (catalog: object) =>
      Object.keys(catalog)
        .filter((k) => k.startsWith("norm.") || k.startsWith("method.norms"))
        .sort();
    expect(estimateKeys(en)).toEqual(estimateKeys(ja));
    expect(estimateKeys(ja)).toEqual([...NORM_KEYS, "method.norms", "method.normsLimits"].sort());
  });

  it("passes the wording check, with the labelled estimate only under estimate keys", () => {
    expect(findCatalogViolations(Object.entries(ja))).toEqual([]);
    expect(findCatalogViolations(Object.entries(en))).toEqual([]);
    for (const catalog of Object.values(catalogs)) {
      expect(catalog["norm.result.iq"]).toMatch(/参考値|reference/);
      expect(catalog["norm.result.deviation"]).toMatch(/参考値|reference/);
    }
  });

  it("estimate text takes every number from a placeholder", () => {
    for (const [name, catalog] of Object.entries(catalogs)) {
      for (const key of NORM_KEYS) {
        const text = catalog[key as keyof typeof ja].replace(/\{\w+\}/g, "").replace(/\b95(?=%)/g, "");
        expect(text, `${name}: ${key}`).not.toMatch(/[0-9０-９]/);
      }
    }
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
          .replaceAll("3PL", "")
          .replaceAll("N(0,1)", "")
          .replace(/\b95(?=%)/g, "");
        expect(text, `${name}: ${key}`).not.toMatch(/[0-9０-９]/);
      }
    }
  });

  it("uses the fixed source usage sentences", () => {
    expect(ja["sources.usage.construct"]).toBe("測定対象の定義にあたり参考にしました。");
    expect(ja["sources.usage.items"]).toBe("問題の設計にあたり参考にしました。");
    expect(en["sources.usage.items"]).toBe("Referenced when designing the items.");
    expect(ja["sources.usage.norms"]).toBe("日本の成人を基準にした推定値の算出にあたり参考にしました。");
    expect(en["sources.usage.norms"]).toBe(
      "Referenced when deriving the estimated values relative to Japanese adults.",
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
