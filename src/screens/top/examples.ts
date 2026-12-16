import type { Cell, FigureLayer } from "../../core/data/schemas.ts";

/**
 * The top page's example figures (#19). Each is made for the explanation
 * only: none is a test or practice item, figure or symbol, so showing it
 * gives nothing away (`examples.test.ts` checks this against the shipped
 * files). Numbers that describe the measurement itself come from the data.
 */

const layer = (shape: FigureLayer["shape"], size: FigureLayer["size"]): Cell => ({
  layers: [{ shape, size, fill: "outline", tone: "ink", x: 3, y: 3 }],
});

const ROW_SHAPES = ["circle", "square", "triangle"] as const;
const COLUMN_SIZES = ["s", "m", "l"] as const;

/**
 * The figural reasoning example: along each row the shape changes (circle,
 * square, triangle); down each column the size grows. The bottom-right cell
 * is the large triangle.
 */
export const MATRIX_EXAMPLE: {
  readonly cells: readonly Cell[];
  readonly options: readonly Cell[];
  readonly answer: number;
} = {
  cells: COLUMN_SIZES.flatMap((size) => ROW_SHAPES.map((shape) => layer(shape, size))).slice(0, 8),
  options: [layer("triangle", "m"), layer("square", "l"), layer("triangle", "l"), layer("circle", "l")],
  answer: 2,
};

/** The mental rotation example: a figure of eight cubes (the task's figures have more). */
export const ROTATION_EXAMPLE: {
  readonly cubes: readonly (readonly [number, number, number])[];
  readonly target: number;
  readonly turned: number;
  readonly mirrored: number;
} = {
  cubes: [
    [0, 0, 0],
    [1, 0, 0],
    [2, 0, 0],
    [2, 1, 0],
    [2, 2, 0],
    [2, 2, 1],
    [2, 2, 2],
    [1, 2, 2],
  ],
  target: 60,
  turned: 200,
  mirrored: 250,
};

/** The symbol coding example: three symbols of three strokes (the task's have four) and their digits. */
export const CODING_EXAMPLE: {
  readonly key: readonly { readonly digit: number; readonly segments: readonly (readonly [number, number, number, number])[] }[];
  readonly asked: number;
} = {
  key: [
    {
      digit: 1,
      segments: [
        [0, 0, 1, 0],
        [1, 0, 2, 0],
        [1, 0, 1, 1],
      ],
    },
    {
      digit: 2,
      segments: [
        [0, 2, 1, 1],
        [1, 1, 2, 2],
        [1, 0, 1, 1],
      ],
    },
    {
      digit: 3,
      segments: [
        [0, 0, 0, 1],
        [0, 1, 0, 2],
        [0, 2, 1, 2],
      ],
    },
  ],
  asked: 1,
};

/**
 * The vocabulary example: an easy English word and four options, none of
 * them a test or practice word or option.
 */
export const VOCAB_EXAMPLE: { readonly target: string; readonly options: readonly string[]; readonly answer: number } = {
  target: "Rapid",
  options: ["Heavy", "Quick", "Bitter", "Silent"],
  answer: 1,
};

/**
 * A left-right symmetric black-and-white pattern of `size` × `size` for the
 * symmetry span example: a fixed left half mirrored onto the right.
 */
export function symmetricPattern(size: number): boolean[] {
  const half = Math.ceil(size / 2);
  const cells: boolean[] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const mx = x < half ? x : size - 1 - x;
      cells.push((mx * 3 + y * 5 + mx * y) % 7 < 3);
    }
  }
  return cells;
}

/** The two squares the symmetry span example asks to remember, in order (cell indices). */
export function spanSquares(rows: number, cols: number): readonly [number, number] {
  return [Math.min(rows * cols - 1, cols + 1), Math.min(rows * cols - 1, (rows - 1) * cols + cols - 2)];
}

/**
 * The EAP of the results sample (#19): a made-up value, not anyone's result.
 * The sample's interval and estimate come from it through the shipped
 * correction table and norms, as a result would.
 */
export const SAMPLE_EAP = 0.5;
