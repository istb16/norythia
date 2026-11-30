/**
 * 2PL response model on the logistic metric (D = 1):
 * P(correct | θ) = 1 / (1 + exp(-a(θ - b))).
 */

/** log(1 + exp(x)) without overflow or loss of precision. */
function softplus(x: number): number {
  return Math.max(x, 0) + Math.log1p(Math.exp(-Math.abs(x)));
}

/** The logistic function, evaluated so that `exp` never overflows. */
export function logistic(z: number): number {
  if (z >= 0) {
    return 1 / (1 + Math.exp(-z));
  }
  const e = Math.exp(z);
  return e / (1 + e);
}

/** log P(correct | θ). */
export function logP(theta: number, a: number, b: number): number {
  return -softplus(-a * (theta - b));
}

/** log P(incorrect | θ). */
export function logQ(theta: number, a: number, b: number): number {
  return -softplus(a * (theta - b));
}

/** P(correct | θ). */
export function probability(theta: number, a: number, b: number): number {
  return logistic(a * (theta - b));
}

/** Fisher information a²PQ of one item at θ. */
export function information(theta: number, a: number, b: number): number {
  const p = probability(theta, a, b);
  return a * a * p * (1 - p);
}
