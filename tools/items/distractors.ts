import { OPTION_COUNT, type DistractorType } from "../../src/core/data/schemas.ts";
import { footprintPoints, type Point } from "./layout.ts";
import { shuffle, type BuiltElement, type ElementValue } from "./structure.ts";

/** The values of every element in one cell or option, element by element. */
export type Figure = ElementValue[];

export type ChangeAttr = "color" | "shape" | "size" | "posRow" | "posCol" | "posTri";

/** A part of a figure (by default an element) and the values a distractor may put in its place. */
export interface Change<V extends object = ElementValue> {
  element: number;
  alternatives: ReadonlyArray<Partial<V>>;
}

/** An (element, attribute) pair a distractor may change, with its replacement values. */
export interface Pair extends Change {
  attr: ChangeAttr;
  /** The attribute follows a rule (code 1 or 2). */
  governed: boolean;
}

const samePoint = (p: Point, x: number, y: number) => p[0] === x && p[1] === y;

/** Every pair the target can change, governed ones first, each group shuffled. */
export function changePairs(elements: readonly BuiltElement[], target: Figure, rand: () => number): Pair[] {
  const pairs: Pair[] = [];
  elements.forEach((element, e) => {
    const now = target[e];
    if (!now) throw new Error(`element ${e + 1} missing from the target`);
    const { codes, choices, footprint } = element;
    const add = (attr: ChangeAttr, alternatives: Array<Partial<ElementValue>>) => {
      if (alternatives.length > 0) pairs.push({ element: e, attr, governed: codes[attr] !== 0, alternatives });
    };
    add("color", choices.color.filter((f) => f !== now.fill).map((fill) => ({ fill })));
    add("shape", choices.shape.filter((s) => s !== now.shape).map((shape) => ({ shape })));
    add("size", choices.size.filter((s) => s !== now.size).map((size) => ({ size })));
    // Positions stay inside the element's own footprint, so figures never collide.
    switch (footprint.kind) {
      case "vertical":
        add("posRow", footprint.ys.filter((y) => y !== now.y).map((y) => ({ y })));
        break;
      case "horizontal":
        add("posCol", footprint.xs.filter((x) => x !== now.x).map((x) => ({ x })));
        break;
      case "block":
        add("posRow", footprint.ys.filter((y) => y !== now.y).map((y) => ({ y })));
        add("posCol", footprint.xs.filter((x) => x !== now.x).map((x) => ({ x })));
        break;
      case "triangle":
        add(
          "posTri",
          footprintPoints(footprint)
            .filter((p) => !samePoint(p, now.x, now.y))
            .map(([x, y]) => ({ x, y })),
        );
        break;
      case "point":
        break;
    }
  });
  const governed = shuffle(
    pairs.filter((p) => p.governed),
    rand,
  );
  const free = shuffle(
    pairs.filter((p) => !p.governed),
    rand,
  );
  return [...governed, ...free];
}

function apply<V extends object>(target: readonly V[], pair: Change<V>, alternative: Partial<V>): V[] {
  return target.map((value, e) => (e === pair.element ? { ...value, ...alternative } : value));
}

const keyOf = (figure: readonly object[]) => JSON.stringify(figure);

/**
 * MD: three distractors that each differ from the target in exactly one
 * pair, using different pairs while there are enough of them.
 */
export function makeMd<V extends object>(target: readonly V[], pairs: readonly Change<V>[], rand: () => number): V[][] {
  const candidates = pairs.map((pair) => ({ pair, alternatives: shuffle(pair.alternatives, rand) }));
  const seen = new Set([keyOf(target)]);
  const out: V[][] = [];
  // First one change per pair in order, then further values of the same pairs.
  const rounds = Math.max(0, ...candidates.map((c) => c.alternatives.length));
  for (let round = 0; round < rounds && out.length < OPTION_COUNT - 1; round += 1) {
    for (const { pair, alternatives } of candidates) {
      const alternative = alternatives[round];
      if (!alternative || out.length === OPTION_COUNT - 1) continue;
      const figure = apply(target, pair, alternative);
      if (seen.has(keyOf(figure))) continue;
      seen.add(keyOf(figure));
      out.push(figure);
    }
  }
  if (out.length < OPTION_COUNT - 1) throw new Error(`only ${out.length} MD distractors`);
  return out;
}

/**
 * PD: two pairs A and B crossed, giving A′, B′ and A′B′. Every value of A and
 * B then appears in exactly two of the four options, so the target is not
 * the most common combination.
 */
export function makePd<V extends object>(target: readonly V[], pairs: readonly Change<V>[], rand: () => number): V[][] {
  const [first, second] = pairs;
  if (!first || !second) throw new Error("PD needs two pairs");
  const a = shuffle(first.alternatives, rand)[0];
  const b = shuffle(second.alternatives, rand)[0];
  if (!a || !b) throw new Error("PD pair without alternatives");
  const aOnly = apply(target, first, a);
  return [aOnly, apply(target, second, b), apply(aOnly, second, b)];
}

/** The four options with the target at `answerIndex` and the distractors in seeded order. */
export function makeOptions(
  type: DistractorType,
  answerIndex: number,
  target: Figure,
  elements: readonly BuiltElement[],
  rand: () => number,
): Figure[] {
  return arrangeOptions(type, answerIndex, target, changePairs(elements, target, rand), rand);
}

/** `makeOptions` for any figure whose changes are already listed, in order of preference. */
export function arrangeOptions<V extends object>(
  type: DistractorType,
  answerIndex: number,
  target: readonly V[],
  pairs: readonly Change<V>[],
  rand: () => number,
): V[][] {
  if (!Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex >= OPTION_COUNT) {
    throw new Error(`answer index ${answerIndex} out of range`);
  }
  const distractors = shuffle(type === "md" ? makeMd(target, pairs, rand) : makePd(target, pairs, rand), rand);
  const options: V[][] = [...distractors];
  options.splice(answerIndex, 0, [...target]);
  if (new Set(options.map(keyOf)).size !== OPTION_COUNT) throw new Error("options are not distinct");
  return options;
}
