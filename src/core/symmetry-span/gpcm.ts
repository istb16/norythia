/**
 * The generalized partial credit model of the symmetry span task (#13), one
 * item per set size k with parameters shared by its three trials:
 *   P(X = x | θ) ∝ exp(Σ_{h≤x} a(θ − b_h)),  x = 0..m,
 * where x is the model category (the raw score 0..k mapped through
 * `categoryOf`). Shared by the tools and the app; no DOM, no React.
 */

/** One set size: its raw-score map, discrimination and thresholds (m = b.length). */
export interface SetSizeItem {
  readonly k: number;
  /** Model category of each raw score 0..k. */
  readonly categoryOf: readonly number[];
  readonly a: number;
  readonly b: readonly number[];
}

/** Equally spaced nodes from `min` to `max`, ends included. */
export function makeGrid(min: number, max: number, points: number): number[] {
  if (!Number.isInteger(points) || points < 2 || !(max > min)) throw new RangeError("a grid needs at least two points and max > min");
  return Array.from({ length: points }, (_, i) => min + ((max - min) * i) / (points - 1));
}

/** Σ_{h≤x} b_h for x = 0..m (B_0 = 0). */
export function cumulativeThresholds(b: readonly number[]): number[] {
  const out = [0];
  for (let h = 0; h < b.length; h++) out.push((out[h] as number) + (b[h] as number));
  return out;
}

/** log Z(θ) = log Σ_x exp(a(xθ − B_x)), the normalizer of the category probabilities. */
export function logNormalizer(a: number, b: readonly number[], theta: number): number {
  const B = cumulativeThresholds(b);
  let peak = -Infinity;
  for (let x = 0; x < B.length; x++) peak = Math.max(peak, a * (x * theta - (B[x] as number)));
  let s = 0;
  for (let x = 0; x < B.length; x++) s += Math.exp(a * (x * theta - (B[x] as number)) - peak);
  return peak + Math.log(s);
}

/** log P(X = x | θ) for x = 0..m. */
export function categoryLogProbs(a: number, b: readonly number[], theta: number): number[] {
  const B = cumulativeThresholds(b);
  const z = logNormalizer(a, b, theta);
  return B.map((Bx, x) => a * (x * theta - Bx) - z);
}

/** P(X = x | θ) for x = 0..m. */
export function categoryProbs(a: number, b: readonly number[], theta: number): number[] {
  return categoryLogProbs(a, b, theta).map(Math.exp);
}

/** Number of model categories minus one (m) of an item. */
export function topCategory(item: Pick<SetSizeItem, "b">): number {
  return item.b.length;
}

/** The model category of a raw score, or a RangeError when the score is outside 0..k. */
export function modelCategory(item: Pick<SetSizeItem, "k" | "categoryOf">, score: number): number {
  if (!Number.isInteger(score) || score < 0 || score > item.k) throw new RangeError(`score ${score} is not in 0..${item.k}`);
  return item.categoryOf[score] as number;
}

/**
 * Whether `categoryOf` is a valid map for set size k with m thresholds: k + 1
 * entries, starting at 0, never decreasing, stepping by at most 1, ending at
 * m ≥ 1.
 */
export function validCategoryMap(k: number, categoryOf: readonly number[], m: number): boolean {
  if (categoryOf.length !== k + 1 || categoryOf[0] !== 0 || m < 1 || categoryOf[k] !== m) return false;
  return categoryOf.every((c, i) => Number.isInteger(c) && (i === 0 || (c - (categoryOf[i - 1] as number) >= 0 && c - (categoryOf[i - 1] as number) <= 1)));
}
