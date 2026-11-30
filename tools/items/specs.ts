import type { FigureLayer } from "../../src/core/data/schemas.ts";

export type Shape = FigureLayer["shape"];
export type Size = FigureLayer["size"];
export type Fill = FigureLayer["fill"];

/** Row-wise progression: value(r, c) = values[offsets[r] + c * step]. Rotation wraps. */
export interface ProgressionRule {
  kind: "progression";
  attr: "count" | "rotation" | "size";
  step: number;
  offsets: [number, number, number];
}

/** Three values, each once per row and column: value(r, c) = values[(c + r * shift) % 3]. */
export type DistributionRule =
  | { kind: "distribution"; attr: "shape"; values: [Shape, Shape, Shape]; shift: 1 | 2 }
  | { kind: "distribution"; attr: "fill"; values: [Fill, Fill, Fill]; shift: 1 | 2 };

/** Line segments: the third cell of each row is first <op> second. */
export interface OverlayRule {
  kind: "overlay";
  op: "xor" | "and" | "or";
}

export type RuleSpec = ProgressionRule | DistributionRule | OverlayRule;

export interface BaseFigure {
  shape: Shape;
  count: number;
  rotation: number;
  size: Size;
  fill: Fill;
}

export interface ItemSpec {
  id: string;
  /** Seed for segment sets, distractor choice and option order. */
  seed: number;
  /** Starting figure; omitted for overlay-only items. */
  base?: BaseFigure;
  /** The first rule is the item's primary rule. */
  rules: RuleSpec[];
}

export interface PracticeSpec extends ItemSpec {
  explainKey: string;
}

const ROW: [number, number, number] = [0, 0, 0];

export const ITEM_SPECS: ItemSpec[] = [
  // One rule
  {
    id: "i01",
    seed: 101,
    base: { shape: "square", count: 1, rotation: 0, size: "m", fill: "outline" },
    rules: [{ kind: "progression", attr: "count", step: 1, offsets: ROW }],
  },
  {
    id: "i02",
    seed: 102,
    base: { shape: "circle", count: 1, rotation: 0, size: "s", fill: "solid" },
    rules: [{ kind: "progression", attr: "size", step: 1, offsets: ROW }],
  },
  {
    id: "i03",
    seed: 103,
    base: { shape: "circle", count: 1, rotation: 0, size: "m", fill: "outline" },
    rules: [{ kind: "distribution", attr: "shape", values: ["circle", "square", "triangle"], shift: 1 }],
  },
  {
    id: "i04",
    seed: 104,
    base: { shape: "square", count: 1, rotation: 0, size: "m", fill: "outline" },
    rules: [{ kind: "distribution", attr: "fill", values: ["outline", "hatch", "solid"], shift: 1 }],
  },
  {
    id: "i05",
    seed: 105,
    base: { shape: "arrow", count: 1, rotation: 0, size: "m", fill: "solid" },
    rules: [{ kind: "progression", attr: "rotation", step: 1, offsets: [0, 2, 4] }],
  },
  {
    id: "i06",
    seed: 106,
    rules: [{ kind: "overlay", op: "or" }],
  },
  {
    id: "i07",
    seed: 107,
    base: { shape: "triangle", count: 1, rotation: 0, size: "s", fill: "hatch" },
    rules: [{ kind: "progression", attr: "count", step: 1, offsets: [0, 1, 0] }],
  },
  {
    id: "i08",
    seed: 108,
    base: { shape: "cross", count: 1, rotation: 0, size: "m", fill: "solid" },
    rules: [{ kind: "distribution", attr: "shape", values: ["cross", "circle", "arrow"], shift: 2 }],
  },
  {
    id: "i09",
    seed: 109,
    rules: [{ kind: "overlay", op: "and" }],
  },
  {
    id: "i10",
    seed: 110,
    rules: [{ kind: "overlay", op: "xor" }],
  },
  // Two rules
  {
    id: "i11",
    seed: 111,
    base: { shape: "circle", count: 1, rotation: 0, size: "s", fill: "outline" },
    rules: [
      { kind: "progression", attr: "count", step: 1, offsets: [0, 1, 0] },
      { kind: "distribution", attr: "shape", values: ["circle", "square", "triangle"], shift: 2 },
    ],
  },
  {
    id: "i12",
    seed: 112,
    base: { shape: "square", count: 1, rotation: 0, size: "s", fill: "outline" },
    rules: [
      { kind: "progression", attr: "size", step: 1, offsets: ROW },
      { kind: "distribution", attr: "fill", values: ["outline", "hatch", "solid"], shift: 2 },
    ],
  },
  {
    id: "i13",
    seed: 113,
    base: { shape: "arrow", count: 1, rotation: 0, size: "m", fill: "outline" },
    rules: [
      { kind: "progression", attr: "rotation", step: 2, offsets: [0, 1, 3] },
      { kind: "distribution", attr: "fill", values: ["solid", "outline", "hatch"], shift: 1 },
    ],
  },
  {
    id: "i14",
    seed: 114,
    base: { shape: "circle", count: 1, rotation: 0, size: "m", fill: "outline" },
    rules: [
      { kind: "distribution", attr: "shape", values: ["triangle", "cross", "square"], shift: 1 },
      { kind: "distribution", attr: "fill", values: ["hatch", "solid", "outline"], shift: 2 },
    ],
  },
  {
    id: "i15",
    seed: 115,
    base: { shape: "triangle", count: 1, rotation: 0, size: "s", fill: "outline" },
    rules: [
      { kind: "progression", attr: "count", step: 1, offsets: [1, 0, 1] },
      { kind: "distribution", attr: "fill", values: ["outline", "solid", "hatch"], shift: 1 },
    ],
  },
  {
    id: "i16",
    seed: 116,
    base: { shape: "circle", count: 1, rotation: 0, size: "s", fill: "solid" },
    rules: [
      { kind: "overlay", op: "or" },
      { kind: "distribution", attr: "shape", values: ["circle", "square", "triangle"], shift: 1 },
    ],
  },
  {
    id: "i17",
    seed: 117,
    base: { shape: "square", count: 1, rotation: 0, size: "s", fill: "outline" },
    rules: [
      { kind: "overlay", op: "xor" },
      { kind: "distribution", attr: "fill", values: ["outline", "hatch", "solid"], shift: 2 },
    ],
  },
  {
    id: "i18",
    seed: 118,
    base: { shape: "circle", count: 1, rotation: 0, size: "s", fill: "hatch" },
    rules: [
      { kind: "progression", attr: "size", step: 1, offsets: ROW },
      { kind: "distribution", attr: "shape", values: ["square", "circle", "cross"], shift: 1 },
    ],
  },
  {
    id: "i19",
    seed: 119,
    base: { shape: "triangle", count: 1, rotation: 0, size: "s", fill: "solid" },
    rules: [
      { kind: "progression", attr: "rotation", step: 1, offsets: [0, 3, 6] },
      { kind: "progression", attr: "count", step: 1, offsets: [0, 1, 0] },
    ],
  },
  // Three rules
  {
    id: "i20",
    seed: 120,
    base: { shape: "circle", count: 1, rotation: 0, size: "s", fill: "outline" },
    rules: [
      { kind: "progression", attr: "count", step: 1, offsets: [1, 0, 1] },
      { kind: "distribution", attr: "shape", values: ["square", "triangle", "circle"], shift: 2 },
      { kind: "distribution", attr: "fill", values: ["outline", "hatch", "solid"], shift: 1 },
    ],
  },
  {
    id: "i21",
    seed: 121,
    base: { shape: "circle", count: 1, rotation: 0, size: "s", fill: "outline" },
    rules: [
      { kind: "progression", attr: "size", step: 1, offsets: ROW },
      { kind: "distribution", attr: "shape", values: ["cross", "triangle", "circle"], shift: 1 },
      { kind: "distribution", attr: "fill", values: ["solid", "outline", "hatch"], shift: 2 },
    ],
  },
  {
    id: "i22",
    seed: 122,
    base: { shape: "arrow", count: 1, rotation: 0, size: "s", fill: "outline" },
    rules: [
      { kind: "progression", attr: "rotation", step: 1, offsets: [2, 0, 5] },
      { kind: "progression", attr: "count", step: 1, offsets: [0, 1, 0] },
      { kind: "distribution", attr: "fill", values: ["hatch", "outline", "solid"], shift: 1 },
    ],
  },
  {
    id: "i23",
    seed: 123,
    base: { shape: "square", count: 1, rotation: 0, size: "s", fill: "outline" },
    rules: [
      { kind: "overlay", op: "and" },
      { kind: "progression", attr: "count", step: 1, offsets: [0, 1, 0] },
      { kind: "distribution", attr: "fill", values: ["outline", "solid", "hatch"], shift: 2 },
    ],
  },
  {
    id: "i24",
    seed: 124,
    base: { shape: "circle", count: 1, rotation: 0, size: "s", fill: "outline" },
    rules: [
      { kind: "overlay", op: "xor" },
      { kind: "distribution", attr: "shape", values: ["triangle", "circle", "square"], shift: 2 },
      { kind: "distribution", attr: "fill", values: ["solid", "hatch", "outline"], shift: 1 },
    ],
  },
];

export const PRACTICE_SPECS: PracticeSpec[] = [
  {
    id: "p1",
    seed: 901,
    explainKey: "practice.explain.p1",
    base: { shape: "circle", count: 1, rotation: 0, size: "m", fill: "outline" },
    rules: [{ kind: "progression", attr: "count", step: 1, offsets: ROW }],
  },
  {
    id: "p2",
    seed: 902,
    explainKey: "practice.explain.p2",
    base: { shape: "square", count: 1, rotation: 0, size: "m", fill: "solid" },
    rules: [{ kind: "distribution", attr: "shape", values: ["square", "triangle", "circle"], shift: 1 }],
  },
];
