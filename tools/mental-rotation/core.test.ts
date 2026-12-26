import { describe, expect, it } from "vitest";
import { chooseFigures } from "../../src/core/mental-rotation/figures.ts";
import { allCubesVisible, ANGLES, mirrored, type Cube } from "../../src/core/mental-rotation/projection.ts";
import { MROT_REFERENCE_ID, MROT_SITTING_FIGURES } from "../../src/core/mental-rotation/schemas.ts";
import { BLOCK_IDS, BLOCK_MAX } from "../../src/core/mental-rotation/totals.ts";
import { buildFigures } from "./generate.ts";
import { DESIGN, GENERATOR, MARGIN, SCALE, SEEDS } from "./rule.ts";

/**
 * `src/core/mental-rotation/` holds its own copies of a few frozen constants
 * (it may not import `tools/`). These tests tie each copy to `rule.ts`.
 */
describe("the core's constants of the mental rotation task (#13)", () => {
  it("equal the frozen design", () => {
    expect([...BLOCK_IDS]).toEqual([...DESIGN.CONDITIONS]);
    expect(BLOCK_MAX).toBe(DESIGN.BLOCK_MAX);
    expect([...ANGLES]).toEqual([...DESIGN.ANGLES]);
    expect(MROT_REFERENCE_ID).toBe(SCALE.REFERENCE_ID);
    // The figure margin assumes this many figures in a sitting.
    expect(MROT_SITTING_FIGURES).toBe(MARGIN.OWN_FIGURES);
  });

  it("the figure file is drawn with the frozen generator constants and salt", () => {
    const spec = { cubes: GENERATOR.CUBES, arms: GENERATOR.ARMS, armMin: GENERATOR.ARM_MIN, armMax: GENERATOR.ARM_MAX, armSum: GENERATOR.ARM_SUM, count: GENERATOR.COUNT };
    const { file, enumerated } = buildFigures();
    const chosen = chooseFigures(enumerated.kept, spec, SEEDS.SEED, SEEDS.FIGURES);
    expect(file.figures.slice(0, GENERATOR.COUNT).map((f) => f.cubes)).toEqual(chosen.map((f) => f.cubes.map((c) => [...c])));
    // The added figures: no hidden cube, themselves or mirrored, at any angle.
    const added = file.figures.slice(GENERATOR.COUNT).map((f) => f.cubes as unknown as Cube[]);
    expect(added).toHaveLength(45);
    expect(added.every((c) => allCubesVisible(c, DESIGN.ANGLES) && allCubesVisible(mirrored(c), DESIGN.ANGLES))).toBe(true);
    expect(file.figures.every((f) => f.cubes.length === GENERATOR.CUBES)).toBe(true);
  }, 60_000);
});
