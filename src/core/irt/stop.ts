import type { CatConfig } from "./types.ts";

/**
 * True once `administeredCount` reaches the maximum, or once it has reached
 * the minimum and the SE is at or below the target.
 */
export function shouldStop(administeredCount: number, se: number, cfg: CatConfig): boolean {
  const { minItems, maxItems, seTarget } = cfg.stopping;
  if (administeredCount >= maxItems) return true;
  if (administeredCount < minItems) return false;
  return se <= seTarget;
}
