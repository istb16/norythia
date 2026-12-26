import { describe, expect, it } from "vitest";
import { CellSchema } from "../../core/data/schemas.ts";
import { canonical as cubeCanonical } from "../../core/mental-rotation/figures.ts";
import type { Cube } from "../../core/mental-rotation/projection.ts";
import { canonical, maskOf } from "../../core/symbol-coding/glyphs.ts";
import * as v from "valibot";
import { mrotShippedData, scodeShippedData, shippedData, vocabShippedData } from "../testing.tsx";
import { CODING_EXAMPLE, MATRIX_EXAMPLE, ROTATION_EXAMPLE, VOCAB_EXAMPLE, spanSquares, symmetricPattern } from "./examples.ts";

const json = (value: unknown) => JSON.stringify(value);

describe("top page examples (#19)", () => {
  it("the figural example is valid, follows its rule, and is no test or practice item", () => {
    for (const cell of [...MATRIX_EXAMPLE.cells, ...MATRIX_EXAMPLE.options]) v.parse(CellSchema, cell);
    expect(MATRIX_EXAMPLE.cells).toHaveLength(8);
    expect(MATRIX_EXAMPLE.options).toHaveLength(4);
    expect(MATRIX_EXAMPLE.options[MATRIX_EXAMPLE.answer]?.layers[0]).toMatchObject({ shape: "triangle", size: "l" });
    expect(new Set(MATRIX_EXAMPLE.options.map(json)).size).toBe(4);

    const data = shippedData();
    const shipped = [...data.items.items, ...data.practice.items];
    const ids = new Set(shipped.map((item) => item.id));
    expect(ids.size).toBeGreaterThan(100);
    const example = json(MATRIX_EXAMPLE.cells);
    for (const item of shipped) {
      expect(json(item.cells), item.id).not.toBe(example);
      // Not even one row of three cells is shared with an item.
      for (let row = 0; row < 2; row++) {
        expect(json(item.cells.slice(row * 3, row * 3 + 3)), item.id).not.toBe(json(MATRIX_EXAMPLE.cells.slice(row * 3, row * 3 + 3)));
      }
    }
  });

  it("the rotation example matches none of the task's figures, at any turn or mirrored", () => {
    const figures = mrotShippedData().figures.figures;
    expect(figures.length).toBe(57);
    const example = cubeCanonical(ROTATION_EXAMPLE.cubes).key;
    const mirror = cubeCanonical(ROTATION_EXAMPLE.cubes.map(([x, y, z]) => [-x, y, z] as Cube)).key;
    expect(example).not.toBe(mirror);
    for (const figure of figures) {
      const own = cubeCanonical(figure.cubes as unknown as Cube[]).key;
      expect(own, figure.id).not.toBe(example);
      expect(own, figure.id).not.toBe(mirror);
    }
  });

  it("the coding example's symbols match none of the task's, under any symmetry", () => {
    const file = scodeShippedData().glyphs;
    const glyphs = [file.glyphs, ...file.extraSets.map((s) => s.glyphs)].flat();
    expect(glyphs.length).toBe(8 * 9);
    const shipped = new Set(glyphs.map((g) => canonical(maskOf(g.segments as never))));
    for (const { segments } of CODING_EXAMPLE.key) {
      expect(shipped.has(canonical(maskOf(segments as never)))).toBe(false);
    }
    expect(CODING_EXAMPLE.key[CODING_EXAMPLE.asked]).toBeDefined();
  });

  it("the vocabulary example uses no word or option of the task or its practice", () => {
    const { items } = vocabShippedData();
    const shipped = new Set([...items.items, ...items.practice].flatMap((w) => [w.target, ...w.options].map((x) => x.toLowerCase())));
    expect(shipped.size).toBeGreaterThan(100);
    for (const word of [VOCAB_EXAMPLE.target, ...VOCAB_EXAMPLE.options]) expect(shipped.has(word.toLowerCase()), word).toBe(false);
    expect(VOCAB_EXAMPLE.options[VOCAB_EXAMPLE.answer]).toBeDefined();
    expect(new Set(VOCAB_EXAMPLE.options).size).toBe(VOCAB_EXAMPLE.options.length);
  });

  it("the span example's pattern is left-right symmetric and its squares are distinct cells", () => {
    for (const size of [6, 7, 8]) {
      const cells = symmetricPattern(size);
      expect(cells).toHaveLength(size * size);
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) expect(cells[y * size + x]).toBe(cells[y * size + (size - 1 - x)]);
      }
      expect(cells.some(Boolean) && !cells.every(Boolean)).toBe(true);
    }
    const [a, b] = spanSquares(4, 4);
    expect(a).not.toBe(b);
    expect(Math.max(a, b)).toBeLessThan(16);
  });
});
