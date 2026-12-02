import { readFileSync } from "node:fs";
import * as v from "valibot";
import { describe, expect, it } from "vitest";
import {
  ItemsFileSchema,
  ManifestSchema,
  OPTION_COUNT,
  PracticeFileSchema,
  type Cell,
  type ElementCodes,
  type FigureLayer,
  type Structure,
} from "../../src/core/data/schemas.ts";
import { en } from "../../src/i18n/messages/en.ts";
import { ja } from "../../src/i18n/messages/ja.ts";
import { UNITS } from "../reestimate/rule.ts";
import { DATASET_DIR, cloneMean, readStats, templates } from "./dataset.ts";
import { readOverride } from "./override.ts";
import {
  DATA_VERSION,
  TONE_BY_FILL,
  DISTRACTOR_ORDER,
  answerDeck,
  generateBank,
  generateItem,
  generateManifest,
  itemId,
  templateSeed,
  type Matrix,
} from "./generate.ts";

function readData(name: string): unknown {
  return JSON.parse(readFileSync(new URL(`../../public/data/${name}`, import.meta.url), "utf8"));
}

const bank = generateBank();
const items = bank.items.items;
const practice = bank.practice.items;

/** Every template drawn with both distractor types (128 items). */
const variants: Matrix[] = templates().flatMap(({ template, elements }) =>
  (["md", "pd"] as const).map((distractor) =>
    generateItem({
      id: itemId(template, distractor),
      structure: { elements },
      seed: templateSeed(template),
      distractor,
      answerIndex: template % OPTION_COUNT,
    }),
  ),
);

const ROWS = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
];
const COLS = [
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
];

const distinct = (values: readonly string[]) => new Set(values).size;
const lines = (values: readonly string[], index: number[][]) => index.map((l) => l.map((i) => values[i] ?? ""));

/** Code 0: one value. */
function constant(values: string[]): boolean {
  return distinct(values) === 1;
}

/** Code 1: three values, constant along one axis and all different along the other. */
function oneAxis(values: string[]): boolean {
  if (distinct(values) !== 3) return false;
  const follows = (constantLines: number[][], varyingLines: number[][]) =>
    lines(values, constantLines).every((l) => distinct(l) === 1) &&
    lines(values, varyingLines).every((l) => distinct(l) === 3);
  return follows(COLS, ROWS) || follows(ROWS, COLS);
}

/** Code 2: every row and every column is a permutation of the same three values. */
function latin(values: string[]): boolean {
  return distinct(values) === 3 && lines(values, [...ROWS, ...COLS]).every((l) => distinct(l) === 3);
}

function holds(code: number, values: string[]): boolean {
  return code === 0 ? constant(values) : code === 1 ? oneAxis(values) : latin(values);
}

type Prop = (layer: FigureLayer) => string;
const PROPS: Record<keyof ElementCodes, Prop> = {
  color: (l) => l.fill,
  shape: (l) => l.shape,
  size: (l) => l.size,
  posRow: (l) => String(l.y),
  posCol: (l) => String(l.x),
  posTri: (l) => `${l.x},${l.y}`,
};

/** Every element and attribute of the structure holds over the 9 cells. */
function satisfies(structure: Structure, cells: readonly Cell[]): boolean {
  return structure.elements.every((codes, e) => {
    const layers = cells.map((cell) => cell.layers[e]);
    if (layers.some((l) => l === undefined) || cells.some((c) => c.layers.length !== structure.elements.length)) {
      return false;
    }
    const attrs = (Object.keys(PROPS) as (keyof ElementCodes)[]).filter((attr) =>
      codes.posTri !== 0 ? attr !== "posRow" && attr !== "posCol" : attr !== "posTri",
    );
    return attrs.every((attr) => holds(codes[attr], layers.map((l) => PROPS[attr](l as FigureLayer))));
  });
}

/** (element, property) pairs in which two figures differ; x and y count as one position. */
function differences(a: Cell, b: Cell): string[] {
  return a.layers.flatMap((la, e) => {
    const lb = b.layers[e] as FigureLayer;
    const out: string[] = [];
    if (la.shape !== lb.shape) out.push(`${e}:shape`);
    if (la.size !== lb.size) out.push(`${e}:size`);
    if (la.fill !== lb.fill) out.push(`${e}:fill`);
    if (la.x !== lb.x || la.y !== lb.y) out.push(`${e}:pos`);
    return out;
  });
}

const allMatrices: Matrix[] = [...items, ...practice];

describe("generated item bank", () => {
  it("matches the committed files", () => {
    expect(readData("items.v1.json")).toEqual(bank.items);
    expect(readData("practice.v1.json")).toEqual(bank.practice);
    expect(readData("manifest.json")).toEqual(generateManifest());
  });

  it("passes the schemas", () => {
    expect(v.safeParse(ItemsFileSchema, bank.items).issues).toBeUndefined();
    expect(v.safeParse(PracticeFileSchema, bank.practice).issues).toBeUndefined();
    expect(v.safeParse(ManifestSchema, generateManifest()).issues).toBeUndefined();
    expect(generateManifest().files).not.toHaveProperty("resultTexts");
  });

  it("has one MD and one PD item per template, ordered by template then MD, PD", () => {
    expect(bank.items.dataVersion).toBe(DATA_VERSION);
    expect(DISTRACTOR_ORDER).toEqual(["md", "pd"]);
    expect(items).toHaveLength(128);
    const numbers = items.map((i) => i.source.template);
    expect(new Set(numbers).size).toBe(64);
    expect(numbers).toEqual([...numbers].sort((x, y) => x - y));
    expect(new Set(items.map((i) => i.id)).size).toBe(128);

    const stats = readStats();
    items.forEach((item, index) => {
      expect(item.source.distractor).toBe(index % 2 === 0 ? "md" : "pd");
      expect(item.id).toBe(itemId(item.source.template, item.source.distractor));
      expect(item.id).toMatch(/^t\d{2}-(md|pd)$/);
      expect(item.c).toBe(0.25);
      expect(item.provisional).toBe(true);
      const rows = stats
        .filter((r) => r.template === item.source.template && r.distractor === item.source.distractor)
        .map((r) => r.itemId);
      expect(item.source.cloneIds).toEqual(rows);
      expect(rows).toHaveLength(3);
    });
    expect(items.filter((i) => i.source.distractor === "md")).toHaveLength(64);
    expect(items.filter((i) => i.source.distractor === "pd")).toHaveLength(64);
  });

  it("keeps cloneMean for every unit but the five re-estimated ones (#51)", () => {
    const stats = readStats();
    const units = new Set(UNITS);
    const kept = items.filter((item) => !units.has(`${item.source.template}-${item.source.distractor}`));
    expect(kept).toHaveLength(123);
    for (const item of kept) {
      expect({ a: item.a, b: item.b, cloneIds: item.source.cloneIds }, item.id).toEqual(
        cloneMean(item.source.template, item.source.distractor, stats),
      );
    }
  });

  it("gives the five re-estimated units the mean over their clones with the override in place", () => {
    const stats = readStats();
    const override = readOverride(stats);
    // The four steps of the unit value, written out: clones in item_id order at
    // full precision, the overridden ones replaced, averaged, rounded once.
    const round3 = (x: number) => Math.round(x * 1000) / 1000 + 0;
    const expected = (template: number, type: "md" | "pd") => {
      const pairs = stats
        .filter((r) => r.template === template && r.distractor === type)
        .sort((x, y) => x.itemId - y.itemId)
        .map((r) => {
          const o = override.clones.find((c) => c.itemId === r.itemId);
          return o ? [o.a, o.b] : [r.alpha, r.beta / r.alpha];
        });
      expect(pairs).toHaveLength(3);
      return {
        a: round3(pairs.reduce((s, p) => s + (p[0] as number), 0) / 3),
        b: round3(pairs.reduce((s, p) => s + (p[1] as number), 0) / 3),
      };
    };
    // Computed separately from `bankParams` once the values existed; listed in
    // docs/reference/research-notes.md, 「ずれの大きい 5 単位の再推定（#51）」.
    const literal: Record<string, { a: number; b: number }> = {
      "36-pd": { a: 1.313, b: 0.641 },
      "42-pd": { a: 1.481, b: 0.467 },
      "46-pd": { a: 1.357, b: 0.304 },
      "54-pd": { a: 1.432, b: 0.704 },
      "73-pd": { a: 1.315, b: -0.324 },
    };
    expect(Object.keys(literal)).toEqual([...UNITS]);
    for (const unit of UNITS) {
      const [template, type] = [Number(unit.split("-")[0]), unit.split("-")[1] as "md" | "pd"];
      const item = items.find((i) => i.source.template === template && i.source.distractor === type);
      if (!item) throw new Error(`${unit} missing`);
      expect({ a: item.a, b: item.b }, unit).toEqual(expected(template, type));
      expect({ a: item.a, b: item.b }, unit).toEqual(literal[unit]);
      const mean = cloneMean(template, type, stats);
      expect(item.a !== mean.a || item.b !== mean.b, unit).toBe(true);
      expect(item.source.cloneIds, unit).toEqual(mean.cloneIds);
    }
  });

  it("draws both items of a template with the same cells; only the options differ", () => {
    for (let k = 0; k < items.length; k += 2) {
      const md = items[k];
      const pd = items[k + 1];
      if (!md || !pd) throw new Error("odd bank");
      expect(pd.source.template).toBe(md.source.template);
      expect(pd.cells, md.id).toEqual(md.cells);
      expect(pd.structure, md.id).toEqual(md.structure);
      expect(pd.options, md.id).not.toEqual(md.options);
      // Each item has its own parameters from the dataset.
      expect([pd.a, pd.b], md.id).not.toEqual([md.a, md.b]);
    }
  });


  it("ships the dataset's licence notice verbatim", () => {
    const notice = readFileSync(new URL("NOTICE.md", DATASET_DIR), "utf8").replace(/\r\n/g, "\n");
    const noticeLines = notice.split("\n");
    const open = noticeLines.indexOf("```");
    const close = noticeLines.indexOf("```", open + 1);
    expect(open).toBeGreaterThanOrEqual(0);
    expect(close).toBeGreaterThan(open);
    const fenced = noticeLines.slice(open + 1, close).join("\n");
    const { parameterSource } = bank.items;
    expect(parameterSource.license).toBe(fenced);
    expect(parameterSource.license).toContain("Copyright (c) 2019-2022 Daw Lab");
    expect(parameterSource.license).toContain("Permission is hereby granted");
    expect(parameterSource).toMatchObject({
      dataset: "ds-001",
      doi: "10.3758/s13428-023-02067-8",
      model: "3PL",
      applied: "approximate",
    });
  });

  it.each(allMatrices.map((m) => [m.id, m] as const))("%s honours its structure", (_, item) => {
    const answer = item.options[item.answerIndex] as Cell;
    expect(satisfies(item.structure, [...item.cells, answer])).toBe(true);
  });

  it("honours every structure with both distractor types", () => {
    for (const item of variants) {
      const answer = item.options[item.answerIndex] as Cell;
      expect(satisfies(item.structure, [...item.cells, answer]), item.id).toBe(true);
    }
  });

  it("has exactly one correct option and distinct options", () => {
    for (const item of [...allMatrices, ...variants]) {
      item.options.forEach((option, index) => {
        expect(satisfies(item.structure, [...item.cells, option]), `${item.id} option ${index}`).toBe(
          index === item.answerIndex,
        );
      });
      expect(new Set(item.options.map((o) => JSON.stringify(o))).size, item.id).toBe(OPTION_COUNT);
    }
  });

  it("builds MD and PD distractors as defined", () => {
    const typed = [
      ...items.map((i) => [i, i.source.distractor] as const),
      ...variants.map((i) => [i, i.id.endsWith("-md") ? "md" : "pd"] as const),
    ];
    for (const [item, type] of typed) {
      const target = item.options[item.answerIndex] as Cell;
      const distractors = item.options.filter((_, i) => i !== item.answerIndex);
      if (type === "md") {
        for (const d of distractors) expect(differences(d, target), item.id).toHaveLength(1);
        continue;
      }
      for (const d of distractors) expect(differences(d, target).length, item.id).toBeGreaterThan(0);
      // Each varied value appears in exactly two of the four options.
      let varied = 0;
      target.layers.forEach((_, e) => {
        for (const prop of ["shape", "size", "fill", "x", "y"] as const) {
          const values = item.options.map((o) => String((o.layers[e] as FigureLayer)[prop]));
          if (distinct(values) === 1) continue;
          varied += 1;
          for (const value of new Set(values)) {
            expect(values.filter((x) => x === value), `${item.id} ${e}:${prop}`).toHaveLength(2);
          }
        }
      });
      expect(varied, item.id).toBeGreaterThanOrEqual(2);
    }
  });

  it("balances the answer position", () => {
    for (let index = 0; index < OPTION_COUNT; index += 1) {
      expect(items.filter((i) => i.answerIndex === index)).toHaveLength(32);
      for (const type of ["md", "pd"] as const) {
        expect(items.filter((i) => i.source.distractor === type && i.answerIndex === index)).toHaveLength(16);
      }
    }
    expect(answerDeck("md", 64)).toEqual(answerDeck("md", 64));
    expect(answerDeck("md", 64)).not.toEqual(answerDeck("pd", 64));
    expect(() => answerDeck("md", 30)).toThrow();
  });

  it("derives tone from fill in every cell and option", () => {
    for (const item of [...variants, ...allMatrices]) {
      for (const cell of [...item.cells, ...item.options]) {
        for (const layer of cell.layers) expect(layer.tone, item.id).toBe(TONE_BY_FILL[layer.fill]);
      }
    }
  });

  it("builds the practice items from their own structures", () => {
    expect(practice.map((p) => [p.id, p.explainKey])).toEqual([
      ["p1", "practice.explain.p1"],
      ["p2", "practice.explain.p2"],
    ]);
    const scored = new Set(items.map((i) => JSON.stringify(i.structure)));
    for (const p of practice) {
      expect(scored.has(JSON.stringify(p.structure)), p.id).toBe(false);
      expect(p).not.toHaveProperty("a");
      expect(p).not.toHaveProperty("source");
      expect(ja).toHaveProperty([p.explainKey]);
      expect(en).toHaveProperty([p.explainKey]);
    }

    const values = (id: string, prop: Prop) => {
      const p = practice.find((x) => x.id === id);
      if (!p) throw new Error(`${id} missing`);
      return [...p.cells, p.options[p.answerIndex] as Cell].map((c) => prop(c.layers[0] as FigureLayer));
    };
    const changesAcross = (vals: string[]) =>
      lines(vals, ROWS).every((l) => distinct(l) === 3) && lines(vals, COLS).every((l) => distinct(l) === 1);
    const changesDown = (vals: string[]) =>
      lines(vals, COLS).every((l) => distinct(l) === 3) && lines(vals, ROWS).every((l) => distinct(l) === 1);

    expect(changesAcross(values("p1", PROPS.shape))).toBe(true);
    expect(constant(values("p1", PROPS.color))).toBe(true);
    expect(changesAcross(values("p2", PROPS.shape))).toBe(true);
    expect(changesDown(values("p2", PROPS.color))).toBe(true);
  });

  it("pins the oracle information bound Σ over structures of max(I_md, I_pd)", () => {
    // An oracle bound: each structure's version is chosen with the true θ,
    // which the shipped rule cannot do. It is not the precision of a session.
    const P = (theta: number, a: number, b: number, c: number) => c + (1 - c) / (1 + Math.exp(-a * (theta - b)));
    const info = (theta: number, { a, b, c }: { a: number; b: number; c: number }) => {
      const h = 1e-5;
      const slope = (P(theta + h, a, b, c) - P(theta - h, a, b, c)) / (2 * h);
      const p = P(theta, a, b, c);
      return (slope * slope) / (p * (1 - p));
    };
    const byTemplate = new Map<number, (typeof items)[number][]>();
    for (const item of items) byTemplate.set(item.source.template, [...(byTemplate.get(item.source.template) ?? []), item]);
    expect(byTemplate.size).toBe(64);
    const oracle = (theta: number) =>
      [...byTemplate.values()].reduce((sum, pair) => sum + Math.max(...pair.map((item) => info(theta, item))), 0);
    // Frozen from the generated bank; refresh when the parameters change on purpose.
    expect(oracle(-2)).toBeCloseTo(4.207444, 5);
    expect(oracle(0)).toBeCloseTo(13.755356, 5);
    expect(oracle(2)).toBeCloseTo(9.43227, 5);
  });
});
