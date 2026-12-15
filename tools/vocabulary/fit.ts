import { FREE, GRID, logGroupWeights, prob, type Responses } from "./estimate.ts";

/**
 * The fit statistics of the acceptance conditions A1 and A2 of the vocabulary
 * task (#13) and the bootstrap p.
 *   A1: SRMSR = √(mean over the 435 item pairs of (φ_obs − φ_model)²). φ_obs is
 *       the φ coefficient over the persons who answered both items (both
 *       samples together); φ_model is the one the fitted model implies for the
 *       same persons, each sample's distribution weighted by its count.
 *   A2: per sample, the largest absolute difference between the observed and
 *       the model cumulative distribution of the summed score over the items
 *       the sample answered; the larger of the two samples.
 * Both are judged by the parametric bootstrap (`gof.ts`).
 */

/** Normalised weights of a sample's θ distribution on the grid. */
export function groupWeights(params: ArrayLike<number>, J: number, group: number, grid: readonly number[] = GRID): number[] {
  const lw = group === FREE ? logGroupWeights(params[2 * J] as number, Math.exp(params[2 * J + 1] as number), grid) : logGroupWeights(0, 1, grid);
  const peak = Math.max(...lw);
  const raw = Array.from(lw, (l) => Math.exp(l - peak));
  const s = raw.reduce((a, b) => a + b, 0);
  return raw.map((v) => v / s);
}

function probTable(params: ArrayLike<number>, J: number, grid: readonly number[]): number[][] {
  return Array.from({ length: J }, (_, j) => grid.map((t) => prob(Math.exp(params[2 * j] as number), params[2 * j + 1] as number, t)));
}

/** φ coefficients of every item pair (i < k), in row order, over the persons who answered both. */
export function observedPhi(data: Responses): number[] {
  const { n, J, x } = data;
  const out: number[] = [];
  for (let i = 0; i < J; i++) {
    for (let k = i + 1; k < J; k++) {
      let m = 0;
      let si = 0;
      let sk = 0;
      let sik = 0;
      for (let p = 0; p < n; p++) {
        const a = x[p * J + i] as number;
        const b = x[p * J + k] as number;
        if (a < 0 || b < 0) continue;
        m++;
        si += a;
        sk += b;
        sik += a * b;
      }
      const pi = si / m;
      const pk = sk / m;
      const den = Math.sqrt(pi * (1 - pi) * pk * (1 - pk));
      if (!(den > 0)) throw new Error(`item ${pi * (1 - pi) > 0 ? k : i} has no variance among the pair; check zeroVarianceItem first`);
      out.push((sik / m - pi * pk) / den);
    }
  }
  return out;
}

/** The model φ of every item pair (i < k), in row order, for the persons of `data` who answered both. */
export function modelPhi(data: Responses, params: ArrayLike<number>, grid: readonly number[] = GRID): number[] {
  const { n, J, x, group } = data;
  const P = probTable(params, J, grid);
  const groups = [0, 1];
  const w = groups.map((g) => groupWeights(params, J, g, grid));
  const marg = groups.map((g) => P.map((row) => row.reduce((s, v, q) => s + v * ((w[g] as number[])[q] as number), 0)));
  const out: number[] = [];
  for (let i = 0; i < J; i++) {
    for (let k = i + 1; k < J; k++) {
      const count = [0, 0];
      for (let p = 0; p < n; p++) if ((x[p * J + i] as number) >= 0 && (x[p * J + k] as number) >= 0) count[group[p] as number] = (count[group[p] as number] as number) + 1;
      const total = (count[0] as number) + (count[1] as number);
      let pi = 0;
      let pk = 0;
      let pik = 0;
      for (const g of groups) {
        const share = (count[g] as number) / total;
        if (share === 0) continue;
        const wg = w[g] as number[];
        let joint = 0;
        for (let q = 0; q < grid.length; q++) joint += (wg[q] as number) * ((P[i] as number[])[q] as number) * ((P[k] as number[])[q] as number);
        pi += share * ((marg[g] as number[])[i] as number);
        pk += share * ((marg[g] as number[])[k] as number);
        pik += share * joint;
      }
      out.push((pik - pi * pk) / Math.sqrt(pi * (1 - pi) * pk * (1 - pk)));
    }
  }
  return out;
}

/** A1's statistic. */
export function srmsr(data: Responses, params: ArrayLike<number>, grid: readonly number[] = GRID): number {
  const o = observedPhi(data);
  const m = modelPhi(data, params, grid);
  return Math.sqrt(o.reduce((s, v, i) => s + (v - (m[i] as number)) ** 2, 0) / o.length);
}

/** Lord–Wingersky: the distribution of the summed score over items with these probabilities at one θ. */
export function summedScoreProbs(probs: readonly number[]): Float64Array {
  let dist = new Float64Array([1]);
  for (const p of probs) {
    const next = new Float64Array(dist.length + 1);
    for (let s = 0; s < dist.length; s++) {
      next[s] = (next[s] as number) + (dist[s] as number) * (1 - p);
      next[s + 1] = (next[s + 1] as number) + (dist[s] as number) * p;
    }
    dist = next;
  }
  return dist;
}

/** The items each sample answered; every person of a sample answers the same items. */
export function sampleItems(data: Responses): number[][] {
  const { n, J, x, group } = data;
  const items: (number[] | null)[] = [null, null];
  for (let p = 0; p < n; p++) {
    const answered = Array.from({ length: J }, (_, j) => j).filter((j) => (x[p * J + j] as number) >= 0);
    const g = group[p] as number;
    const known = items[g];
    if (known === null || known === undefined) items[g] = answered;
    else if (known.join() !== answered.join()) throw new Error(`persons of sample ${g} answered different items`);
  }
  return items.map((it) => it ?? []);
}

/** A2's statistic. */
export function sumCdfDistance(data: Responses, params: ArrayLike<number>, grid: readonly number[] = GRID): number {
  const { n, J, x, group } = data;
  const P = probTable(params, J, grid);
  const items = sampleItems(data);
  let worst = 0;
  for (const g of [0, 1]) {
    const it = items[g] as number[];
    const persons = Array.from({ length: n }, (_, p) => p).filter((p) => group[p] === g);
    if (persons.length === 0) continue;
    const w = groupWeights(params, J, g, grid);
    const model = new Float64Array(it.length + 1);
    grid.forEach((_, q) => {
      const d = summedScoreProbs(it.map((j) => (P[j] as number[])[q] as number));
      for (let s = 0; s < d.length; s++) model[s] = (model[s] as number) + (w[q] as number) * (d[s] as number);
    });
    const counts = new Float64Array(it.length + 1);
    for (const p of persons) {
      let s = 0;
      for (const j of it) s += x[p * J + j] as number;
      counts[s] = (counts[s] as number) + 1;
    }
    let co = 0;
    let cm = 0;
    for (let s = 0; s <= it.length; s++) {
      co += (counts[s] as number) / persons.length;
      cm += model[s] as number;
      worst = Math.max(worst, Math.abs(co - cm));
    }
  }
  return worst;
}

/** p = (1 + #{T_b ≥ T_obs}) / (B + 1) over the successful refits. */
export function bootstrapP(observed: number, replicates: readonly (number | null)[]): number {
  const valid = replicates.filter((v): v is number => v !== null);
  return (1 + valid.filter((v) => v >= observed).length) / (valid.length + 1);
}
