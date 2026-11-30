import { describe, expect, it } from "vitest";
import { mulberry32, rngFor, shuffled } from "./rng.ts";

describe("rng", () => {
  it("mulberry32", () => {
    const rng = mulberry32(42);
    expect([rng(), rng(), rng(), rng(), rng()]).toEqual([
      0.6011037519201636, 0.44829055899754167, 0.8524657934904099, 0.6697340414393693, 0.17481389874592423,
    ]);
    const values = Array.from({ length: 1000 }, mulberry32(7));
    expect(values.every((v) => v >= 0 && v < 1)).toBe(true);
  });

  it("rngFor is stateless and salt-sensitive", () => {
    const first = rngFor(42, 3);
    const again = rngFor(42, 3);
    expect([first(), first()]).toEqual([again(), again()]);
    expect(rngFor(42, 3)()).toBe(0.21504416223615408);
    expect(rngFor(42, 4)()).not.toBe(rngFor(42, 3)());
    expect(rngFor(43, 3)()).not.toBe(rngFor(42, 3)());
    expect(rngFor(42, "i01")()).not.toBe(rngFor(42, "i02")());
  });

  it("shuffled", () => {
    const input = [0, 1, 2, 3, 4, 5, 6, 7];
    const out = shuffled(input, rngFor(1, "i01"));
    expect(input).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect([...out].sort((x, y) => x - y)).toEqual(input);
    expect(shuffled(input, rngFor(1, "i01"))).toEqual(out);
  });
});
