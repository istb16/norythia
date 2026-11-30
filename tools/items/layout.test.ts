import { describe, expect, it } from "vitest";
import type { ElementCodes } from "../../src/core/data/schemas.ts";
import { templates } from "./dataset.ts";
import { allocateFootprints, footprintPoints } from "./layout.ts";
import { buildElements, valueGrid } from "./structure.ts";
import { mulberry32 } from "./generate.ts";

const STATIC: ElementCodes = { color: 0, shape: 0, posTri: 0, posRow: 0, posCol: 0, size: 0 };

describe("allocateFootprints", () => {
  it("gives every template disjoint footprints", () => {
    for (const { template, elements } of templates()) {
      const points = allocateFootprints({ elements }).flatMap(footprintPoints).map(([x, y]) => `${x},${y}`);
      expect(new Set(points).size, `template ${template}`).toBe(points.length);
    }
  });

  it("throws when the tables run out", () => {
    const vertical = { ...STATIC, posRow: 1 } as const;
    expect(() => allocateFootprints({ elements: [vertical, vertical, vertical] })).toThrow(/no vertical/);
    const mover = { ...STATIC, posRow: 1, posCol: 1 } as const;
    expect(() => allocateFootprints({ elements: [mover, mover] })).toThrow(/two directions/);
  });

  it("throws when footprints overlap", () => {
    // The 2D block covers x = 0, where the second vertical track runs.
    const mover = { ...STATIC, posRow: 1, posCol: 1 } as const;
    const vertical = { ...STATIC, posRow: 2 } as const;
    expect(() => allocateFootprints({ elements: [mover, vertical, vertical] })).toThrow(/overlaps/);
  });
});

describe("structure", () => {
  it("builds the value grids of each code", () => {
    const rand = mulberry32(1);
    expect(new Set(valueGrid(0, rand))).toEqual(new Set([0]));
    const across = valueGrid(1, rand, "across");
    expect([across[0], across[3], across[6]]).toEqual([across[0], across[0], across[0]]);
    expect(new Set(across.slice(0, 3)).size).toBe(3);
    const down = valueGrid(1, rand, "down");
    expect(new Set(down.slice(0, 3)).size).toBe(1);
    const latin = valueGrid(2, rand);
    for (const start of [0, 3, 6]) expect(new Set(latin.slice(start, start + 3)).size).toBe(3);
    for (const col of [0, 1, 2]) expect(new Set([latin[col], latin[col + 3], latin[col + 6]]).size).toBe(3);
  });

  it("refuses size changes with several elements or with movement", () => {
    const rand = mulberry32(2);
    const sized = { ...STATIC, size: 1 } as const;
    expect(() => buildElements({ elements: [sized, STATIC] }, rand)).toThrow(/size/);
    expect(() => buildElements({ elements: [{ ...sized, posRow: 1 }] }, rand)).toThrow(/size/);
    expect(() => buildElements({ elements: [{ ...STATIC, posTri: 1, posCol: 1 }] }, rand)).toThrow(/triangle/);
  });
});
