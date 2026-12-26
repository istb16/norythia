import {
  OPTION_COUNT,
  SCHEMA_VERSION,
  type Cell,
  type DistractorType,
  type FigureLayer,
  type Item,
  type ItemsFile,
  type Manifest,
  type PracticeFile,
  type PracticeItem,
  type Structure,
} from "../../src/core/data/schemas.ts";
import {
  DATASET_ID,
  GUESSING,
  PARAMETER_DOI,
  licenseNotice,
  readStats,
  templates,
  type Template,
} from "./dataset.ts";
import { makeOptions } from "./distractors.ts";
import { bankParams, readOverride } from "./override.ts";
import { PRACTICE_SPECS } from "./specs.ts";
import {
  MATRIX_CELLS,
  buildElements,
  shuffle,
  type AxisOverrides,
  type ElementValue,
  type Fill,
} from "./structure.ts";

/**
 * The matrix test's data version, shared by its files directly under
 * `public/data/`; bump it whenever any of them changes. Other tests carry
 * their own version in `public/data/<id>/`.
 */
export const DATA_VERSION = "2026.12.02-1";

export const FILE_NAMES: Manifest["files"] = {
  items: "items.v1.json",
  practice: "practice.v1.json",
  model: "model.v1.json",
  scale: "scale.v1.json",
  correction: "correction.v1.json",
};

/** Tone is a function of fill, so colour never carries information on its own. */
export const TONE_BY_FILL: Record<Fill, FigureLayer["tone"]> = {
  outline: "ink",
  hatch: "accent",
  solid: "warm",
};

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Seed of a scored item, derived from its template number. */
export function templateSeed(template: number): number {
  return 120_000 + template;
}

/** Seeds of the answer-position decks. */
const DECK_SEED: Record<DistractorType, number> = { md: 6401, pd: 6402 };

/** Both distractor types are emitted for every template, in this order. */
export const DISTRACTOR_ORDER: readonly DistractorType[] = ["md", "pd"];

/**
 * Answer positions for the items of one distractor type: each position
 * 0..OPTION_COUNT-1 equally often, in a seeded order.
 */
export function answerDeck(type: DistractorType, length: number, seed = DECK_SEED[type]): number[] {
  if (length % OPTION_COUNT !== 0) {
    throw new Error(`${length} items cannot balance ${OPTION_COUNT} answer positions`);
  }
  const deck = Array.from({ length }, (_, i) => i % OPTION_COUNT);
  return shuffle(deck, mulberry32(seed));
}

function toLayer(value: ElementValue): FigureLayer {
  const { shape, size, fill, x, y } = value;
  return { shape, size, fill, tone: TONE_BY_FILL[fill], x, y };
}

function toCell(values: readonly ElementValue[]): Cell {
  return { layers: values.map(toLayer) };
}

export interface ItemInput {
  id: string;
  structure: Structure;
  seed: number;
  distractor: DistractorType;
  answerIndex: number;
  axes?: AxisOverrides;
}

export type Matrix = Pick<Item, "id" | "structure" | "cells" | "options" | "answerIndex">;

/** Draws one item: 8 cells, and 4 options with the answer at `answerIndex`. */
export function generateItem(input: ItemInput): Matrix {
  const rand = mulberry32(input.seed);
  const elements = buildElements(input.structure, rand, input.axes);
  const cellValues = (c: number) => elements.map((e) => e.cells[c] as ElementValue);
  const target = cellValues(MATRIX_CELLS - 1);
  const options = makeOptions(input.distractor, input.answerIndex, target, elements, rand);
  return {
    id: input.id,
    structure: input.structure,
    cells: Array.from({ length: MATRIX_CELLS - 1 }, (_, c) => toCell(cellValues(c))),
    options: options.map(toCell),
    answerIndex: input.answerIndex,
  };
}

/** Id of the scored item of `template` with distractor type `type`: `tNN-md` or `tNN-pd`. */
export function itemId(template: number, type: DistractorType): string {
  return `t${String(template).padStart(2, "0")}-${type}`;
}

/**
 * Two items per template, MD then PD, in ascending template order. Both are
 * drawn from the template's seed, so their cells are identical and only the
 * options differ; each has its own parameters from the dataset: the mean over
 * its clones, with the re-estimated clones of `reestimated-clones.json` (#51)
 * in place of their ds-001 values (`bankParams`).
 */
function scoredItems(list: readonly Template[]): Item[] {
  const stats = readStats();
  const overrides = readOverride(stats).clones;
  const decks = { md: answerDeck("md", list.length), pd: answerDeck("pd", list.length) };

  return list.flatMap(({ template, elements }, index) =>
    DISTRACTOR_ORDER.map((distractor): Item => {
      const answerIndex = decks[distractor][index];
      if (answerIndex === undefined) throw new Error("answer deck ran out");
      const { a, b, cloneIds } = bankParams(template, distractor, stats, overrides);
      const matrix = generateItem({
        id: itemId(template, distractor),
        structure: { elements },
        seed: templateSeed(template),
        distractor,
        answerIndex,
      });
      return {
        ...matrix,
        source: { template, distractor, cloneIds },
        a,
        b,
        c: GUESSING,
        provisional: true,
      };
    }),
  );
}

export function generateBank(): { items: ItemsFile; practice: PracticeFile } {
  const items = scoredItems(templates());
  const practiceItems: PracticeItem[] = PRACTICE_SPECS.map((spec) => ({
    ...generateItem(spec),
    explainKey: spec.explainKey,
  }));
  return {
    items: {
      schemaVersion: SCHEMA_VERSION,
      dataVersion: DATA_VERSION,
      parameterSource: {
        dataset: DATASET_ID,
        doi: PARAMETER_DOI,
        model: "3PL",
        applied: "approximate",
        license: licenseNotice(),
      },
      items,
    },
    practice: { schemaVersion: SCHEMA_VERSION, dataVersion: DATA_VERSION, items: practiceItems },
  };
}

export function generateManifest(): Manifest {
  return {
    schemaVersion: SCHEMA_VERSION,
    dataVersion: DATA_VERSION,
    provisional: true,
    files: { ...FILE_NAMES },
  };
}

export function toJson(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}
