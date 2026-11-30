import {
  FILLS,
  SHAPES,
  type ElementCodes,
  type FigureLayer,
  type Structure,
} from "../../src/core/data/schemas.ts";
import { allocateFootprints, type Footprint, type Point } from "./layout.ts";

export type Shape = FigureLayer["shape"];
export type Size = FigureLayer["size"];
export type Fill = FigureLayer["fill"];

/**
 * Which index a code-1 value follows: `across` changes from left to right
 * within each row (it follows the column), `down` changes from top to bottom
 * within each column (it follows the row).
 */
export type Axis = "across" | "down";

/** Matrix cells in reading order; index 8 is the missing bottom-right cell. */
export const MATRIX_CELLS = 9;

export function rowOf(index: number): number {
  return Math.floor(index / 3);
}

export function colOf(index: number): number {
  return index % 3;
}

export function shuffle<T>(list: readonly T[], rand: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

export function pick<T>(list: readonly T[], rand: () => number): T {
  const value = list[Math.floor(rand() * list.length)];
  if (value === undefined) throw new Error("pick from an empty list");
  return value;
}

/**
 * Which of an attribute's three values (0..2) each of the 9 cells takes.
 * Code 0 is constant, code 1 is `perm[col]` or `perm[row]`, and code 2 is the
 * Latin square `perm[(row + s·col) mod 3]` with `s` 1 or 2.
 */
export function valueGrid(code: number, rand: () => number, axis?: Axis): number[] {
  if (code !== 0 && code !== 1 && code !== 2) throw new Error(`unknown code ${code}`);
  if (code === 0) return Array.from({ length: MATRIX_CELLS }, () => 0);
  const perm = shuffle([0, 1, 2], rand);
  const at = (k: number) => perm[k % 3] as number;
  if (code === 1) {
    const along = axis ?? (rand() < 0.5 ? "across" : "down");
    return Array.from({ length: MATRIX_CELLS }, (_, c) => at(along === "across" ? colOf(c) : rowOf(c)));
  }
  const s = rand() < 0.5 ? 1 : 2;
  return Array.from({ length: MATRIX_CELLS }, (_, c) => at(rowOf(c) + s * colOf(c)));
}

/** One element's attributes in one cell (a layer without the tone). */
export interface ElementValue {
  shape: Shape;
  size: Size;
  fill: Fill;
  x: number;
  y: number;
}

/** Values a distractor may swap in for each changeable attribute of an element. */
export interface ElementChoices {
  color: readonly Fill[];
  shape: readonly Shape[];
  size: readonly Size[];
}

export interface BuiltElement {
  codes: ElementCodes;
  footprint: Footprint;
  choices: ElementChoices;
  /** The element in each of the 9 cells. */
  cells: ElementValue[];
}

/** Fixed axes for code-1 attributes (practice items); others are seeded. */
export type AxisOverrides = ReadonlyArray<Partial<Record<keyof ElementCodes, Axis>>>;

const SINGLE_SIZES: readonly Size[] = ["s", "m", "l"];
/** A single element that moves keeps this size so it stays inside the cell. */
const MOVING_SIZE: Size = "m";
/** Every figure of a multi-element item. */
const MULTI_SIZE: Size = "xs";

export function moves(codes: ElementCodes): boolean {
  return codes.posTri !== 0 || codes.posRow !== 0 || codes.posCol !== 0;
}

function assertDrawable(structure: Structure): void {
  const single = structure.elements.length === 1;
  structure.elements.forEach((codes, i) => {
    if (codes.size !== 0 && (!single || moves(codes))) {
      throw new Error(`element ${i + 1}: size changes only for a single element that does not move`);
    }
    if (codes.posTri !== 0 && (codes.posRow !== 0 || codes.posCol !== 0)) {
      throw new Error(`element ${i + 1}: triangle moves cannot combine with row or column moves`);
    }
  });
}

/**
 * Builds every element of a structure over the 9 cells. Ungoverned
 * attributes get seeded values, and the base shapes of the elements differ.
 */
export function buildElements(
  structure: Structure,
  rand: () => number,
  axes: AxisOverrides = [],
): BuiltElement[] {
  assertDrawable(structure);
  const footprints = allocateFootprints(structure);
  const single = structure.elements.length === 1;
  const baseShapes = shuffle(SHAPES, rand);

  return structure.elements.map((codes, e) => {
    const axis = axes[e] ?? {};
    const footprint = footprints[e] as Footprint;
    const grid = (attr: keyof ElementCodes) => valueGrid(codes[attr], rand, axis[attr]);

    const fills: readonly Fill[] = codes.color === 0 ? [pick(FILLS, rand)] : shuffle(FILLS, rand);
    const shapes: readonly Shape[] =
      codes.shape === 0 ? [baseShapes[e] as Shape] : shuffle(SHAPES, rand).slice(0, 3);
    const sizes: readonly Size[] = !single
      ? [MULTI_SIZE]
      : codes.size !== 0
        ? shuffle(SINGLE_SIZES, rand)
        : moves(codes)
          ? [MOVING_SIZE]
          : [pick(SINGLE_SIZES, rand)];

    const fillAt = grid("color");
    const shapeAt = grid("shape");
    const sizeAt = grid("size");
    const position = positionGrid(footprint, codes, grid);

    const cells = Array.from({ length: MATRIX_CELLS }, (_, c): ElementValue => {
      const [x, y] = position[c] as Point;
      return {
        shape: shapes[shapeAt[c] as number] as Shape,
        size: sizes[sizeAt[c] as number] as Size,
        fill: fills[fillAt[c] as number] as Fill,
        x,
        y,
      };
    });

    const choices: ElementChoices = {
      color: FILLS,
      shape: codes.shape === 0 ? SHAPES : shapes,
      // Multi-element and moving figures keep one size for legibility.
      size: single && !moves(codes) ? SINGLE_SIZES : [],
    };
    return { codes, footprint, choices, cells };
  });
}

function positionGrid(
  footprint: Footprint,
  codes: ElementCodes,
  grid: (attr: keyof ElementCodes) => number[],
): Point[] {
  const cells = Array.from({ length: MATRIX_CELLS }, (_, c) => c);
  switch (footprint.kind) {
    case "point":
      return cells.map(() => footprint.at);
    case "triangle": {
      const at = grid("posTri");
      return cells.map((c) => footprint.points[at[c] as number] as Point);
    }
    case "vertical": {
      const at = grid("posRow");
      return cells.map((c) => [footprint.x, footprint.ys[at[c] as number] as number]);
    }
    case "horizontal": {
      const at = grid("posCol");
      return cells.map((c) => [footprint.xs[at[c] as number] as number, footprint.y]);
    }
    case "block": {
      if (codes.posRow === 0 || codes.posCol === 0) throw new Error("block needs both moves");
      const ys = grid("posRow");
      const xs = grid("posCol");
      return cells.map((c) => [footprint.xs[xs[c] as number] as number, footprint.ys[ys[c] as number] as number]);
    }
  }
}
