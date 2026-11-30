/** Item parameters the CAT core needs. `rules[0]` is the primary rule. */
export interface ItemParams {
  id: string;
  a: number;
  b: number;
  rules: readonly string[];
}

/** A scored response with the parameters of the item it answers. */
export interface ScoredResponse {
  itemId: string;
  a: number;
  b: number;
  correct: boolean;
}

/** The measurement constants from `model.v1.json` that the core uses. */
export interface CatConfig {
  quadrature: { min: number; max: number; points: number };
  selection: { topK: number; maxSameRule: number };
  stopping: { minItems: number; maxItems: number; seTarget: number };
}

/** A generator of uniform numbers in [0, 1). */
export type Rng = () => number;
