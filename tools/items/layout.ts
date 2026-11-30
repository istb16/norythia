import type { ElementCodes, Structure } from "../../src/core/data/schemas.ts";

/** A lattice point (x, y), each 0..6; the centre is at 12.5·(1 + n). */
export type Point = readonly [x: number, y: number];
type Triple<T> = readonly [T, T, T];

/** The points an element may occupy over the matrix. */
export type Footprint =
  | { kind: "point"; at: Point }
  | { kind: "vertical"; x: number; ys: Triple<number> }
  | { kind: "horizontal"; y: number; xs: Triple<number> }
  | { kind: "block"; xs: Triple<number>; ys: Triple<number> }
  | { kind: "triangle"; points: Triple<Point> };

export function footprintPoints(footprint: Footprint): Point[] {
  switch (footprint.kind) {
    case "point":
      return [footprint.at];
    case "vertical":
      return footprint.ys.map((y): Point => [footprint.x, y]);
    case "horizontal":
      return footprint.xs.map((x): Point => [x, footprint.y]);
    case "block":
      return footprint.xs.flatMap((x) => footprint.ys.map((y): Point => [x, y]));
    case "triangle":
      return [...footprint.points];
  }
}

interface Tables {
  block: Footprint;
  vertical: readonly Footprint[];
  horizontal: readonly Footprint[];
  triangle: readonly Footprint[];
  points: readonly Point[];
}

/**
 * A single element sits on the odd coordinates (the centres of a 3×3 grid)
 * and may use the larger sizes.
 */
const SINGLE: Tables = {
  block: { kind: "block", xs: [1, 3, 5], ys: [1, 3, 5] },
  vertical: [{ kind: "vertical", x: 3, ys: [1, 3, 5] }],
  horizontal: [{ kind: "horizontal", y: 3, xs: [1, 3, 5] }],
  triangle: [
    {
      kind: "triangle",
      points: [
        [3, 1],
        [1, 5],
        [5, 5],
      ],
    },
  ],
  points: [[3, 3]],
};

/**
 * Several elements sit on the even coordinates (a 4×4 grid with the same
 * 25-unit pitch) at size `xs`. Tracks run along the edges like a pinwheel so
 * that all four are disjoint and none touches the 2D block.
 */
const MULTI: Tables = {
  block: { kind: "block", xs: [0, 2, 4], ys: [0, 2, 4] },
  vertical: [
    { kind: "vertical", x: 6, ys: [0, 2, 4] },
    { kind: "vertical", x: 0, ys: [2, 4, 6] },
  ],
  horizontal: [
    { kind: "horizontal", y: 6, xs: [2, 4, 6] },
    { kind: "horizontal", y: 0, xs: [0, 2, 4] },
  ],
  triangle: [
    {
      kind: "triangle",
      points: [
        [2, 0],
        [0, 4],
        [4, 4],
      ],
    },
    {
      kind: "triangle",
      points: [
        [6, 2],
        [4, 6],
        [6, 6],
      ],
    },
  ],
  points: [
    [2, 2],
    [4, 4],
    [4, 2],
    [2, 4],
    [0, 0],
    [6, 6],
    [6, 0],
    [0, 6],
    [0, 2],
    [6, 4],
    [4, 0],
    [2, 6],
    [0, 4],
    [6, 2],
    [2, 0],
    [4, 6],
  ],
};

type Kind = "block" | "vertical" | "horizontal" | "triangle" | "point";

function kindOf(codes: ElementCodes): Kind {
  if (codes.posTri !== 0) return "triangle";
  if (codes.posRow !== 0 && codes.posCol !== 0) return "block";
  if (codes.posRow !== 0) return "vertical";
  if (codes.posCol !== 0) return "horizontal";
  return "point";
}

const ORDER: readonly Kind[] = ["block", "vertical", "horizontal", "triangle", "point"];

const keyOf = ([x, y]: Point) => `${x},${y}`;

/**
 * Gives each element a footprint from the fixed tables, in a fixed order:
 * the 2D mover, then vertical and horizontal tracks, then triangles, then
 * static elements on the first free point. Throws when a footprint would
 * share a point with another one or a table runs out.
 */
export function allocateFootprints(structure: Structure): Footprint[] {
  const tables = structure.elements.length === 1 ? SINGLE : MULTI;
  const used = new Set<string>();
  const result: Footprint[] = [];
  const counters: Record<Kind, number> = { block: 0, vertical: 0, horizontal: 0, triangle: 0, point: 0 };

  const claim = (e: number, footprint: Footprint) => {
    for (const point of footprintPoints(footprint)) {
      const key = keyOf(point);
      if (used.has(key)) throw new Error(`element ${e + 1}: footprint overlaps at ${key}`);
      used.add(key);
    }
    result[e] = footprint;
  };

  for (const kind of ORDER) {
    structure.elements.forEach((codes, e) => {
      if (kindOf(codes) !== kind) return;
      const n = counters[kind];
      counters[kind] += 1;
      switch (kind) {
        case "block":
          if (n > 0) throw new Error("only one element can move in two directions");
          claim(e, tables.block);
          return;
        case "vertical":
        case "horizontal":
        case "triangle": {
          const footprint = tables[kind][n];
          if (!footprint) throw new Error(`element ${e + 1}: no ${kind} footprint left`);
          claim(e, footprint);
          return;
        }
        case "point": {
          const at = tables.points.find((p) => !used.has(keyOf(p)));
          if (!at) throw new Error(`element ${e + 1}: no free point left`);
          claim(e, { kind: "point", at });
          return;
        }
      }
    });
  }
  return result;
}
