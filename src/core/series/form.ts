import { rngFor, shuffled } from "../irt/rng.ts";

/**
 * The form rule of the number-series task (#13): k items per scored item
 * model, in k cycles through the models by ascending predicted difficulty
 * (ties by model number), each model's items drawn by the session seed from
 * its bank without replacement. The simulation of `tools/series/` and the app
 * call these functions; nothing here is registered in the app yet.
 *
 * Bump `SERIES_FORM_RULE_VERSION` when the order or the draw changes.
 */
export const SERIES_FORM_RULE_VERSION = "series-form-1";

/** One position of a form: an item model and the index of its item in that model's bank. */
export interface FormSlot {
  model: number;
  slot: number;
}

/** The models in the order of one cycle: ascending `b`, ties by model number. */
export function cycleOrder(models: readonly { model: number; b: number }[]): number[] {
  return [...models].sort((x, y) => x.b - y.b || x.model - y.model).map((m) => m.model);
}

/** The model at each of the k·(models) positions: the cycle repeated k times. */
export function formModels(cycle: readonly number[], k: number): number[] {
  if (!Number.isInteger(k) || k < 1) throw new RangeError(`k must be a positive integer, got ${k}`);
  return Array.from({ length: k }, () => cycle).flat();
}

/** The bank indices a session draws for `model`: a shuffle of 0..perModel−1 by `rngFor(seed, "series-form:" + model)`. */
export function drawSlots(seed: number, model: number, perModel: number): number[] {
  return shuffled(
    Array.from({ length: perModel }, (_, i) => i),
    rngFor(seed, `series-form:${model}`),
  );
}

/**
 * The whole form of a session with `seed`: position c·M + i holds model
 * `cycle[i]` and the c-th item drawn for it. Throws when k exceeds the bank.
 */
export function formSlots(seed: number, cycle: readonly number[], perModel: number, k: number): FormSlot[] {
  if (k > perModel) throw new RangeError(`k ${k} exceeds the ${perModel} items per model`);
  const draws = new Map(cycle.map((model) => [model, drawSlots(seed, model, perModel)]));
  return formModels(cycle, k).map((model, n) => ({ model, slot: draws.get(model)?.[Math.floor(n / cycle.length)] ?? -1 }));
}
