import { FILLS, SHAPES, type Cell, type DistractorType } from "../../../src/core/data/schemas.ts";
import { arrangeOptions, type Change } from "../distractors.ts";
import type { Point } from "../layout.ts";
import { MATRIX_CELLS, colOf, rowOf, shuffle, valueGrid, type Fill, type Shape } from "../structure.ts";
import type { GroupRule, GroupValue } from "./specs.ts";

/** The nine places of a cell in reading order, as lattice points of size-`xs` figures. */
export const PLACES: readonly Point[] = [0, 3, 6].flatMap((y) => [0, 3, 6].map((x): Point => [x, y]));

/** The places of 1 to 6 figures, laid out like the faces of a die. */
const DIE: readonly (readonly number[])[] = [[4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
export const MAX_COUNT = DIE.length;

const placeKey = (i: number): `p${number}` => `p${i}`;
const INDICES = PLACES.map((_, i) => i);

type Places = ReadonlySet<number>;

function dieFace(count: number): Places {
  const face = DIE[count - 1];
  if (!face) throw new Error(`no layout for ${count} figures`);
  return new Set(face);
}

function flags(places: Places): Record<`p${number}`, boolean> {
  return Object.fromEntries(INDICES.map((i) => [placeKey(i), places.has(i)]));
}

export function toGroupValue(shape: Shape, fill: Fill, places: Places): GroupValue {
  return { shape, fill, ...flags(places) } as GroupValue;
}

export function placesOf(value: GroupValue): number[] {
  return INDICES.filter((i) => value[placeKey(i)]);
}

type Combine = (a: boolean, b: boolean) => boolean;
const COMBINE: Record<"union" | "difference" | "intersection" | "xor", Combine> = {
  union: (a, b) => a || b,
  difference: (a, b) => a && !b,
  intersection: (a, b) => a && b,
  xor: (a, b) => a !== b,
};

const combine = (op: Combine, a: Places, b: Places): Places => new Set(INDICES.filter((i) => op(a.has(i), b.has(i))));

function randomPlaces(size: number, from: readonly number[], rand: () => number): Places {
  return new Set(shuffle(from, rand).slice(0, size));
}

const between = (lo: number, hi: number, rand: () => number) => lo + Math.floor(rand() * (hi - lo + 1));

/**
 * The places of the 9 cells of a combination item. Union, intersection and
 * xor hold along the columns too. In a difference item the second cell only
 * takes away figures that the first one has, and only the rows hold.
 */
function combinedPlaces(kind: keyof typeof COMBINE, rand: () => number): Places[] {
  const op = COMBINE[kind];
  const row = (a: Places, b: Places) => [a, b, combine(op, a, b)];
  if (kind === "difference") {
    return [0, 1, 2].flatMap(() => {
      const a = randomPlaces(between(4, 6, rand), INDICES, rand);
      return row(a, randomPlaces(between(1, 3, rand), [...a], rand));
    });
  }
  const size = () => (kind === "intersection" ? between(5, 7, rand) : between(1, 3, rand));
  const [a, b, c, d] = [0, 1, 2, 3].map(() => randomPlaces(size(), INDICES, rand)) as [Places, Places, Places, Places];
  return [...row(a, b), ...row(c, d), ...row(combine(op, a, c), combine(op, b, d))];
}

/**
 * Whether a combination item shows what it needs to: nine different cells of
 * 1 to 7 figures, a third row in which some place is filled in both of the
 * first two cells (where union and xor part), and an answer of 2 to 6 figures.
 */
function showsCombination(cells: readonly Places[]): boolean {
  const keys = new Set(cells.map((c) => INDICES.filter((i) => c.has(i)).join()));
  const [a, b, answer] = cells.slice(6) as [Places, Places, Places];
  return (
    keys.size === MATRIX_CELLS &&
    cells.every((c) => c.size >= 1 && c.size <= 7) &&
    INDICES.some((i) => a.has(i) && b.has(i)) &&
    answer.size >= 2 &&
    answer.size <= 6
  );
}

export interface Group {
  rule: GroupRule;
  /** The values of the 9 cells; index 8 is the answer. */
  cells: GroupValue[];
  /** The three shapes of a changing shape. */
  shapes: readonly Shape[];
  /** The numbers of figures a `count` or `progression` distractor may show. */
  counts: readonly number[];
}

/** Draws the 9 cells of a group item, or null when this draw does not show its rule. */
export function buildGroup(rule: GroupRule, rand: () => number): Group | null {
  const shapes = shuffle(SHAPES, rand).slice(0, 3);
  const fills = shuffle(FILLS, rand);
  const shapeAt = valueGrid(rule.shape, rand);
  const fillAt = valueGrid(rule.color, rand);

  let places: Places[];
  let counts: number[] = [];
  switch (rule.kind) {
    case "count": {
      const at = valueGrid(rule.count, rand);
      const first = between(1, 3, rand);
      counts = [first, first + 1, first + 2];
      places = at.map((k) => dieFace(first + k));
      break;
    }
    case "progression": {
      counts = [3, 4, 5, 6];
      places = Array.from({ length: MATRIX_CELLS }, (_, c) => dieFace(1 + rowOf(c) + colOf(c)));
      break;
    }
    default:
      places = combinedPlaces(rule.kind, rand);
      if (!showsCombination(places)) return null;
  }
  const cells = places.map((p, c) => toGroupValue(shapes[shapeAt[c] as number] as Shape, fills[fillAt[c] as number] as Fill, p));
  return { rule, cells, shapes, counts };
}

/** Changes that leave at least one figure, in the order distractors use them. */
function groupChanges({ rule, cells, shapes, counts }: Group, rand: () => number): Change<GroupValue>[] {
  const target = cells[MATRIX_CELLS - 1] as GroupValue;
  const change = (alternatives: Array<Partial<GroupValue>>): Change<GroupValue> => ({ element: 0, alternatives });

  const placeChanges: Change<GroupValue>[] = [];
  if (counts.length > 0) {
    const now = placesOf(target).length;
    placeChanges.push(change(counts.filter((k) => k !== now).map((k) => flags(dieFace(k)))));
  } else {
    // First a place where taking the row for another combination goes wrong,
    // then the other places the row uses.
    const [a, b] = [cells[6] as GroupValue, cells[7] as GroupValue];
    const inA = (i: number) => a[placeKey(i)] === true;
    const inB = (i: number) => b[placeKey(i)] === true;
    const decisive = (i: number) => (rule.kind === "intersection" ? inA(i) !== inB(i) : inA(i) && inB(i));
    const used = shuffle(INDICES.filter((i) => inA(i) || inB(i)), rand);
    for (const i of [...used.filter(decisive), ...used.filter((i) => !decisive(i))]) {
      placeChanges.push(change([{ [placeKey(i)]: !target[placeKey(i)] }]));
    }
  }

  const color = change(FILLS.filter((f) => f !== target.fill).map((fill) => ({ fill })));
  const shape = change((rule.shape === 0 ? SHAPES : shapes).filter((s) => s !== target.shape).map((s) => ({ shape: s })));
  const attributes = [
    { governed: rule.color !== 0, change: color },
    { governed: rule.shape !== 0, change: shape },
  ];
  const [first, ...rest] = placeChanges;
  return [
    first as Change<GroupValue>,
    ...attributes.filter((x) => x.governed).map((x) => x.change),
    ...rest,
    ...shuffle(attributes.filter((x) => !x.governed), rand).map((x) => x.change),
  ];
}

export function groupOptions(type: DistractorType, answerIndex: number, group: Group, rand: () => number): GroupValue[] {
  const target = group.cells[MATRIX_CELLS - 1] as GroupValue;
  return arrangeOptions(type, answerIndex, [target], groupChanges(group, rand), rand).map(([value]) => value as GroupValue);
}

export function groupLayers(value: GroupValue, toneOf: (fill: Fill) => Cell["layers"][number]["tone"]): Cell {
  return {
    layers: placesOf(value).map((i) => {
      const [x, y] = PLACES[i] as Point;
      return { shape: value.shape, size: "xs", fill: value.fill, tone: toneOf(value.fill), x, y };
    }),
  };
}
