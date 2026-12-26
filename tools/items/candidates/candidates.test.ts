import { readFileSync, readdirSync } from "node:fs";
import * as v from "valibot";
import { describe, expect, it } from "vitest";
import { CellSchema, OPTION_COUNT, type Cell, type ElementCodes, type FigureLayer } from "../../../src/core/data/schemas.ts";
import { templates } from "../dataset.ts";
import { TONE_BY_FILL, generateBank, toJson } from "../generate.ts";
import { PRACTICE_SPECS } from "../specs.ts";
import { forecast, median } from "./forecast.ts";
import { CANDIDATE_FILE, generateCandidates, patternCount, SHOWN_CANDIDATE_FILE, shownCandidates } from "./generate.ts";
import { MAX_COUNT } from "./group.ts";
import { numberReadings, onlyAnswer, placeReadings, valueReadings } from "./solve.ts";
import { CANDIDATE_SPECS, FIRST_STRUCTURE, parseStructure, structureKey } from "./specs.ts";

const file = generateCandidates();
const { items } = file;
const answerOf = (item: { options: Cell[]; answerIndex: number }) => item.options[item.answerIndex] as Cell;
const drawn = (cells: readonly Cell[]) => JSON.stringify(cells);
const places = (cell: Cell) => cell.layers.map((l) => `${l.x},${l.y}`);

describe("candidate structures", () => {
  it("are 48: 32 of the bank's kind and 16 of new kinds, numbered in order", () => {
    expect(CANDIDATE_SPECS.map((s) => s.structure)).toEqual(Array.from({ length: 48 }, (_, i) => FIRST_STRUCTURE + i));
    expect(CANDIDATE_SPECS.filter((s) => s.rule.kind === "elements")).toHaveLength(32);
    expect(new Set(CANDIDATE_SPECS.map((s) => s.rule.kind))).toEqual(
      new Set(["elements", "count", "progression", "union", "difference", "intersection", "xor"]),
    );
    expect(Math.max(...templates().map((t) => t.template))).toBeLessThan(FIRST_STRUCTURE);
  });

  it("repeat no structure of the bank, the practice or each other", () => {
    const keys = CANDIDATE_SPECS.map(({ rule }) => (rule.kind === "elements" ? structureKey(rule) : JSON.stringify(rule)));
    expect(new Set(keys).size).toBe(keys.length);
    const taken = new Set([...templates(), ...PRACTICE_SPECS.map((p) => p.structure)].map((s) => structureKey(s)));
    expect(keys.filter((k) => taken.has(k))).toEqual([]);
  });

  it("read the notation, and ignore the order of the elements", () => {
    const codes: ElementCodes = { color: 2, shape: 1, posTri: 0, posRow: 0, posCol: 0, size: 0 };
    expect(parseStructure("C2S1 | -").elements).toEqual([codes, { ...codes, color: 0, shape: 0 }]);
    expect(structureKey(parseStructure("C1 | S2"))).toBe(structureKey(parseStructure("S2 | C1")));
    expect(() => parseStructure("C3")).toThrow();
  });
});

describe("candidate items", () => {
  it("match the committed file", () => {
    expect(readFileSync(CANDIDATE_FILE, "utf8").replace(/\r\n/g, "\n")).toBe(toJson(file));
  });

  it("carry no parameters and are marked as not calibrated", () => {
    expect(file.status).toBe("uncalibrated");
    for (const item of items) {
      expect(Object.keys(item).sort()).toEqual(
        ["answerIndex", "cells", "distractor", "id", "options", "rule", "seed", "structure"],
      );
    }
  });

  it("stay out of the test: not among its data files, and shown only to contributors, without a key (#11)", () => {
    expect(readFileSync(SHOWN_CANDIDATE_FILE, "utf8")).toBe(`${JSON.stringify(shownCandidates(file))}\n`);
    expect(readFileSync(SHOWN_CANDIDATE_FILE, "utf8")).not.toMatch(/answerIndex|rule|seed/);
    const ids = new Set(generateBank().items.items.map((i) => i.id));
    expect(items.filter((i) => ids.has(i.id))).toEqual([]);
    const root = new URL("../../../", import.meta.url);
    const list = (dir: string) => readdirSync(new URL(dir, root), { recursive: true, encoding: "utf8" });
    const shipped = list("public/").filter((f) => f.endsWith(".json") && !f.endsWith("candidates/items.v1.json")).map((f) => `public/${f}`);
    const source = list("src/").filter((f) => /\.tsx?$/.test(f) && !/^core\/contribution\/.*\.test\.ts$/.test(f)).map((f) => `src/${f}`);
    expect(shipped.length).toBeGreaterThan(0);
    expect(source.length).toBeGreaterThan(0);
    for (const path of [...shipped, ...source]) {
      expect(/candidates\.v1|items\/candidates|"t1\d\d-(md|pd)"/.test(readFileSync(new URL(path, root), "utf8")), path).toBe(false);
    }
  });

  it("come as MD and PD of each structure with the same cells and different options", () => {
    expect(items).toHaveLength(96);
    expect(new Set(items.map((i) => i.id)).size).toBe(96);
    for (let k = 0; k < items.length; k += 2) {
      const [md, pd] = [items[k], items[k + 1]];
      if (!md || !pd) throw new Error("odd file");
      expect([md.id, pd.id]).toEqual([`t${md.structure}-md`, `t${md.structure}-pd`]);
      expect(drawn(pd.cells), md.id).toBe(drawn(md.cells));
      expect(new Set(pd.options.map((o) => drawn([o])))).not.toEqual(new Set(md.options.map((o) => drawn([o]))));
    }
  });

  it("use valid figures, one to a place, with the tone following the fill", () => {
    for (const item of items) {
      expect([item.cells.length, item.options.length], item.id).toEqual([8, OPTION_COUNT]);
      for (const cell of [...item.cells, ...item.options]) {
        // The bank's schema stops at four figures; groups go up to seven.
        for (const layer of cell.layers) expect(v.safeParse(CellSchema, { layers: [layer] }).success, item.id).toBe(true);
        expect(cell.layers.length, item.id).toBeGreaterThan(0);
        expect(cell.layers.length, item.id).toBeLessThanOrEqual(7);
        expect(new Set(places(cell)).size, item.id).toBe(cell.layers.length);
        for (const layer of cell.layers) expect(layer.tone).toBe(TONE_BY_FILL[layer.fill]);
      }
    }
  });

  it.each(items.map((i) => [i.id, i] as const))("%s has one answer, found from the drawing alone", (_, item) => {
    item.options.forEach((option, i) => expect(onlyAnswer(item.cells, option), `option ${i}`).toBe(i === item.answerIndex));
    expect(new Set(item.options.map((o) => drawn([o]))).size).toBe(OPTION_COUNT);
  });

  it("follow their own rule in the group kinds", () => {
    for (const { id, rule, ...item } of items) {
      if (rule.kind === "elements") continue;
      const cells = [...item.cells, answerOf(item)];
      const counts = cells.map((c) => c.layers.length);
      if (rule.kind === "progression") {
        expect(counts, id).toEqual([1, 2, 3, 2, 3, 4, 3, 4, 5]);
      } else if (rule.kind === "count") {
        expect(new Set(counts).size, id).toBe(3);
        expect(Math.max(...counts), id).toBeLessThanOrEqual(MAX_COUNT);
      } else {
        const wanted = {
          union: (a: boolean, b: boolean) => a || b,
          difference: (a: boolean, b: boolean) => a && !b,
          intersection: (a: boolean, b: boolean) => a && b,
          xor: (a: boolean, b: boolean) => a !== b,
        }[rule.kind];
        const used = [...new Set(cells.flatMap(places))];
        for (const r of [0, 3, 6]) {
          const [first, second, third] = cells.slice(r, r + 3).map(places) as [string[], string[], string[]];
          for (const p of used) {
            expect(third.includes(p), `${id} row ${r / 3} at ${p}`).toBe(wanted(first.includes(p), second.includes(p)));
          }
        }
      }
    }
  });

  it("build PD options from two changes, each value on two options, and MD from one change each", () => {
    for (const item of items) {
      const target = answerOf(item);
      // Attributes of the whole figure: per layer for elements, per cell for groups.
      const parts = (cell: Cell): string[] => {
        if (item.rule.kind === "elements") {
          return cell.layers.flatMap((l) => [l.shape, l.size, l.fill, String(l.x), String(l.y)]);
        }
        const [first] = cell.layers as [FigureLayer];
        const byCount = item.rule.kind === "count" || item.rule.kind === "progression";
        const at = new Set(places(cell));
        const grid = [0, 3, 6].flatMap((y) => [0, 3, 6].map((x) => String(at.has(`${x},${y}`))));
        return [first.shape, first.fill, ...(byCount ? [String(at.size)] : grid)];
      };
      const table = item.options.map(parts);
      const varied = parts(target).map((_, k) => table.map((row) => row[k] as string)).filter((col) => new Set(col).size > 1);
      if (item.distractor === "pd") {
        expect(varied.length, item.id).toBeGreaterThanOrEqual(2);
        for (const col of varied) for (const x of col) expect(col.filter((y) => y === x), item.id).toHaveLength(2);
      } else {
        const triangle = item.rule.kind === "elements" && item.rule.elements.some((e) => e.posTri !== 0);
        for (const option of item.options) {
          if (option === target) continue;
          const changed = parts(option).filter((x, k) => x !== parts(target)[k]).length;
          expect(changed, item.id).toBeGreaterThanOrEqual(1);
          expect(changed, item.id).toBeLessThanOrEqual(triangle ? 2 : 1);
        }
      }
    }
  });

  it("balance the answer position within each distractor type", () => {
    for (const type of ["md", "pd"] as const) {
      for (let k = 0; k < OPTION_COUNT; k += 1) {
        expect(items.filter((i) => i.distractor === type && i.answerIndex === k)).toHaveLength(12);
      }
    }
  });
});

describe("solver", () => {
  it("reads values that stay along a line or form a Latin square", () => {
    expect(valueReadings([..."aaaaaaaa"])).toEqual(["a"]);
    expect(valueReadings([..."abcabcab"])).toEqual(["c"]);
    expect(valueReadings([..."aaabbbcc"])).toEqual(["c"]);
    expect(valueReadings([..."abcbcaca"])).toEqual(["b"]);
    expect(valueReadings([..."abcbacca"])).toEqual([]);
  });

  it("reads numbers by steps and by sums", () => {
    expect(numberReadings([1, 2, 3, 2, 3, 4, 3, 4])).toEqual([5]);
    expect(numberReadings([1, 2, 3, 2, 2, 4, 1, 4])).toEqual([5]);
  });

  it("reads combinations of two cells, and settles nothing the first rows do not show", () => {
    const union = [["1"], ["2"], ["1", "2"], ["1", "3"], ["3"], ["1", "3"], ["1", "3"], ["2", "3"]];
    expect(placeReadings(union)).toEqual(["1 2 3"]);
    // Without a place filled twice in rows one and two, union and xor both fit.
    const open = [["1"], ["2"], ["1", "2"], ["1"], ["3"], ["1", "3"], ["1", "2"], ["2", "3"]];
    expect(placeReadings(open)).toEqual([]);
  });

  it("agrees with the answers of the bank and the practice", () => {
    const { items: bank, practice } = generateBank();
    for (const item of [...bank.items, ...practice.items]) {
      item.options.forEach((o, i) => expect(onlyAnswer(item.cells, o), `${item.id} ${i}`).toBe(i === item.answerIndex));
    }
  });

  it("counts attributes that always change together as one pattern", () => {
    expect(patternCount([[..."abcabcabc"], [..."xyzxyzxyz"], [..."ooooooooo"]])).toBe(1);
    expect(patternCount([[..."abcabcabc"], [..."xxxyyyzzz"]])).toBe(2);
  });
});

describe("difficulty forecast", () => {
  const result = forecast();
  const easier = result.candidates.filter((c) => c.b < result.bankMedian).length;

  it("puts most of the 32 below the bank's median", () => {
    expect(result.candidates).toHaveLength(32);
    expect(easier).toBeGreaterThanOrEqual(24);
  });

  it("matches the values in the research notes", () => {
    const notes = readFileSync(new URL("../../../docs/reference/research-notes.md", import.meta.url), "utf8");
    const f = (x: number) => x.toFixed(2).replace("-", "−");
    expect(notes).toContain(
      `1 構造ずつ外した確認で決定係数 ${f(result.r2)}、誤差の二乗平均平方根 ${f(result.rmse)}`,
    );
    expect(notes).toContain(
      `見込みの中央値は ${f(median(result.candidates.map((c) => c.b)))}（今の 64 構造の中央値は ${f(result.bankMedian)}）で、32 構造のうち ${easier} 構造が今の中央値より易しい側`,
    );
  });
});
