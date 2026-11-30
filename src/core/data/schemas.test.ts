import * as v from "valibot";
import { describe, expect, it } from "vitest";
import itemsJson from "../../../public/data/items.v1.json";
import manifestJson from "../../../public/data/manifest.json";
import modelJson from "../../../public/data/model.v1.json";
import practiceJson from "../../../public/data/practice.v1.json";
import scaleJson from "../../../public/data/scale.v1.json";
import {
  ItemSchema,
  ItemsFileSchema,
  ManifestSchema,
  ModelSchema,
  NormsSchema,
  PracticeFileSchema,
  PracticeItemSchema,
  ScaleSchema,
  type Item,
  type ItemsFile,
  type Norms,
} from "./schemas.ts";
import { normsFixture } from "../norms/testing.ts";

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
  ] as const)("%s passes its schema", (_, schema, json) => {
    const result = v.safeParse(schema, json);
    expect(result.issues?.map((i) => i.message)).toBeUndefined();
  });

  it("shares one data version", () => {
    for (const json of [itemsJson, practiceJson, modelJson, scaleJson]) {
      expect(json.dataVersion).toBe(manifestJson.dataVersion);
      expect(json.schemaVersion).toBe(manifestJson.schemaVersion);
    }
  });

  it("lists the four files", () => {
    expect(manifestJson.files).toEqual({
      items: "items.v1.json",
      practice: "practice.v1.json",
      model: "model.v1.json",
      scale: "scale.v1.json",
    });
  });

  it("keeps the documented constants", () => {
    expect(modelJson.quadrature).toEqual({ min: -4, max: 4, points: 81 });
    expect(modelJson.form).toEqual({ blockSize: 8 });
    expect(modelJson.timing).toEqual({ itemSeconds: 30, warningSeconds: 25 });
    expect(scaleJson).toMatchObject({ type: "theta", normed: false, norms: { status: "estimated" } });
    expect(scaleJson.norms?.population).toEqual({ country: "JP", ageMin: 16, ageMax: 65 });
    expect(scaleJson.norms?.scores).toEqual({ iq: { mean: 100, sd: 15 }, deviation: { mean: 50, sd: 10 } });
    expect(scaleJson).not.toHaveProperty("bands");
  });
});

describe("item schema", () => {
  it("rejects an item whose tone does not follow its fill", () => {
    const item = firstItem();
    const figure = item.cells[0]?.layers[0];
    if (!figure) throw new Error("fixture needs a figure");
    figure.tone = figure.tone === "ink" ? "warm" : "ink";
    expect(valid(ItemSchema, item)).toBe(false);
  });

  it("rejects the same colour change in an option", () => {
    const item = firstItem();
    const option = item.options[0]?.layers[0];
    if (!option) throw new Error("fixture needs a figure");
    option.tone = option.tone === "accent" ? "ink" : "accent";
    expect(valid(ItemSchema, item)).toBe(false);
  });

  it("accepts a consistent different mapping", () => {
    const item = firstItem();
    for (const cell of [...item.cells, ...item.options]) {
      for (const layer of cell.layers) layer.tone = "accent";
    }
    expect(valid(ItemSchema, item)).toBe(true);
  });

  const layer = (item: Item) => {
    const first = item.cells[0]?.layers[0];
    if (!first) throw new Error("fixture needs a figure");
    return first;
  };
  const element = (item: Item) => {
    const first = item.structure.elements[0];
    if (!first) throw new Error("fixture needs an element");
    return first;
  };

  it.each<[string, (item: Item) => void]>([
    ["seven cells", (item) => void item.cells.pop()],
    ["eight options", (item) => void item.options.push(...clone(item.options))],
    ["five options", (item) => void item.options.push(clone(item.options[0] as Item["options"][number]))],
    ["answer index 4", (item) => void (item.answerIndex = 4)],
    ["missing c", (item) => void delete (item as Partial<Item>).c],
    ["c below 0", (item) => void (item.c = -0.01)],
    ["c of 1", (item) => void (item.c = 1)],
    ["a of 0", (item) => void (item.a = 0)],
    ["negative a", (item) => void (item.a = -1)],
    ["b above 4", (item) => void (item.b = 4.01)],
    ["b below -4", (item) => void (item.b = -4.01)],
    ["code 3", (item) => void (element(item).shape = 3 as 2)],
    ["code -1", (item) => void (element(item).color = -1 as 0)],
    ["no elements", (item) => void (item.structure.elements = [])],
    ["five elements", (item) => void (item.structure.elements = Array.from({ length: 5 }, () => element(item)))],
    ["x of 7", (item) => void (layer(item).x = 7)],
    ["y of -1", (item) => void (layer(item).y = -1)],
    ["half-step x", (item) => void (layer(item).x = 2.5)],
    ["unknown size", (item) => void ((layer(item) as { size: string }).size = "xl")],
    ["old count field", (item) => void ((layer(item) as Record<string, unknown>).count = 1)],
    ["old rules field", (item) => void ((item as Record<string, unknown>).rules = ["distribution-shape"])],
    ["unknown distractor", (item) => void ((item.source as { distractor: string }).distractor = "xd")],
    ["no clone ids", (item) => void (item.source.cloneIds = [])],
    ["template 0", (item) => void (item.source.template = 0)],
    ["template 1001", (item) => void (item.source.template = 1001)],
    ["fractional template", (item) => void (item.source.template = 1.5)],
    ["non-provisional", (item) => void ((item as { provisional: boolean }).provisional = false)],
    ["extra field", (item) => void ((item as Record<string, unknown>).secret = 1)],
  ])("rejects %s", (_, mutate) => {
    const item = firstItem();
    expect(valid(ItemSchema, item)).toBe(true);
    mutate(item);
    expect(valid(ItemSchema, item)).toBe(false);
  });

  /** An item with two elements, so a cell can have one layer more or one fewer within the schema's bounds. */
  const twoElementItem = (): Item => {
    const found = itemsJson.items.find((item) => item.structure.elements.length === 2);
    if (!found) throw new Error("fixture needs a two-element item");
    return clone(found) as Item;
  };

  it.each<[string, (item: Item) => void]>([
    ["a cell with one layer too many", (item) => void item.cells[3]?.layers.push(clone(layer(item)))],
    ["a cell with one layer too few", (item) => void item.cells[3]?.layers.pop()],
    ["an option with one layer too many", (item) => void item.options[2]?.layers.push(clone(layer(item)))],
    ["an option with one layer too few", (item) => void item.options[2]?.layers.pop()],
  ])("rejects %s for its structure", (_, mutate) => {
    const item = twoElementItem();
    expect(valid(ItemSchema, item)).toBe(true);
    mutate(item);
    expect(valid(ItemSchema, item)).toBe(false);
  });

  it("rejects a practice cell whose layer count differs from its structure", () => {
    const practice = clone(practiceJson.items[0]);
    if (!practice) throw new Error("fixture needs a practice item");
    expect(valid(PracticeItemSchema, practice)).toBe(true);
    const extra = practice.cells[0]?.layers[0];
    if (!extra) throw new Error("fixture needs a figure");
    practice.cells[0]?.layers.push(clone(extra));
    expect(valid(PracticeItemSchema, practice)).toBe(false);
  });

  it("requires a practice explain key and no parameters", () => {
    const practice = clone(practiceJson.items[0]);
    expect(valid(PracticeItemSchema, practice)).toBe(true);
    expect(valid(PracticeItemSchema, { ...practice, explainKey: "result.title" })).toBe(false);
    expect(valid(PracticeItemSchema, { ...practice, a: 1, b: 0, c: 0.25 })).toBe(false);
    const withoutKey: Record<string, unknown> = { ...practice };
    delete withoutKey.explainKey;
    expect(valid(PracticeItemSchema, withoutKey)).toBe(false);
  });

  it("rejects duplicate item ids", () => {
    const items = clone(itemsJson);
    items.items[1] = clone(items.items[0]) as (typeof items.items)[number];
    expect(valid(ItemsFileSchema, items)).toBe(false);
  });

  it("requires the parameter source with its licence", () => {
    const file = (): ItemsFile => clone(itemsJson) as ItemsFile;
    expect(valid(ItemsFileSchema, file())).toBe(true);
    const empty = file();
    empty.parameterSource.license = "";
    expect(valid(ItemsFileSchema, empty)).toBe(false);
    const missing: Record<string, unknown> = file();
    delete missing.parameterSource;
    expect(valid(ItemsFileSchema, missing)).toBe(false);
    const model = file();
    (model.parameterSource as { model: string }).model = "2PL";
    expect(valid(ItemsFileSchema, model)).toBe(false);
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

  it("rejects the removed result texts in the manifest", () => {
    const manifest = clone(manifestJson);
    expect(valid(ManifestSchema, { ...manifest, files: { ...manifest.files, resultTexts: "result-texts.v1.json" } })).toBe(
      false,
    );
  });

  it("rejects a normed scale and bands", () => {
    expect(valid(ScaleSchema, { ...clone(scaleJson), normed: true })).toBe(false);
    expect(valid(ScaleSchema, { ...clone(scaleJson), bands: [] })).toBe(false);
  });

  it("rejects normed: true together with norms", () => {
    expect(valid(ScaleSchema, { ...clone(scaleJson), norms: normsFixture() })).toBe(true);
    expect(valid(ScaleSchema, { ...clone(scaleJson), normed: true, norms: normsFixture() })).toBe(false);
  });

  it("rejects a warning at or after the time limit", () => {
    for (const warningSeconds of [30, 31]) {
      const model = clone(modelJson);
      model.timing.warningSeconds = warningSeconds;
      expect(valid(ModelSchema, model), String(warningSeconds)).toBe(false);
    }
  });

  it("rejects a missing block size and the removed CAT settings", () => {
    const model: Record<string, unknown> = clone(modelJson);
    delete model.form;
    expect(valid(ModelSchema, model)).toBe(false);
    expect(valid(ModelSchema, { ...clone(modelJson), form: { blockSize: 0 } })).toBe(false);
    expect(valid(ModelSchema, { ...clone(modelJson), stopping: { minItems: 1, maxItems: 2, seTarget: 0.3 } })).toBe(
      false,
    );
  });
});

describe("norms shape", () => {
  const scaleWith = (norms: unknown) => ({ ...clone(scaleJson), norms });

  it("accepts the shipped file, a complete norms object and null", () => {
    expect(valid(ScaleSchema, scaleJson)).toBe(true);
    expect(scaleJson.norms).not.toBeNull();
    expect(valid(NormsSchema, scaleJson.norms)).toBe(true);
    expect(valid(ScaleSchema, scaleWith(null))).toBe(true);
    expect(valid(NormsSchema, normsFixture())).toBe(true);
    expect(valid(ScaleSchema, scaleWith(normsFixture()))).toBe(true);
  });

  it("accepts corr at −1 and 1 and zero standard errors", () => {
    const norms = normsFixture();
    norms.overall.corr = -1;
    norms.overall.meanSe = 0;
    norms.overall.sdRelSe = 0;
    norms.chain.us.corr = 1;
    expect(valid(NormsSchema, norms)).toBe(true);
  });

  const band = (norms: Norms, index: number) => {
    const found = norms.ageGroups[index];
    if (!found) throw new Error("fixture needs the band");
    return found;
  };

  it.each<[string, (norms: Norms) => void]>([
    ["a missing overall group", (n) => void delete (n as Partial<Norms>).overall],
    ["no age groups", (n) => void (n.ageGroups = [])],
    ["a missing corr", (n) => void delete (n.overall as Partial<Norms["overall"]>).corr],
    ["an overall SD of 0", (n) => void (n.overall.sd = 0)],
    ["a negative band SD", (n) => void (band(n, 2).sd = -0.5)],
    ["a US SD of 0", (n) => void (n.chain.us.sd = 0)],
    ["a score SD of 0", (n) => void (n.scores.iq.sd = 0)],
    ["a negative meanSe", (n) => void (n.overall.meanSe = -0.01)],
    ["a negative sdRelSe", (n) => void (band(n, 0).sdRelSe = -0.01)],
    ["corr above 1", (n) => void (n.overall.corr = 1.01)],
    ["corr below −1", (n) => void (band(n, 1).corr = -1.01)],
    ["a non-finite mean", (n) => void (n.overall.mean = Number.NaN)],
    ["unordered age bands", (n) => void n.ageGroups.reverse()],
    ["a gap between bands", (n) => void (band(n, 1).ageMin = 26)],
    ["overlapping bands", (n) => void (band(n, 1).ageMin = 24)],
    ["bands short of the population", (n) => void (band(n, 4).ageMax = 64)],
    ["bands starting after the population", (n) => void (band(n, 0).ageMin = 18)],
    ["a band with ageMin above ageMax", (n) => void (band(n, 0).ageMax = 15)],
    ["duplicate band ids", (n) => void (band(n, 1).id = band(n, 0).id)],
    ["zMin equal to zMax", (n) => void (n.display.zMin = n.display.zMax)],
    ["zMin above zMax", (n) => void (n.display = { zMin: 3, zMax: -3 })],
    ["another country", (n) => void ((n.population as { country: string }).country = "US")],
    ["a non-estimated status", (n) => void ((n as { status: string }).status = "standardised")],
    ["an inconsistent calibration count", (n) => void (n.chain.calibration.n = 1500)],
    ["a zero SD ratio", (n) => void ((n.chain.bridge.domains[0] as { sdRatio: number }).sdRatio = 0)],
    ["no bridge domains", (n) => void (n.chain.bridge.domains = [])],
    ["a negative selection allowance", (n) => void (n.chain.selectionAllowance = -0.1)],
    ["an empty attribution", (n) => void (n.attribution = "")],
    ["an extra field", (n) => void ((n as Record<string, unknown>).percentile = 50)],
  ])("rejects %s", (_, mutate) => {
    const norms = normsFixture();
    expect(valid(NormsSchema, norms)).toBe(true);
    mutate(norms);
    expect(valid(NormsSchema, norms)).toBe(false);
    expect(valid(ScaleSchema, scaleWith(norms))).toBe(false);
  });
});
