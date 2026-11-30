import { FILLS, OPTION_COUNT, SEGMENT_COUNT, SHAPES, SIZES } from "../../src/core/data/schemas.ts";
import { COUNT_VALUES, ROTATION_STEP, combineSegments, type Grid, type GridCell } from "./rules.ts";
import type { BaseFigure, ItemSpec, Shape } from "./specs.ts";

type Attr = "count" | "rotation" | "size" | "shape" | "fill" | "segments";
type Mutation = (cell: GridCell) => GridCell | null;

/** Rotation period of each shape for rotations in multiples of 45°. */
const ROTATION_PERIOD: Record<Shape, number> = {
  circle: ROTATION_STEP,
  square: 90,
  cross: 90,
  triangle: 360,
  arrow: 360,
};

/**
 * Key of what a cell looks like without colour: tone is left out and
 * rotations that look the same are folded together.
 */
export function canonicalKey(cell: GridCell): string {
  const parts: string[] = [];
  if (cell.figure) {
    const { shape, count, rotation, size, fill } = cell.figure;
    parts.push(`${shape}/${count}/${rotation % ROTATION_PERIOD[shape]}/${size}/${fill}`);
  }
  if (cell.segments) {
    parts.push(`seg:${[...cell.segments].sort((a, b) => a - b).join(",")}`);
  }
  return parts.join("|");
}

function figureMutations(attr: Exclude<Attr, "segments">): Mutation[] {
  const set =
    (update: (f: BaseFigure) => Partial<BaseFigure> | null): Mutation =>
    (cell) => {
      if (!cell.figure) return null;
      const changed = update(cell.figure);
      return changed ? { ...cell, figure: { ...cell.figure, ...changed } } : null;
    };
  switch (attr) {
    case "count":
      return [-1, 1].map((d) =>
        set((f) => {
          const count = f.count + d;
          return (COUNT_VALUES as readonly number[]).includes(count) ? { count } : null;
        }),
      );
    case "rotation":
      return [-2, -1, 1, 2].map((d) =>
        set((f) => ({ rotation: (f.rotation + d * ROTATION_STEP + 360) % 360 })),
      );
    case "size":
      return SIZES.map((size) => set((f) => (f.size === size ? null : { size })));
    case "shape":
      return SHAPES.map((shape) => set((f) => (f.shape === shape ? null : { shape })));
    case "fill":
      return FILLS.map((fill) => set((f) => (f.fill === fill ? null : { fill })));
  }
}

function segmentMutations(grid: Grid, spec: ItemSpec): Mutation[] {
  const toggles: Mutation[] = Array.from({ length: SEGMENT_COUNT }, (_, s) => (cell) => {
    if (!cell.segments) return null;
    const segments = cell.segments.includes(s)
      ? cell.segments.filter((x) => x !== s)
      : [...cell.segments, s].sort((a, b) => a - b);
    return segments.length > 0 ? { ...cell, segments } : null;
  });
  // Plausible wrong answers: the other operators and the two inputs of the last row.
  const left = grid[6]?.segments ?? [];
  const middle = grid[7]?.segments ?? [];
  const ruled = spec.rules.find((r) => r.kind === "overlay");
  const alternatives = (["or", "and", "xor"] as const)
    .filter((op) => op !== ruled?.op)
    .map((op) => combineSegments(op, left, middle));
  const replacements: Mutation[] = [...alternatives, left, middle].map(
    (segments) => (cell) => (cell.segments && segments.length > 0 ? { ...cell, segments } : null),
  );
  return [...replacements, ...toggles];
}

function ruledAttrs(spec: ItemSpec): Attr[] {
  return spec.rules.map((r) => (r.kind === "overlay" ? "segments" : r.attr));
}

function shuffle<T>(list: T[], rand: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

/**
 * Builds the options: the answer plus seven distractors that each differ from
 * it in a way that is visible without colour. Distractors that break one of
 * the item's rules come first; others fill up the set when needed.
 */
export function makeOptions(
  answer: GridCell,
  grid: Grid,
  spec: ItemSpec,
  rand: () => number,
): { options: GridCell[]; answerIndex: number } {
  const ruled = ruledAttrs(spec);
  const mutationsFor = (attr: Attr): Mutation[] =>
    attr === "segments" ? segmentMutations(grid, spec) : figureMutations(attr);

  const figureAttrs: Attr[] = ["count", "size", "shape", "fill"];
  if (answer.figure && ROTATION_PERIOD[answer.figure.shape] === 360) {
    figureAttrs.push("rotation");
  }
  const unruled = answer.figure ? figureAttrs.filter((a) => !ruled.includes(a)) : [];

  const singles = shuffle(ruled.flatMap(mutationsFor), rand);
  const others = shuffle(unruled.flatMap(mutationsFor), rand);
  const doubles = shuffle(
    ruled.flatMap((first, i) =>
      ruled.slice(i + 1).flatMap((second) =>
        mutationsFor(first).flatMap((m1) =>
          mutationsFor(second).map((m2): Mutation => (cell) => {
            const once = m1(cell);
            return once ? m2(once) : null;
          }),
        ),
      ),
    ),
    rand,
  );

  const seen = new Set([canonicalKey(answer)]);
  const distractors: GridCell[] = [];
  for (const mutate of [...singles, ...doubles, ...others]) {
    if (distractors.length === OPTION_COUNT - 1) break;
    const candidate = mutate(answer);
    if (!candidate) continue;
    const key = canonicalKey(candidate);
    if (seen.has(key)) continue;
    seen.add(key);
    distractors.push(candidate);
  }
  if (distractors.length < OPTION_COUNT - 1) {
    throw new Error(`${spec.id}: only ${distractors.length} distinct distractors`);
  }

  const answerIndex = Math.floor(rand() * OPTION_COUNT);
  const options = [...distractors];
  options.splice(answerIndex, 0, answer);
  return { options, answerIndex };
}
