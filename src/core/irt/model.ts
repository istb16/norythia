/**
 * 3PL response model on the logistic metric (D = 1):
 * P(correct | θ) = c + (1 − c) / (1 + exp(-a(θ - b))).
 * With c = 0 it reduces to the 2PL.
 */

/** log(1 + exp(x)) without overflow or loss of precision. */
function softplus(x: number): number {
  return Math.max(x, 0) + Math.log1p(Math.exp(-Math.abs(x)));
}

/** log(exp(x) + exp(y)), also when one of them is −∞. */
function logAddExp(x: number, y: number): number {
  const hi = Math.max(x, y);
  if (hi === -Infinity) {
    return -Infinity;
  }
  return hi + Math.log1p(Math.exp(Math.min(x, y) - hi));
}

/** The logistic function, evaluated so that `exp` never overflows. */
export function logistic(z: number): number {
  if (z >= 0) {
    return 1 / (1 + Math.exp(-z));
  }
  const e = Math.exp(z);
  return e / (1 + e);
}

/** log P(correct | θ) = log(c + (1 − c)·σ(z)), by log-sum-exp. */
export function logP(theta: number, a: number, b: number, c: number): number {
  const z = a * (theta - b);
  return logAddExp(Math.log(c), Math.log1p(-c) - softplus(-z));
}

/** log P(incorrect | θ) = log(1 − c) − softplus(z). */
export function logQ(theta: number, a: number, b: number, c: number): number {
  return Math.log1p(-c) - softplus(a * (theta - b));
}

/** P(correct | θ). */
export function probability(theta: number, a: number, b: number, c: number): number {
  return c + (1 - c) * logistic(a * (theta - b));
}

/** Fisher information a²·(Q/P)·((P − c)/(1 − c))² of one item at θ. */
export function information(theta: number, a: number, b: number, c: number): number {
  const s = logistic(a * (theta - b));
  const p = c + (1 - c) * s;
  // Q = (1 − c)(1 − s) and (P − c)/(1 − c) = s. When c = 0 and s underflows
  // to 0, P = s = 0 and the limit of s/P is 1.
  const ratio = p > 0 ? s / p : 1;
  return a * a * (1 - c) * (1 - s) * s * ratio;
}
