import { describe, expect, it } from "vitest";
import { formOrder, type FormItem } from "./form.ts";

/** 64 items with distinct difficulties, listed out of order. */
const BANK: FormItem[] = Array.from({ length: 64 }, (_, i) => ({
  id: `t${String(i + 1).padStart(2, "0")}`,
  b: Math.round(((i * 37) % 64) * 0.07 * 1000) / 1000 - 2,
}));
const BLOCK = 8;

function difficulty(items: readonly FormItem[]): Map<string, number> {
  return new Map(items.map((item) => [item.id, item.b]));
}

/** The stratum index of each id: rank by `(b, id)` divided by the stratum size. */
function strata(items: readonly FormItem[], blockSize: number): Map<string, number> {
  const size = items.length / blockSize;
  const sorted = [...items].sort((x, y) => x.b - y.b || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
  return new Map(sorted.map((item, rank) => [item.id, Math.floor(rank / size)]));
}

describe("form", () => {
  it("order", () => {
    const b = difficulty(BANK);
    const stratumOf = strata(BANK, BLOCK);
    for (const seed of [0, 1, 12345, 0xffffffff]) {
      const form = formOrder(BANK, seed, BLOCK);
      expect([...form].sort()).toEqual(BANK.map((item) => item.id).sort());
      expect(formOrder(BANK, seed, BLOCK)).toEqual(form);

      const blockCount = BANK.length / BLOCK;
      for (let k = 0; k < blockCount; k++) {
        const block = form.slice(k * BLOCK, (k + 1) * BLOCK);
        // One item per stratum, in stratum order, so ascending in b.
        expect(block.map((id) => stratumOf.get(id))).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
        const bs = block.map((id) => b.get(id) ?? NaN);
        expect(bs).toEqual([...bs].sort((x, y) => x - y));
      }
    }
  });

  it("seeds vary", () => {
    const seeds = Array.from({ length: 50 }, (_, i) => i * 7919 + 1);
    const forms = seeds.map((seed) => formOrder(BANK, seed, BLOCK));
    const blockCount = BANK.length / BLOCK;

    for (let pos = 0; pos < BANK.length; pos++) {
      expect(new Set(forms.map((form) => form[pos])).size, `position ${pos}`).toBeGreaterThan(1);
    }
    for (const { id } of BANK) {
      const blocks = new Set(forms.map((form) => Math.floor(form.indexOf(id) / BLOCK)));
      expect(blocks.size, id).toBeGreaterThanOrEqual(4);
      for (const k of blocks) expect(k).toBeLessThan(blockCount);
    }
  });

  it("ties", () => {
    // Four items share each difficulty; the stratum cut must follow id order.
    const tied: FormItem[] = Array.from({ length: 16 }, (_, i) => ({
      id: `x${String(16 - i).padStart(2, "0")}`,
      b: Math.floor(i / 4) * 0.5,
    }));
    const stratumOf = strata(tied, 4);
    const reversed = [...tied].reverse();
    for (const seed of [3, 4, 5]) {
      const form = formOrder(tied, seed, 4);
      expect(formOrder(tied, seed, 4)).toEqual(form);
      // The input order does not matter.
      expect(formOrder(reversed, seed, 4)).toEqual(form);
      for (let k = 0; k < 4; k++) {
        expect(form.slice(k * 4, (k + 1) * 4).map((id) => stratumOf.get(id))).toEqual([0, 1, 2, 3]);
      }
    }
    // With b tied in pairs inside a stratum of two, ids decide the cut.
    const pairs: FormItem[] = [
      { id: "b", b: 0 },
      { id: "a", b: 0 },
      { id: "d", b: 0 },
      { id: "c", b: 0 },
    ];
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const form = formOrder(pairs, seed, 2);
      expect([form[0], form[2]].sort()).toEqual(["a", "b"]);
      expect([form[1], form[3]].sort()).toEqual(["c", "d"]);
    }
  });

  it("bad size", () => {
    expect(() => formOrder(BANK.slice(0, 63), 1, BLOCK)).toThrow(RangeError);
    expect(() => formOrder(BANK, 1, 0)).toThrow(RangeError);
    expect(() => formOrder(BANK, 1, 1.5)).toThrow(RangeError);
    expect(formOrder(BANK.slice(0, 56), 1, BLOCK)).toHaveLength(56);
  });
});
