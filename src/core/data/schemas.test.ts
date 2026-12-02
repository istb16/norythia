import * as v from "valibot";
import { describe, expect, it } from "vitest";
import correctionJson from "../../../public/data/correction.v1.json";
import itemsJson from "../../../public/data/items.v1.json";
import manifestJson from "../../../public/data/manifest.json";
import modelJson from "../../../public/data/model.v1.json";
import practiceJson from "../../../public/data/practice.v1.json";
import {
  CorrectionFileSchema,
  ItemSchema,
  ItemsFileSchema,
  ManifestSchema,
  ModelSchema,
  NormsSchema,
  PracticeFileSchema,
  PracticeItemSchema,
  ScaleSchema,
  type CorrectionFile,
  type Item,
  type ItemsFile,
  type NormReference,
  type Norms,
  type ReferenceId,
} from "./schemas.ts";
import { normsFixture, normsFixtureWith, scaleFileFixture } from "../norms/testing.ts";

const clone = <T>(value: T): T => structuredClone(value);
const valid = (schema: v.GenericSchema, value: unknown) => v.safeParse(schema, value).success;

const firstItem = (): Item => clone(itemsJson.items[0]) as Item;

describe("bundled data", () => {
  it.each([
    ["manifest.json", ManifestSchema, manifestJson],
    ["items.v1.json", ItemsFileSchema, itemsJson],
    ["practice.v1.json", PracticeFileSchema, practiceJson],
    ["model.v1.json", ModelSchema, modelJson],
    ["correction.v1.json", CorrectionFileSchema, correctionJson],
  ] as const)("%s passes its schema", (_, schema, json) => {
    const result = v.safeParse(schema, json);
    expect(result.issues?.map((i) => i.message)).toBeUndefined();
  });

  it("shares one data version", () => {
    for (const json of [itemsJson, practiceJson, modelJson, correctionJson]) {
      expect(json.dataVersion).toBe(manifestJson.dataVersion);
      expect(json.schemaVersion).toBe(manifestJson.schemaVersion);
    }
  });

  it("lists the five files", () => {
    expect(manifestJson.files).toEqual({
      items: "items.v1.json",
      practice: "practice.v1.json",
      model: "model.v1.json",
      scale: "scale.v1.json",
      correction: "correction.v1.json",
    });
  });

  it("keeps the documented constants", () => {
    expect(modelJson.quadrature).toEqual({ min: -4, max: 4, points: 81 });
    expect(modelJson.cat).toEqual({ shortItems: 24, topK: 5 });
    expect(modelJson.timing).toEqual({ itemSeconds: 30, warningSeconds: 25 });
    // Fixed in writing before any count (docs/design/administration-conditions.md).
    expect(modelJson.conditions).toEqual({
      rapid: { seconds: 3, count: 4, of: 16 },
      unanswered: { count: 4, of: 16 },
      samePosition: { maxFalseFlag: 1e-6 },
    });
  });
});

describe("model conditions", () => {
  type Conditions = (typeof modelJson)["conditions"];
  const withConditions = (edit: (c: Conditions) => unknown) => {
    const model = clone(modelJson);
    return { ...model, conditions: edit(model.conditions) };
  };

  it.each([
    ["fractional seconds", (c: Conditions) => ({ ...c, rapid: { ...c.rapid, seconds: 2.5 } })],
    ["zero seconds", (c: Conditions) => ({ ...c, rapid: { ...c.rapid, seconds: 0 } })],
    ["seconds at the time limit", (c: Conditions) => ({ ...c, rapid: { ...c.rapid, seconds: 30 } })],
    ["seconds above the time limit", (c: Conditions) => ({ ...c, rapid: { ...c.rapid, seconds: 31 } })],
    ["fractional rapid count", (c: Conditions) => ({ ...c, rapid: { ...c.rapid, count: 4.5 } })],
    ["zero rapid count", (c: Conditions) => ({ ...c, rapid: { ...c.rapid, count: 0 } })],
    ["rapid count above of", (c: Conditions) => ({ ...c, rapid: { ...c.rapid, count: 17 } })],
    ["fractional rapid of", (c: Conditions) => ({ ...c, rapid: { ...c.rapid, of: 16.5 } })],
    ["extra rapid field", (c: Conditions) => ({ ...c, rapid: { ...c.rapid, share: 0.25 } })],
    ["missing rapid seconds", (c: Conditions) => ({ ...c, rapid: { count: 4, of: 16 } })],
    ["fractional unanswered count", (c: Conditions) => ({ ...c, unanswered: { ...c.unanswered, count: 1.5 } })],
    ["zero unanswered of", (c: Conditions) => ({ ...c, unanswered: { ...c.unanswered, of: 0 } })],
    ["unanswered count above of", (c: Conditions) => ({ ...c, unanswered: { count: 5, of: 4 } })],
    ["seconds on unanswered", (c: Conditions) => ({ ...c, unanswered: { ...c.unanswered, seconds: 3 } })],
    ["zero maxFalseFlag", (c: Conditions) => ({ ...c, samePosition: { maxFalseFlag: 0 } })],
    ["negative maxFalseFlag", (c: Conditions) => ({ ...c, samePosition: { maxFalseFlag: -1e-6 } })],
    ["maxFalseFlag of one", (c: Conditions) => ({ ...c, samePosition: { maxFalseFlag: 1 } })],
    ["string maxFalseFlag", (c: Conditions) => ({ ...c, samePosition: { maxFalseFlag: "1e-6" } })],
    ["missing samePosition", (c: Conditions) => ({ rapid: c.rapid, unanswered: c.unanswered })],
    ["extra rule", (c: Conditions) => ({ ...c, retake: { days: 90 } })],
    ["missing block", () => undefined],
  ])("rejects conditions with %s", (_, edit) => {
    expect(valid(ModelSchema, withConditions(edit))).toBe(false);
  });

  it("accepts count equal to of and seconds one below the time limit", () => {
    expect(
      valid(
        ModelSchema,
        withConditions((c) => ({ ...c, rapid: { seconds: 29, count: 16, of: 16 }, unanswered: { count: 1, of: 1 } })),
      ),
    ).toBe(true);
  });

  it("checks rapid seconds against the model's own time limit", () => {
    const model = clone(modelJson);
    model.timing = { itemSeconds: 3, warningSeconds: 2 };
    expect(valid(ModelSchema, model)).toBe(false);
    model.timing = { itemSeconds: 4, warningSeconds: 2 };
    expect(valid(ModelSchema, model)).toBe(true);
  });
});

describe("correction schema", () => {
  const base = (): CorrectionFile => ({
    schemaVersion: 1,
    dataVersion: "x",
    method: { seed: 1, replications: 10, tail: 0.025, inputsHash: "0123456789abcdef", tablesHash: "fedcba9876543210" },
    theta: [-1, 0, 1],
    forms: {
      standard: { items: 4, mean: [-0.5, 0, 0.5], lower: [-1, -0.5, 0], upper: [0, 0.5, 1] },
      short: { items: 2, mean: [-0.3, 0, 0.3], lower: [-1, -0.5, -0.5], upper: [0.5, 0.5, 1] },
    },
  });

  it("accepts a valid file, including flat stretches", () => {
    expect(v.safeParse(CorrectionFileSchema, base()).issues).toBeUndefined();
  });

  it.each<[string, (c: CorrectionFile) => void]>([
    ["a non-finite curve value", (c) => (c.forms.standard.mean[1] = NaN)],
    ["an infinite node", (c) => (c.theta[2] = Infinity)],
    ["an infinite tail", (c) => (c.method.tail = Infinity)],
    ["a single node", (c) => {
      c.theta = [0];
      for (const f of Object.values(c.forms)) {
        f.mean = [0];
        f.lower = [0];
        f.upper = [0];
      }
    }],
    ["a non-increasing theta", (c) => (c.theta = [-1, 0, 0])],
    ["a decreasing theta", (c) => (c.theta = [1, 0, -1])],
    ["a non-monotone mean", (c) => (c.forms.standard.mean = [-0.5, 0.6, 0.5])],
    ["a non-monotone lower curve", (c) => (c.forms.short.lower = [-1, -0.4, -0.5])],
    ["a non-monotone upper curve", (c) => (c.forms.short.upper = [0.5, 0.6, 0.55])],
    ["a curve whose first value equals its last", (c) => (c.forms.short.mean = [0, 0, 0])],
    ["lower above mean", (c) => (c.forms.standard.lower = [-1, 0.1, 0.1])],
    ["mean above upper", (c) => (c.forms.standard.upper = [-0.6, 0.5, 1])],
    ["a curve of the wrong length", (c) => (c.forms.standard.upper = [0, 0.5, 1, 2])],
    ["curves of a different length than theta", (c) => (c.theta = [-1, 0, 1, 2])],
    ["zero items", (c) => (c.forms.short.items = 0)],
    ["fractional items", (c) => (c.forms.short.items = 2.5)],
    ["zero replications", (c) => (c.method.replications = 0)],
    ["a fractional seed", (c) => (c.method.seed = 1.5)],
    ["a tail of 0", (c) => (c.method.tail = 0)],
    ["a tail of 0.5", (c) => (c.method.tail = 0.5)],
    ["an upper-case hash", (c) => (c.method.inputsHash = "0123456789ABCDEF")],
    ["a short hash", (c) => (c.method.tablesHash = "0123")],
    ["a missing form", (c) => delete (c.forms as Partial<CorrectionFile["forms"]>).short],
  ])("rejects %s", (_, mutate) => {
    const file = base();
    mutate(file);
    expect(valid(CorrectionFileSchema, file)).toBe(false);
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
    expect(valid(ScaleSchema, scaleFileFixture())).toBe(true);
    expect(valid(ScaleSchema, { ...scaleFileFixture(), normed: true })).toBe(false);
    expect(valid(ScaleSchema, { ...scaleFileFixture(), bands: [] })).toBe(false);
  });

  it("rejects normed: true together with norms", () => {
    expect(valid(ScaleSchema, { ...scaleFileFixture(), norms: normsFixture() })).toBe(true);
    expect(valid(ScaleSchema, { ...scaleFileFixture(), normed: true, norms: normsFixture() })).toBe(false);
  });

  it("rejects a warning at or after the time limit", () => {
    for (const warningSeconds of [30, 31]) {
      const model = clone(modelJson);
      model.timing.warningSeconds = warningSeconds;
      expect(valid(ModelSchema, model), String(warningSeconds)).toBe(false);
    }
  });

  it("rejects missing selection settings, the removed fixed form and the removed stopping rule", () => {
    const model: Record<string, unknown> = clone(modelJson);
    delete model.cat;
    expect(valid(ModelSchema, model)).toBe(false);
    expect(valid(ModelSchema, { ...model, form: { blockSize: 8, shortBlocks: 3 } })).toBe(false);
    expect(valid(ModelSchema, { ...clone(modelJson), form: { blockSize: 8, shortBlocks: 3 } })).toBe(false);
    expect(valid(ModelSchema, { ...clone(modelJson), stopping: { minItems: 1, maxItems: 2, seTarget: 0.3 } })).toBe(
      false,
    );
  });

  it.each([
    ["missing short length", { topK: 5 }],
    ["missing topK", { shortItems: 24 }],
    ["zero short length", { shortItems: 0, topK: 5 }],
    ["zero topK", { shortItems: 24, topK: 0 }],
    ["fractional short length", { shortItems: 2.5, topK: 5 }],
    ["fractional topK", { shortItems: 24, topK: 1.5 }],
    ["extra field", { shortItems: 24, topK: 5, blockSize: 8 }],
  ])("rejects selection settings with a %s", (_, cat) => {
    expect(valid(ModelSchema, { ...clone(modelJson), cat })).toBe(false);
  });

  it("accepts topK = 1 and shortItems = 1", () => {
    expect(valid(ModelSchema, { ...clone(modelJson), cat: { shortItems: 1, topK: 1 } })).toBe(true);
  });

  it("rejects a bank with a (template, distractor) pair twice", () => {
    const items = clone(itemsJson);
    const [first, second] = items.items;
    if (!first || !second) throw new Error("no items");
    second.source = { ...first.source };
    expect(valid(ItemsFileSchema, items)).toBe(false);
    second.source = { ...first.source, distractor: first.source.distractor === "md" ? "pd" : "md" };
    expect(valid(ItemsFileSchema, items)).toBe(true);
  });
});

describe("scale and norms shape", () => {
  const scaleWith = (norms: unknown) => ({ ...scaleFileFixture(), norms });

  const ref = (norms: Norms, id: ReferenceId): NormReference => {
    const found = norms.references.find((r) => r.id === id);
    if (!found) throw new Error(`fixture needs the ${id} reference`);
    return found;
  };
  const jp = (norms: Norms) => ref(norms, "jp");
  const us = (norms: Norms) => ref(norms, "us");
  const band = (norms: Norms, index: number) => {
    const found = jp(norms).ageGroups[index];
    if (!found) throw new Error("fixture needs the band");
    return found;
  };
  /** Parses `normsFixture()` after `mutate`; the unmodified fixture must parse. */
  const after = (mutate: (norms: Norms) => void, base: () => Norms = normsFixture) => {
    const norms = base();
    expect(valid(NormsSchema, norms)).toBe(true);
    mutate(norms);
    return valid(NormsSchema, norms);
  };

  it("accepts a complete norms object and null", () => {
    expect(valid(ScaleSchema, scaleWith(null))).toBe(true);
    expect(valid(NormsSchema, normsFixture())).toBe(true);
    expect(valid(ScaleSchema, scaleWith(normsFixture()))).toBe(true);
    expect(valid(ScaleSchema, scaleFileFixture("2026.01.01-1"))).toBe(true);
  });

  it("accepts corr at −1 and 1 and zero standard errors", () => {
    // Zero errors need a zero allowance, so this uses Japanese-only data with no allowances.
    const norms = normsFixtureWith(["jp"]);
    norms.chain.allowances = { selection: 0, transfer: 0 };
    jp(norms).allowance = 0;
    jp(norms).overall.corr = -1;
    jp(norms).overall.meanSe = 0;
    jp(norms).overall.sdRelSe = 0;
    norms.chain.us.corr = 1;
    expect(v.safeParse(NormsSchema, norms).issues?.map((i) => i.message)).toBeUndefined();
  });

  it("rejects duplicate reference ids", () => {
    expect(after((n) => void n.references.push(structuredClone(jp(n))))).toBe(false);
  });

  it("rejects an unknown default reference", () => {
    expect(after((n) => void (n.defaultReference.en = "us"), () => normsFixtureWith(["jp"]))).toBe(false);
    expect(after((n) => void (n.defaultReference.ja = "jp"), () => normsFixtureWith(["us"]))).toBe(false);
    expect(after((n) => void ((n.defaultReference as { en: string }).en = "uk"))).toBe(false);
    expect(after((n) => void ((n.defaultReference as Record<string, string>).fr = "jp"))).toBe(false);
  });

  it("rejects a country outside JP/US and an id/country mismatch", () => {
    expect(after((n) => void ((jp(n).population as { country: string }).country = "DE"))).toBe(false);
    expect(after((n) => void ((jp(n) as { id: string }).id = "de"))).toBe(false);
    expect(after((n) => void (jp(n).population.country = "US"), () => normsFixtureWith(["jp"]))).toBe(false);
    expect(after((n) => void (us(n).population.country = "JP"), () => normsFixtureWith(["us"]))).toBe(false);
  });

  it("accepts a reference without age groups; checks bands only when present", () => {
    expect(after((n) => void (jp(n).ageGroups = []))).toBe(true);
    expect(us(normsFixture()).ageGroups).toEqual([]);
    const usBand = { id: "18-64", ageMin: 18, ageMax: 64, mean: -0.1, sd: 1.03, meanSe: 0.16, sdRelSe: 0.04, corr: 0 };
    expect(after((n) => void us(n).ageGroups.push({ ...usBand }))).toBe(true);
    expect(after((n) => void us(n).ageGroups.push({ ...usBand, ageMax: 60 }))).toBe(false);
    expect(after((n) => void us(n).ageGroups.push({ ...usBand }, { ...usBand }))).toBe(false);
  });

  it("accepts jp-only and us-only data", () => {
    for (const id of ["jp", "us"] as const) {
      const norms = normsFixtureWith([id]);
      expect(norms.references.map((r) => r.id)).toEqual([id]);
      expect(norms.defaultReference).toEqual({ ja: id, en: id });
      expect(valid(NormsSchema, norms), id).toBe(true);
      expect(valid(ScaleSchema, scaleWith(norms)), id).toBe(true);
    }
  });

  it("ties allowances", () => {
    // The US allowance is the selection allowance.
    expect(after((n) => void (n.chain.allowances.selection = 0.2), () => normsFixtureWith(["us"]))).toBe(false);
    // The Japanese allowance is selection + transfer.
    expect(after((n) => void (jp(n).allowance = 0.29))).toBe(false);
    expect(after((n) => void (n.chain.allowances.transfer = 0.2))).toBe(false);
    expect(after((n) => void (n.chain.allowances = { selection: 0.1, transfer: 0.2 }), () => normsFixtureWith(["jp"]))).toBe(
      true,
    );
  });

  it("every group's error contains the allowance", () => {
    // Japanese allowance 0.3.
    expect(after((n) => void (band(n, 2).meanSe = 0.29))).toBe(false);
    expect(after((n) => void (jp(n).overall.meanSe = 0.29))).toBe(false);
    expect(jp(normsFixture()).overall.meanSe).toBe(0.3);
    expect(after((n) => void (band(n, 2).meanSe = 0.3))).toBe(true);
  });

  it("ties the US reference to chain.us", () => {
    expect(after((n) => void (us(n).population.ageMin = 20))).toBe(false);
    expect(after((n) => void (us(n).population.ageMax = 65))).toBe(false);
    expect(after((n) => void (us(n).overall.mean = -0.09))).toBe(false);
    expect(after((n) => void (us(n).overall.sd = 1.02))).toBe(false);
    expect(after((n) => void (us(n).overall.sdRelSe = 0.05))).toBe(false);
    expect(after((n) => void (n.chain.us.mean = -0.09))).toBe(false);
  });

  // chain.us.meanSe 0.05 and allowance 0.15: the exact meanSe is √0.025 = 0.158114.
  it.each([
    [0.158, true],
    [0.1581, true],
    [0.1583, true],
    [0.1579, false],
    [0.1585, false],
  ])("US meanSe tolerance boundary: %s", (meanSe, accepted) => {
    expect(after((n) => void (us(n).overall.meanSe = meanSe))).toBe(accepted);
  });

  it.each([
    [0.05, "no allowance"],
    [0.1481, "0.01 too small"],
    [0.1681, "0.01 too large"],
    [0.3041, "the Japanese allowance 0.30"],
  ])("rejects a US meanSe that does not match the allowance: %s (%s)", (meanSe) => {
    expect(after((n) => void (us(n).overall.meanSe = meanSe))).toBe(false);
  });

  // With meanSe 0.1581, corr·meanSe must be within 2e-4 of 0.1·0.05 = 0.005.
  it.each([
    [0.0316, true],
    [0.0328, true],
    [0.0335, false],
    [0.1, false],
  ])("US corr tolerance boundary: %s", (corr, accepted) => {
    expect(us(normsFixture()).overall.meanSe).toBe(0.1581);
    expect(after((n) => void (us(n).overall.corr = corr))).toBe(accepted);
  });

  it.each<[string, (norms: Norms) => void]>([
    ["no references", (n) => void (n.references = [])],
    ["a missing default reference", (n) => void delete (n as Partial<Norms>).defaultReference],
    ["a missing overall group", (n) => void delete (jp(n) as Partial<NormReference>).overall],
    ["a missing allowance", (n) => void delete (jp(n) as Partial<NormReference>).allowance],
    ["a negative allowance", (n) => void (jp(n).allowance = -0.3)],
    ["a missing corr", (n) => void delete (jp(n).overall as Partial<NormReference["overall"]>).corr],
    ["an overall SD of 0", (n) => void (jp(n).overall.sd = 0)],
    ["a negative band SD", (n) => void (band(n, 2).sd = -0.5)],
    ["a US SD of 0", (n) => void (n.chain.us.sd = 0)],
    ["a score SD of 0", (n) => void (n.scores.iq.sd = 0)],
    ["a negative meanSe", (n) => void (jp(n).overall.meanSe = -0.01)],
    ["a negative sdRelSe", (n) => void (band(n, 0).sdRelSe = -0.01)],
    ["corr above 1", (n) => void (jp(n).overall.corr = 1.01)],
    ["corr below −1", (n) => void (band(n, 1).corr = -1.01)],
    ["a non-finite mean", (n) => void (jp(n).overall.mean = Number.NaN)],
    ["unordered age bands", (n) => void jp(n).ageGroups.reverse()],
    ["a gap between bands", (n) => void (band(n, 1).ageMin = 26)],
    ["overlapping bands", (n) => void (band(n, 1).ageMin = 24)],
    ["bands short of the population", (n) => void (band(n, 4).ageMax = 64)],
    ["bands starting after the population", (n) => void (band(n, 0).ageMin = 18)],
    ["a band with ageMin above ageMax", (n) => void (band(n, 0).ageMax = 15)],
    ["duplicate band ids", (n) => void (band(n, 1).id = band(n, 0).id)],
    ["zMin equal to zMax", (n) => void (n.display.zMin = n.display.zMax)],
    ["zMin above zMax", (n) => void (n.display = { zMin: 3, zMax: -3 })],
    ["a non-estimated status", (n) => void ((n as { status: string }).status = "standardised")],
    ["an inconsistent calibration count", (n) => void (n.chain.calibration.n = 1500)],
    ["a zero SD ratio", (n) => void ((n.chain.bridge.domains[0] as { sdRatio: number }).sdRatio = 0)],
    ["no bridge domains", (n) => void (n.chain.bridge.domains = [])],
    ["a negative selection allowance", (n) => void (n.chain.allowances.selection = -0.1)],
    ["the removed selectionAllowance", (n) => void ((n.chain as Record<string, unknown>).selectionAllowance = 0.3)],
    ["the removed top-level population", (n) => void ((n as Record<string, unknown>).population = jp(n).population)],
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
