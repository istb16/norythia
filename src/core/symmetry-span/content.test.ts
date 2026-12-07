import { describe, expect, it } from "vitest";
import { sspanShippedFiles } from "./testing.ts";
import { fnv1a64 } from "../irt/correction.ts";
import { rngFor } from "../irt/rng.ts";
import {
  drawPattern,
  drawSquares,
  MAX_PATTERN_DRAWS,
  mismatchedPairs,
  practiceCombined,
  practicePatterns,
  practiceSquares,
  serialScore,
  setSizesOf,
  trialContent,
  trialOrder,
  type Pattern,
} from "./content.ts";
import { patternAdmitsLeftHalf, type SspanModel } from "./schemas.ts";

const data = sspanShippedFiles();
const { model, items } = data;

/** A compact, stable form of a pattern for pinning. */
const patternKey = (p: Pattern) => `${p.symmetric ? "S" : "A"}${p.cells.map((c) => (c ? 1 : 0)).join("")}`;

describe("trial order", () => {
  it("follows the file's rule: the shipped order is fixed and the same for every seed", () => {
    expect(model.trialOrder).toBe("fixed");
    for (const seed of [1, 2, 12345]) expect(trialOrder(items, model, seed)).toEqual(model.fixedOrder);
  });

  it("blocked: each block holds every set size once, and the order depends on the seed alone", () => {
    const blocked: Pick<SspanModel, "trialOrder" | "fixedOrder" | "occurrencesPerSetSize"> = {
      trialOrder: "blocked",
      occurrencesPerSetSize: model.occurrencesPerSetSize,
    };
    const sizes = setSizesOf(items);
    const order = trialOrder(items, blocked, 7);
    expect(order).toHaveLength(sizes.length * model.occurrencesPerSetSize);
    for (let b = 0; b < model.occurrencesPerSetSize; b++) {
      expect([...order.slice(b * sizes.length, (b + 1) * sizes.length)].sort((x, y) => x - y)).toEqual(sizes);
    }
    expect(trialOrder(items, blocked, 7)).toEqual(order);
  });

  it("shuffled: every set size occurs occurrencesPerSetSize times", () => {
    const order = trialOrder(items, { trialOrder: "shuffled", occurrencesPerSetSize: model.occurrencesPerSetSize }, 9);
    for (const k of setSizesOf(items)) expect(order.filter((x) => x === k)).toHaveLength(model.occurrencesPerSetSize);
  });
});

describe("squares", () => {
  const cells = model.grid.rows * model.grid.cols;

  it("are distinct cells of the grid when the file says so", () => {
    expect(model.squaresDistinct).toBe(true);
    for (let seed = 0; seed < 200; seed++) {
      const squares = drawSquares(rngFor(seed, "t"), cells, 5, true);
      expect(new Set(squares).size).toBe(5);
      expect(squares.every((c) => Number.isInteger(c) && c >= 0 && c < cells)).toBe(true);
    }
  });

  it("may repeat when not distinct", () => {
    let repeated = false;
    for (let seed = 0; seed < 200 && !repeated; seed++) {
      const squares = drawSquares(rngFor(seed, "t"), cells, 5, false);
      repeated = new Set(squares).size < squares.length;
    }
    expect(repeated).toBe(true);
  });
});

describe("patterns", () => {
  const { pattern } = model;
  const half = pattern.size / 2;

  function leftHalf(p: Pattern) {
    let black = 0;
    let mixed = true;
    for (let r = 0; r < p.size; r++) {
      let row = 0;
      for (let c = 0; c < half; c++) if (p.cells[r * p.size + c]) row++;
      if (row === 0 || row === half) mixed = false;
      black += row;
    }
    return { black, mixed };
  }

  it("throws instead of redrawing forever when no left half can satisfy the constraints", () => {
    const rng = rngFor(1, "p");
    expect(() => drawPattern(rng, { ...pattern, size: 2, minBlackHalf: 0, maxBlackHalf: 2, asymPairs: [1] }, true)).toThrow(/admits no left half/);
    expect(() => drawPattern(rng, { ...pattern, minBlackHalf: 0, maxBlackHalf: pattern.size - 1 }, true)).toThrow(/admits no left half/);
    // Reversed bounds: each lies within size..size·(half − 1), yet no total is both ≥ 24 and ≤ 8.
    const reversed = { ...pattern, size: 8, minBlackHalf: 24, maxBlackHalf: 8 };
    expect(patternAdmitsLeftHalf(reversed)).toBe(false);
    expect(() => drawPattern(rng, reversed, true)).toThrow(/admits no left half/);
  });

  it("returns on the tightest admissible bounds: every row of the half holds exactly 1, or exactly half − 1, black cells", () => {
    const tight = [
      // size 4: size = size·(half − 1), so both edges at once.
      { ...pattern, size: 4, minBlackHalf: 4, maxBlackHalf: 4, blackProbability: 0.5, asymPairs: [1] },
      { ...pattern, size: 8, minBlackHalf: 8, maxBlackHalf: 8, blackProbability: 0.25 },
      { ...pattern, size: 8, minBlackHalf: 24, maxBlackHalf: 24, blackProbability: 0.75 },
    ];
    for (const p of tight) {
      expect(patternAdmitsLeftHalf(p)).toBe(true);
      const perRow = p.minBlackHalf / p.size;
      for (let seed = 0; seed < 20; seed++) {
        const drawn = drawPattern(rngFor(seed, "tight"), p, true);
        for (let r = 0; r < p.size; r++) {
          expect(drawn.cells.slice(r * p.size, r * p.size + p.size / 2).filter(Boolean)).toHaveLength(perRow);
        }
      }
    }
  });

  it("gives up after MAX_PATTERN_DRAWS draws instead of freezing on an admissible but hopeless model", () => {
    let calls = 0;
    const base = rngFor(1, "hopeless");
    const counting = () => {
      calls++;
      return base();
    };
    const hopeless = { ...pattern, blackProbability: 1e-9 };
    expect(patternAdmitsLeftHalf(hopeless)).toBe(true);
    expect(() => drawPattern(counting, hopeless, true)).toThrow(new RegExp(`no acceptable left half in ${MAX_PATTERN_DRAWS} draws`));
    expect(calls).toBe(MAX_PATTERN_DRAWS * pattern.size * half);
  });

  it("the shipped model stays far below the draw limit", () => {
    let most = 0;
    for (let seed = 0; seed < 300; seed++) {
      let calls = 0;
      const base = rngFor(seed, "p");
      drawPattern(() => (calls++, base()), pattern, true);
      most = Math.max(most, calls / (pattern.size * half));
    }
    expect(most).toBeLessThan(MAX_PATTERN_DRAWS / 100);
  });

  it("symmetric ones mirror; asymmetric ones differ in one of asymPairs pairs; the left half keeps its bounds", () => {
    for (let seed = 0; seed < 300; seed++) {
      for (const symmetric of [true, false]) {
        const p = drawPattern(rngFor(seed, "p"), pattern, symmetric);
        expect(p.cells).toHaveLength(pattern.size * pattern.size);
        const { black, mixed } = leftHalf(p);
        expect(black).toBeGreaterThanOrEqual(pattern.minBlackHalf);
        expect(black).toBeLessThanOrEqual(pattern.maxBlackHalf);
        expect(mixed).toBe(true);
        const mismatched = mismatchedPairs(p);
        if (symmetric) expect(mismatched).toBe(0);
        else expect(pattern.asymPairs).toContain(mismatched);
      }
    }
  });

  it("are symmetric about symmetricShare of the time (binomial, 4 SD)", () => {
    const n = 4000;
    const patterns = practicePatterns(model, 31, n);
    const share = patterns.filter((p) => p.symmetric).length / n;
    const p = pattern.symmetricShare;
    expect(Math.abs(share - p)).toBeLessThan(4 * Math.sqrt((p * (1 - p)) / n));
  });
});

describe("trial content", () => {
  it("is reproduced from the seed, and each attempt and trial differs", () => {
    const sizes = trialOrder(items, model, 12345);
    const a = trialContent(model, 12345, 3, 0, sizes[3] ?? 0);
    expect(trialContent(model, 12345, 3, 0, sizes[3] ?? 0)).toEqual(a);
    expect(a.squares).toHaveLength(sizes[3] ?? 0);
    expect(a.patterns).toHaveLength(sizes[3] ?? 0);
    expect(trialContent(model, 12345, 3, 1, sizes[3] ?? 0)).not.toEqual(a);
    expect(trialContent(model, 12345, 4, 0, sizes[3] ?? 0)).not.toEqual(a);
    expect(trialContent(model, 12346, 3, 0, sizes[3] ?? 0)).not.toEqual(a);
  });

  it("pins what people see (a change must bump the data version)", () => {
    const sizes = trialOrder(items, model, 12345);
    const test = sizes.map((k, i) => {
      const c = trialContent(model, 12345, i, 0, k);
      return [c.squares, c.patterns.map(patternKey)];
    });
    const practice = [
      model.practice.squareSetSizes.map((k, i) => practiceSquares(model, 12345, i, k)),
      practicePatterns(model, 12345, model.practice.judgments).map(patternKey),
      Array.from({ length: model.practice.combinedTrials }, (_, i) => {
        const c = practiceCombined(model, 12345, i, model.practice.combinedSetSize);
        return [c.squares, c.patterns.map(patternKey)];
      }),
    ];
    expect(trialContent(model, 12345, 0, 0, sizes[0] ?? 0).squares).toMatchInlineSnapshot(`
      [
        2,
        11,
      ]
    `);
    expect(fnv1a64(JSON.stringify(test))).toMatchInlineSnapshot(`"2006c54100485b72"`);
    expect(fnv1a64(JSON.stringify(practice))).toMatchInlineSnapshot(`"0a9aca752029a99b"`);
  });
});

describe("serial scoring", () => {
  it("counts the positions recalled in place", () => {
    expect(serialScore([1, 2, 3], [1, 2, 3])).toBe(3);
    expect(serialScore([1, 2, 3], [2, 1, 3])).toBe(1);
    expect(serialScore([1, 2, 3], [3, 1, 2])).toBe(0);
  });

  it("gives nothing for a blank and does not shift later positions", () => {
    expect(serialScore([1, 2, 3], [-1, 2, 3])).toBe(2);
    expect(serialScore([1, 2, 3], [-1, 1, 2])).toBe(0);
    expect(serialScore([1, 2, 3], [-1, -1, -1])).toBe(0);
  });

  it("counts a repeated cell only where it is the target", () => {
    expect(serialScore([1, 2, 1], [1, 1, 1])).toBe(2);
  });
});
