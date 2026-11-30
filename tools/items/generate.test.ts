import { readFileSync } from "node:fs";
import * as v from "valibot";
import { describe, expect, it } from "vitest";
import {
  ItemsFileSchema,
  ManifestSchema,
  PracticeFileSchema,
  RULES,
  SIZES,
  isFigureLayer,
  type Cell,
  type FigureLayer,
  type Item,
  type RuleId,
} from "../../src/core/data/schemas.ts";
import { DATA_VERSION, TONE_BY_FILL, generateBank, generateManifest } from "./generate.ts";

function readData(name: string): unknown {
  return JSON.parse(readFileSync(new URL(`../../public/data/${name}`, import.meta.url), "utf8"));
}

const bank = generateBank();
const allItems: Item[] = [...bank.items.items, ...bank.practice.items];

function figureOf(cell: Cell): FigureLayer | undefined {
  return cell.layers.find(isFigureLayer);
}

function segmentsOf(cell: Cell): number[] | undefined {
  for (const layer of cell.layers) {
    if (!isFigureLayer(layer)) return layer.segments;
  }
  return undefined;
}

const PERIOD: Record<FigureLayer["shape"], number> = {
  circle: 45,
  square: 90,
  cross: 90,
  triangle: 360,
  arrow: 360,
};

/** What a cell looks like with colour removed. */
function colourlessKey(cell: Cell): string {
  return JSON.stringify(
    cell.layers.map((layer) => {
      if (!isFigureLayer(layer)) return { segments: layer.segments };
      const { shape, count, rotation, size, fill, slot } = layer;
      return { shape, count, rotation: rotation % PERIOD[shape], size, fill, slot };
    }),
  );
}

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

function constantStep(grid: Cell[], value: (f: FigureLayer) => number, modulo?: number): boolean {
  const diff = (x: number, y: number) => (modulo ? (y - x + modulo) % modulo : y - x);
  const steps = ROWS.map((row) => {
    const [a, b, c] = row.map((i) => value(figureOf(grid[i] as Cell) as FigureLayer)) as [number, number, number];
    return diff(a, b) === diff(b, c) ? diff(a, b) : NaN;
  });
  return steps.every((s) => s === steps[0] && s !== 0 && !Number.isNaN(s));
}

function latinSquare(grid: Cell[], value: (f: FigureLayer) => string): boolean {
  const values = grid.map((cell) => value(figureOf(cell) as FigureLayer));
  const expected = [...new Set(values.slice(0, 3))].sort().join();
  return [...ROWS, ...COLS].every((line) => {
    const got = line.map((i) => values[i] ?? "");
    return new Set(got).size === 3 && [...got].sort().join() === expected;
  });
}

function overlayHolds(grid: Cell[], op: "xor" | "and" | "or"): boolean {
  return ROWS.every(([i, j, k]) => {
    const a = new Set(segmentsOf(grid[i as number] as Cell));
    const b = new Set(segmentsOf(grid[j as number] as Cell));
    const c = segmentsOf(grid[k as number] as Cell) ?? [];
    const expected = [0, 1, 2, 3, 4, 5, 6, 7].filter((s) =>
      op === "or" ? a.has(s) || b.has(s) : op === "and" ? a.has(s) && b.has(s) : a.has(s) !== b.has(s),
    );
    return expected.join() === c.join();
  });
}

function ruleHolds(grid: Cell[], rule: RuleId): boolean {
  switch (rule) {
    case "progression-count":
      return constantStep(grid, (f) => f.count);
    case "progression-size":
      return constantStep(grid, (f) => SIZES.indexOf(f.size));
    case "progression-rotation":
      return constantStep(grid, (f) => f.rotation, 360);
    case "distribution-shape":
      return latinSquare(grid, (f) => f.shape);
    case "distribution-fill":
      return latinSquare(grid, (f) => f.fill);
    case "overlay-xor":
      return overlayHolds(grid, "xor");
    case "overlay-and":
      return overlayHolds(grid, "and");
    case "overlay-or":
      return overlayHolds(grid, "or");
  }
}

const ATTR_OF_RULE: Partial<Record<RuleId, keyof FigureLayer>> = {
  "progression-count": "count",
  "progression-size": "size",
  "progression-rotation": "rotation",
  "distribution-shape": "shape",
  "distribution-fill": "fill",
};

/** Every rule holds and every attribute no rule governs stays the same. */
function gridConsistent(grid: Cell[], rules: RuleId[]): boolean {
  if (!rules.every((rule) => ruleHolds(grid, rule))) return false;
  const governed = new Set(rules.map((r) => ATTR_OF_RULE[r]));
  const free = (["shape", "count", "rotation", "size", "fill", "slot"] as const).filter(
    (attr) => !governed.has(attr),
  );
  const first = grid[0] as Cell;
  return grid.every(
    (cell) =>
      cell.layers.length === first.layers.length &&
      free.every((attr) => figureOf(cell)?.[attr] === figureOf(first)?.[attr]),
  );
}

describe("generated item bank", () => {
  it("matches the committed files", () => {
    expect(readData("items.v1.json")).toEqual(bank.items);
    expect(readData("practice.v1.json")).toEqual(bank.practice);
    expect(readData("manifest.json")).toEqual(generateManifest());
  });

  it("passes the schemas", () => {
    expect(v.safeParse(ItemsFileSchema, bank.items).success).toBe(true);
    expect(v.safeParse(PracticeFileSchema, bank.practice).success).toBe(true);
    expect(v.safeParse(ManifestSchema, generateManifest()).success).toBe(true);
  });

  it("has the planned shape", () => {
    const { items } = bank.items;
    expect(items).toHaveLength(24);
    expect(new Set(items.map((i) => i.id)).size).toBe(24);
    expect(bank.items.dataVersion).toBe(DATA_VERSION);
    expect(new Set(items.flatMap((i) => i.rules))).toEqual(new Set(RULES));
    expect(new Set(items.map((i) => i.rules.length))).toEqual(new Set([1, 2, 3]));
    for (const item of allItems) {
      expect(item.a).toBe(1);
      expect(item.provisional).toBe(true);
    }
    const bs = items.map((i) => i.b);
    expect(Math.min(...bs)).toBe(-2);
    expect(Math.max(...bs)).toBe(2);
    expect(new Set(bs).size).toBe(24);
    // More rules never make an item easier.
    for (const x of items) {
      for (const y of items) {
        if (x.rules.length < y.rules.length) expect(x.b).toBeLessThan(y.b);
      }
    }
    expect(bank.practice.items.map((p) => [p.id, p.explainKey])).toEqual([
      ["p1", "practice.explain.p1"],
      ["p2", "practice.explain.p2"],
    ]);
  });

  it("spreads the answer position", () => {
    const positions = new Set(bank.items.items.map((i) => i.answerIndex));
    expect(positions.size).toBeGreaterThanOrEqual(5);
  });

  it.each(allItems.map((item) => [item.id, item] as const))("%s has exactly one correct option", (_, item) => {
    const answer = item.options[item.answerIndex] as Cell;
    expect(gridConsistent([...item.cells, answer], item.rules)).toBe(true);
    item.options.forEach((option, index) => {
      if (index === item.answerIndex) return;
      expect(gridConsistent([...item.cells, option], item.rules), `option ${index}`).toBe(false);
    });
  });

  it("derives tone from fill and stays distinguishable without colour", () => {
    for (const item of allItems) {
      for (const cell of [...item.cells, ...item.options]) {
        for (const layer of cell.layers) {
          if (isFigureLayer(layer)) expect(layer.tone).toBe(TONE_BY_FILL[layer.fill]);
        }
      }
      const optionKeys = item.options.map(colourlessKey);
      expect(new Set(optionKeys).size, item.id).toBe(item.options.length);
      for (const row of [item.cells.slice(0, 3), item.cells.slice(3, 6)]) {
        const keys = row.map(colourlessKey);
        const fullKeys = row.map((c) => JSON.stringify(c));
        expect(new Set(keys).size, item.id).toBe(new Set(fullKeys).size);
      }
    }
  });
});
