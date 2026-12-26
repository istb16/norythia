import type { CandidatesFile } from "../../../src/core/contribution/extra.ts";
import {
  type Cell,
  type DistractorType,
  type FigureLayer,
  type Structure,
} from "../../../src/core/data/schemas.ts";
import { DISTRACTOR_ORDER, TONE_BY_FILL, answerDeck, generateItem, itemId, mulberry32 } from "../generate.ts";
import { MATRIX_CELLS } from "../structure.ts";
import { buildGroup, groupLayers, groupOptions } from "./group.ts";
import { onlyAnswer } from "./solve.ts";
import { CANDIDATE_SPECS, type CandidateRule, type CandidateSpec, type GroupRule } from "./specs.ts";

/** Bump when any candidate item changes: answers belong to the version they were given to. */
export const CANDIDATE_VERSION = "2026.12.26-1";
export const CANDIDATE_FILE = new URL("./candidates.v1.json", import.meta.url);
/** What the app shows contributors after the test (#11): no key, since these answers are not scored. */
export const SHOWN_CANDIDATE_FILE = new URL("../../../public/data/candidates/items.v1.json", import.meta.url);

export interface CandidateItem {
  id: string;
  structure: number;
  distractor: DistractorType;
  rule: CandidateRule;
  /** The seed the item was drawn from: the first one that passes the checks. */
  seed: number;
  cells: Cell[];
  options: Cell[];
  answerIndex: number;
}

/** No parameters: the items have not been answered by anyone, so they cannot be scored. */
export interface CandidateFile {
  schemaVersion: 1;
  candidateVersion: string;
  status: "uncalibrated";
  items: CandidateItem[];
}

const MAX_DRAWS = 5000;
const DECK_SEED: Record<DistractorType, number> = { md: 6403, pd: 6404 };

/** Which cells share a value, as a string that does not depend on the values. */
function partition(values: readonly string[]): string {
  return values.map((v) => values.indexOf(v)).join("");
}

/**
 * How many different patterns the changing attributes make over the nine
 * cells. Two attributes that always change together are one rule to find.
 */
export function patternCount(values: readonly (readonly string[])[]): number {
  return new Set(values.map(partition).filter((p) => p !== "000000000")).size;
}

/** Each element with two or more changing attributes shows at least two patterns. */
function elementsApart(structure: Structure, cells: readonly Cell[]): boolean {
  return structure.elements.every((codes, e) => {
    const governed = Object.values(codes).filter((c) => c !== 0).length;
    const of = (f: (l: FigureLayer) => string | number) => cells.map((c) => String(f(c.layers[e] as FigureLayer)));
    const place =
      codes.posTri !== 0 ? [of((l) => `${l.x},${l.y}`)] : [of((l) => l.x), of((l) => l.y)];
    return patternCount([of((l) => l.shape), of((l) => l.fill), of((l) => l.size), ...place]) >= Math.min(2, governed);
  });
}

type Drawing = Pick<CandidateItem, "cells" | "options">;

function drawElements(structure: Structure, seed: number, distractor: DistractorType, answerIndex: number): Drawing | null {
  const { cells, options } = generateItem({ id: "", structure, seed, distractor, answerIndex });
  return elementsApart(structure, [...cells, options[answerIndex] as Cell]) ? { cells, options } : null;
}

function drawGroup(rule: GroupRule, seed: number, distractor: DistractorType, answerIndex: number): Drawing | null {
  const rand = mulberry32(seed);
  const group = buildGroup(rule, rand);
  if (!group) return null;
  const attributes: string[][] = [group.cells.map((c) => c.shape), group.cells.map((c) => c.fill)];
  if (rule.kind === "count") attributes.push(group.cells.map((c) => JSON.stringify({ ...c, shape: "", fill: "" })));
  const governed = [rule.shape, rule.color, rule.count].filter((c) => c !== 0).length;
  if (patternCount(attributes) < Math.min(2, governed)) return null;
  const toCell = (value: (typeof group.cells)[number]) => groupLayers(value, (fill) => TONE_BY_FILL[fill]);
  return {
    cells: group.cells.slice(0, MATRIX_CELLS - 1).map(toCell),
    options: groupOptions(distractor, answerIndex, group, rand).map(toCell),
  };
}

function draw(rule: CandidateRule, seed: number, distractor: DistractorType, answerIndex: number): Drawing | null {
  const drawing =
    rule.kind === "elements"
      ? drawElements({ elements: rule.elements }, seed, distractor, answerIndex)
      : drawGroup(rule, seed, distractor, answerIndex);
  if (!drawing || drawing.options.some((o) => o.layers.length === 0)) return null;
  return onlyAnswer(drawing.cells, drawing.options[answerIndex] as Cell) ? drawing : null;
}

/** MD and PD of one structure, from the first seed that gives both; their cells are the same. */
function candidatePair({ structure, rule }: CandidateSpec, answers: Record<DistractorType, number>): CandidateItem[] {
  for (let k = 0; k < MAX_DRAWS; k += 1) {
    const seed = 1000 * (120_000 + structure) + k;
    const drawings = DISTRACTOR_ORDER.map((type) => draw(rule, seed, type, answers[type]));
    if (drawings.some((d) => d === null)) continue;
    return DISTRACTOR_ORDER.map((distractor, i) => ({
      id: itemId(structure, distractor),
      structure,
      distractor,
      rule,
      seed,
      ...(drawings[i] as Drawing),
      answerIndex: answers[distractor],
    }));
  }
  throw new Error(`structure ${structure}: no draw passes the checks`);
}

export function generateCandidates(): CandidateFile {
  const n = CANDIDATE_SPECS.length;
  const md = answerDeck("md", n, DECK_SEED.md);
  const pd = answerDeck("pd", n, DECK_SEED.pd);
  return {
    schemaVersion: 1,
    candidateVersion: CANDIDATE_VERSION,
    status: "uncalibrated",
    items: CANDIDATE_SPECS.flatMap((spec, i) => candidatePair(spec, { md: md[i] as number, pd: pd[i] as number })),
  };
}

/** The candidates as the app draws them, without the key, the rule and the seed. */
export function shownCandidates(file: CandidateFile): CandidatesFile {
  return {
    schemaVersion: 1,
    candidateVersion: file.candidateVersion,
    items: file.items.map(({ id, structure, cells, options }) => ({ id, structure, cells, options })),
  };
}
