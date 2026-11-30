import {
  SCHEMA_VERSION,
  type Cell,
  type FigureLayer,
  type Item,
  type ItemsFile,
  type Layer,
  type Manifest,
  type PracticeFile,
  type PracticeItem,
  type RuleId,
} from "../../src/core/data/schemas.ts";
import { makeOptions } from "./distractors.ts";
import {
  applyDistribution,
  applyOverlay,
  applyProgression,
  emptyGrid,
  type Grid,
  type GridCell,
} from "./rules.ts";
import { ITEM_SPECS, PRACTICE_SPECS, type Fill, type ItemSpec, type RuleSpec } from "./specs.ts";

/** Shared by every file in `public/data/`; bump it whenever any of them changes. */
export const DATA_VERSION = "2026.11.30-1";

export const FILE_NAMES: Manifest["files"] = {
  items: "items.v1.json",
  practice: "practice.v1.json",
  model: "model.v1.json",
  scale: "scale.v1.json",
  resultTexts: "result-texts.v1.json",
};

/** Tone is a function of fill, so colour never carries information on its own. */
export const TONE_BY_FILL: Record<Fill, FigureLayer["tone"]> = {
  outline: "ink",
  hatch: "accent",
  solid: "warm",
};

/** Figures sit in the centre slot of the cell. */
const FIGURE_SLOT = 4;

/** Provisional parameters; replaced after calibration. */
export const PROVISIONAL_A = 1.0;
export const B_MIN = -2.0;
export const B_MAX = 2.0;
export const PRACTICE_B = -2.0;

/** Rough per-rule weight used only to order items within the same rule count. */
const RULE_WEIGHT: Record<RuleId, number> = {
  "progression-size": 1,
  "progression-count": 1,
  "distribution-shape": 1.5,
  "distribution-fill": 1.5,
  "progression-rotation": 2,
  "overlay-or": 2,
  "overlay-and": 2.5,
  "overlay-xor": 3,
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

export function ruleId(rule: RuleSpec): RuleId {
  switch (rule.kind) {
    case "overlay":
      return `overlay-${rule.op}`;
    case "progression":
      return `progression-${rule.attr}`;
    case "distribution":
      return `distribution-${rule.attr}`;
  }
}

export function buildGrid(spec: ItemSpec, rand: () => number): Grid {
  let grid = emptyGrid(spec.base);
  for (const rule of spec.rules) {
    switch (rule.kind) {
      case "progression":
        grid = applyProgression(grid, rule);
        break;
      case "distribution":
        grid = applyDistribution(grid, rule);
        break;
      case "overlay":
        grid = applyOverlay(grid, rule, rand);
        break;
    }
  }
  return grid;
}

export function toCell(cell: GridCell): Cell {
  const layers: Layer[] = [];
  if (cell.figure) {
    const { shape, count, rotation, size, fill } = cell.figure;
    layers.push({ shape, count, rotation, size, fill, tone: TONE_BY_FILL[fill], slot: FIGURE_SLOT });
  }
  if (cell.segments) {
    layers.push({ segments: [...cell.segments] });
  }
  return { layers };
}

function generateItem(spec: ItemSpec, b: number): Item {
  const rand = mulberry32(spec.seed);
  const grid = buildGrid(spec, rand);
  const answer = grid[8];
  if (!answer) throw new Error(`${spec.id}: empty grid`);
  const { options, answerIndex } = makeOptions(answer, grid, spec, rand);
  return {
    id: spec.id,
    rules: spec.rules.map(ruleId),
    cells: grid.slice(0, 8).map(toCell),
    options: options.map(toCell),
    answerIndex,
    a: PROVISIONAL_A,
    b,
    provisional: true,
  };
}

/** Rule count first, then rule weight: a rough ordering by expected difficulty. */
function difficultyScore(spec: ItemSpec): number {
  return spec.rules.length * 10 + spec.rules.reduce((sum, r) => sum + RULE_WEIGHT[ruleId(r)], 0);
}

/** Spreads b evenly over [B_MIN, B_MAX] following the difficulty order (ties by id). */
export function provisionalB(specs: readonly ItemSpec[]): Map<string, number> {
  const ordered = [...specs].sort(
    (x, y) => difficultyScore(x) - difficultyScore(y) || x.id.localeCompare(y.id),
  );
  const last = Math.max(ordered.length - 1, 1);
  return new Map(
    ordered.map((spec, rank) => [
      spec.id,
      Math.round((B_MIN + ((B_MAX - B_MIN) * rank) / last) * 100) / 100,
    ]),
  );
}

export function generateBank(): { items: ItemsFile; practice: PracticeFile } {
  const bValues = provisionalB(ITEM_SPECS);
  const items = ITEM_SPECS.map((spec) => generateItem(spec, bValues.get(spec.id) ?? 0));
  const practiceItems: PracticeItem[] = PRACTICE_SPECS.map((spec) => ({
    ...generateItem(spec, PRACTICE_B),
    explainKey: spec.explainKey,
  }));
  return {
    items: { schemaVersion: SCHEMA_VERSION, dataVersion: DATA_VERSION, items },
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
