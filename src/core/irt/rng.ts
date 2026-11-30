import type { Rng } from "./types.ts";

/** Small seeded 32-bit generator returning numbers in [0, 1). */
export function mulberry32(seed: number): Rng {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A fresh generator derived only from `(seed, salt)`, e.g. the step number or
 * an item id. Nothing depends on earlier draws, so the same pair always gives
 * the same sequence.
 */
export function rngFor(seed: number, salt: string | number): Rng {
  // FNV-1a over the salt, starting from a basis mixed with the seed.
  let h = (2166136261 ^ Math.imul(seed >>> 0, 0x9e3779b1)) >>> 0;
  const text = String(salt);
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 16777619) >>> 0;
  }
  return mulberry32(h);
}

/** A shuffled copy of `items` (Fisher–Yates). */
export function shuffled<T>(items: readonly T[], rng: Rng): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i] as T;
    out[i] = out[j] as T;
    out[j] = tmp;
  }
  return out;
}
