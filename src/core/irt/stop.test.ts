import { describe, expect, it } from "vitest";
import { shouldStop } from "./stop.ts";
import type { CatConfig } from "./types.ts";

const CFG: CatConfig = {
  quadrature: { min: -4, max: 4, points: 81 },
  selection: { topK: 3, maxSameRule: 2 },
  stopping: { minItems: 10, maxItems: 16, seTarget: 0.4 },
};

describe("stop", () => {
  it("rules", () => {
    for (let n = 0; n < 10; n++) {
      expect(shouldStop(n, 0.1, CFG)).toBe(false);
    }
    expect(shouldStop(16, 0.9, CFG)).toBe(true);
    expect(shouldStop(17, 0.9, CFG)).toBe(true);
    expect(shouldStop(10, 0.4, CFG)).toBe(true);
    expect(shouldStop(12, 0.39, CFG)).toBe(true);
    expect(shouldStop(10, 0.41, CFG)).toBe(false);
    expect(shouldStop(15, 0.5, CFG)).toBe(false);
  });
});
