/** Item parameters the scoring core needs. */
export interface ItemParams {
  id: string;
  a: number;
  b: number;
  /** Lower asymptote (guessing). */
  c: number;
}

/** A scored response with the parameters of the item it answers. */
export interface ScoredResponse {
  itemId: string;
  a: number;
  b: number;
  c: number;
  correct: boolean;
}

/** The measurement constants from `model.v1.json` that the core uses. */
export interface QuadratureConfig {
  quadrature: { min: number; max: number; points: number };
}

/** A generator of uniform numbers in [0, 1). */
export type Rng = () => number;
