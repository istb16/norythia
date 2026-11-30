import { SEGMENT_COUNT, SIZES } from "../../src/core/data/schemas.ts";
import type { BaseFigure, DistributionRule, OverlayRule, ProgressionRule } from "./specs.ts";

/** One position of the 3×3 grid while rules are applied. */
export interface GridCell {
  figure?: BaseFigure;
  segments?: number[];
}

/** Row-major 3×3 grid; index 8 is the missing bottom-right cell. */
export type Grid = GridCell[];

export const COUNT_VALUES = [1, 2, 3, 4] as const;
export const ROTATION_STEP = 45;

export function emptyGrid(base: BaseFigure | undefined): Grid {
  return Array.from({ length: 9 }, () => (base ? { figure: { ...base } } : {}));
}

function rowCol(index: number): [row: number, col: number] {
  return [Math.floor(index / 3), index % 3];
}

function withFigure(cell: GridCell, update: Partial<BaseFigure>): GridCell {
  if (!cell.figure) {
    throw new Error("rule needs a base figure");
  }
  return { ...cell, figure: { ...cell.figure, ...update } };
}

export function applyProgression(grid: Grid, rule: ProgressionRule): Grid {
  return grid.map((cell, index) => {
    const [row, col] = rowCol(index);
    const step = (rule.offsets[row] ?? 0) + col * rule.step;
    switch (rule.attr) {
      case "count": {
        const count = COUNT_VALUES[step];
        if (count === undefined) throw new Error(`count step ${step} out of range`);
        return withFigure(cell, { count });
      }
      case "size": {
        const size = SIZES[step];
        if (size === undefined) throw new Error(`size step ${step} out of range`);
        return withFigure(cell, { size });
      }
      case "rotation": {
        const base = cell.figure?.rotation ?? 0;
        return withFigure(cell, { rotation: (base + step * ROTATION_STEP) % 360 });
      }
    }
  });
}

export function applyDistribution(grid: Grid, rule: DistributionRule): Grid {
  return grid.map((cell, index) => {
    const [row, col] = rowCol(index);
    const k = (col + row * rule.shift) % 3;
    return rule.attr === "shape"
      ? withFigure(cell, { shape: rule.values[k] })
      : withFigure(cell, { fill: rule.values[k] });
  });
}

export function combineSegments(op: OverlayRule["op"], a: readonly number[], b: readonly number[]): number[] {
  const inA = new Set(a);
  const inB = new Set(b);
  const result: number[] = [];
  for (let s = 0; s < SEGMENT_COUNT; s += 1) {
    const x = inA.has(s);
    const y = inB.has(s);
    if (op === "or" ? x || y : op === "and" ? x && y : x !== y) {
      result.push(s);
    }
  }
  return result;
}

function randomSegments(rand: () => number): number[] {
  const picked: number[] = [];
  for (let s = 0; s < SEGMENT_COUNT; s += 1) {
    if (rand() < 0.5) picked.push(s);
  }
  return picked;
}

function sameSet(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((s, i) => s === b[i]);
}

/** Picks the first two cells of every row at random and derives the third with the operator. */
export function applyOverlay(grid: Grid, rule: OverlayRule, rand: () => number): Grid {
  const next = grid.map((cell) => ({ ...cell }));
  const used: number[][] = [];
  for (let row = 0; row < 3; row += 1) {
    for (let attempt = 0; ; attempt += 1) {
      if (attempt > 1000) throw new Error("could not find segment sets");
      const a = randomSegments(rand);
      const b = randomSegments(rand);
      const c = combineSegments(rule.op, a, b);
      const sizes = [a.length, b.length];
      if (sizes.some((n) => n < 2 || n > 5)) continue;
      if (c.length === 0 || sameSet(a, b) || sameSet(c, a) || sameSet(c, b)) continue;
      if (used.some((u) => sameSet(u, c))) continue;
      used.push(c);
      [a, b, c].forEach((segments, col) => {
        const target = next[row * 3 + col];
        if (target) target.segments = segments;
      });
      break;
    }
  }
  return next;
}
