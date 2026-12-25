import { OPTION_COUNT } from "../data/schemas.ts";
import { rngFor, shuffled } from "../irt/rng.ts";

export interface SessionResponse {
  itemId: string;
  /** Bank index of the chosen option; null when the item timed out. */
  optionIndex: number | null;
  correct: boolean;
  rtMs: number;
  timedOut: boolean;
}

/**
 * Display order of the options: entry `p` is the bank index shown at display
 * position `p`. Derived only from `(seed, itemId)`; it counters position bias
 * and has no effect on scoring.
 */
export function optionOrder(seed: number, itemId: string): number[] {
  const indices = Array.from({ length: OPTION_COUNT }, (_, i) => i);
  return shuffled(indices, rngFor(seed, `options:${itemId}`));
}
