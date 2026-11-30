import * as v from "valibot";
import { describe, expect, it } from "vitest";
import itemsJson from "../../../public/data/items.v1.json";
import manifestJson from "../../../public/data/manifest.json";
import modelJson from "../../../public/data/model.v1.json";
import practiceJson from "../../../public/data/practice.v1.json";
import resultTextsJson from "../../../public/data/result-texts.v1.json";
import scaleJson from "../../../public/data/scale.v1.json";
import {
  ItemSchema,
  ItemsFileSchema,
  ManifestSchema,
  ModelSchema,
  PracticeFileSchema,
  PracticeItemSchema,
  ResultTextsSchema,
  ScaleSchema,
  type Item,
} from "./schemas.ts";

const clone = <T>(value: T): T => structuredClone(value);
const valid = (schema: v.GenericSchema, value: unknown) => v.safeParse(schema, value).success;

const firstItem = (): Item => clone(itemsJson.items[0]) as Item;

describe("bundled data", () => {
  it.each([
    ["manifest.json", ManifestSchema, manifestJson],
    ["items.v1.json", ItemsFileSchema, itemsJson],
    ["practice.v1.json", PracticeFileSchema, practiceJson],
    ["model.v1.json", ModelSchema, modelJson],
    ["scale.v1.json", ScaleSchema, scaleJson],
    ["result-texts.v1.json", ResultTextsSchema, resultTextsJson],
  ] as const)("%s passes its schema", (_, schema, json) => {
    const result = v.safeParse(schema, json);
    expect(result.issues?.map((i) => i.message)).toBeUndefined();
  });

  it("shares one data version", () => {
    for (const json of [itemsJson, practiceJson, modelJson, scaleJson, resultTextsJson]) {
      expect(json.dataVersion).toBe(manifestJson.dataVersion);
      expect(json.schemaVersion).toBe(manifestJson.schemaVersion);
    }
  });

  it("lists the six files", () => {
    expect(manifestJson.files).toEqual({
      items: "items.v1.json",
      practice: "practice.v1.json",
      model: "model.v1.json",
      scale: "scale.v1.json",
      resultTexts: "result-texts.v1.json",
    });
  });

  it("keeps the documented constants", () => {
    expect(modelJson.quadrature).toEqual({ min: -4, max: 4, points: 81 });
    expect(modelJson.selection).toEqual({ topK: 3, maxSameRule: 2 });
    expect(modelJson.stopping).toEqual({ minItems: 10, maxItems: 16, seTarget: 0.4 });
    expect(modelJson.timing).toEqual({ itemSeconds: 120 });
    expect(scaleJson.bands.slice(1).map((b) => b.min)).toEqual([-1.5, -0.5, 0.5, 1.5]);
  });
});

describe("item schema", () => {
  it("rejects an item whose tone does not follow its fill", () => {
    const item = firstItem();
    const layers = item.cells.flatMap((c) => c.layers);
    const figure = layers.find((l) => "shape" in l);
    if (!figure || !("shape" in figure)) throw new Error("fixture needs a figure");
    figure.tone = figure.tone === "ink" ? "warm" : "ink";
    expect(valid(ItemSchema, item)).toBe(false);
  });

  it("rejects the same colour change in an option", () => {
    const item = firstItem();
    const option = item.options[0]?.layers[0];
    if (!option || !("shape" in option)) throw new Error("fixture needs a figure");
    option.tone = option.tone === "accent" ? "ink" : "accent";
    expect(valid(ItemSchema, item)).toBe(false);
  });

  it("accepts a consistent different mapping", () => {
    const item = firstItem();
    for (const cell of [...item.cells, ...item.options]) {
      for (const layer of cell.layers) {
        if ("shape" in layer) layer.tone = "accent";
      }
    }
    expect(valid(ItemSchema, item)).toBe(true);
  });

  it.each<[string, (item: Item) => void]>([
    ["seven cells", (item) => void item.cells.pop()],
    ["nine options", (item) => void item.options.push(item.options[0] as Item["options"][number])],
    ["answer index 8", (item) => void (item.answerIndex = 8)],
    ["rotation 30", (item) => {
      const layer = item.cells[0]?.layers[0];
      if (layer && "shape" in layer) layer.rotation = 30;
    }],
    ["count 5", (item) => {
      const layer = item.cells[0]?.layers[0];
      if (layer && "shape" in layer) layer.count = 5;
    }],
    ["b above 2", (item) => void (item.b = 2.5)],
    ["non-provisional", (item) => void ((item as { provisional: boolean }).provisional = false)],
    ["unknown rule", (item) => void ((item.rules as string[])[0] = "progression-colour")],
    ["extra field", (item) => void ((item as Record<string, unknown>).secret = 1)],
  ])("rejects %s", (_, mutate) => {
    const item = firstItem();
    mutate(item);
    expect(valid(ItemSchema, item)).toBe(false);
  });

  it("rejects unsorted or empty segments", () => {
    const overlay = itemsJson.items.find((i) => i.rules[0] === "overlay-or");
    if (!overlay) throw new Error("fixture needs an overlay item");
    const unsorted = clone(overlay) as Item;
    const layer = unsorted.cells[0]?.layers.find((l) => "segments" in l);
    if (!layer || !("segments" in layer)) throw new Error("fixture needs segments");
    layer.segments = [...layer.segments].reverse();
    expect(valid(ItemSchema, unsorted)).toBe(false);
    layer.segments = [];
    expect(valid(ItemSchema, unsorted)).toBe(false);
  });

  it("requires a practice explain key", () => {
    const practice = clone(practiceJson.items[0]);
    expect(valid(PracticeItemSchema, practice)).toBe(true);
    expect(valid(PracticeItemSchema, { ...practice, explainKey: "result.title" })).toBe(false);
    const withoutKey: Record<string, unknown> = { ...practice };
    delete withoutKey.explainKey;
    expect(valid(PracticeItemSchema, withoutKey)).toBe(false);
  });

  it("rejects duplicate item ids", () => {
    const items = clone(itemsJson);
    items.items[1] = clone(items.items[0]) as (typeof items.items)[number];
    expect(valid(ItemsFileSchema, items)).toBe(false);
  });
});

describe("other schemas", () => {
  it("rejects unsafe manifest file names", () => {
    for (const name of ["../secret.json", "Items.json", "items.v1.js", "/data/items.json", "a b.json"]) {
      const manifest = clone(manifestJson);
      manifest.files.items = name;
      expect(valid(ManifestSchema, manifest), name).toBe(false);
    }
  });

  it("rejects a normed scale and gaps between bands", () => {
    expect(valid(ScaleSchema, { ...clone(scaleJson), normed: true })).toBe(false);
    const gap = clone(scaleJson);
    const band = gap.bands[2];
    if (band) band.min = -0.4;
    expect(valid(ScaleSchema, gap)).toBe(false);
  });

  it("rejects inconsistent stopping rules", () => {
    const model = clone(modelJson);
    model.stopping.minItems = 20;
    expect(valid(ModelSchema, model)).toBe(false);
  });

  it("requires both languages in result texts", () => {
    const texts = clone(resultTextsJson);
    texts.bands[0]!.body.en = "";
    expect(valid(ResultTextsSchema, texts)).toBe(false);
  });
});
