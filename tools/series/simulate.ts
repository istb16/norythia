import { makeGrid } from "../../src/core/irt/eap.ts";
import { probability } from "../../src/core/irt/model.ts";
import { rngFor } from "../../src/core/irt/rng.ts";
import type { Rng } from "../../src/core/irt/types.ts";
import { formModels } from "../../src/core/series/form.ts";
import { countEap, makeCountScorer, type CountScorer, type SeriesItemParams } from "../../src/core/series/score.ts";
import type { Difficulties } from "./difficulty.ts";
import { CORRECTION, SCALE, SEEDS } from "./rule.ts";

/**
 * The simulation of the number-series form (#13). One replication draws, in
 * this order from its own stream: one uniform per presented item (the answer
 * draw), one standard normal per distinct Q row, one per item model and one
 * per presented item (Box–Muller, two uniforms each). The error model turns
 * the normals into the shift of the true difficulty from the scored b_m:
 * v_row (published prediction uncertainty), u_model (between-model error)
 * and e (within-model error, per presented item), all in logits. An item is
 * answered correctly iff its uniform is below P(θ) at its true difficulty;
 * scoring always uses the scored parameters. Unanswered items (the
 * report-only cap scenario) are the last ones of the form and count as wrong.
 */

/** The error models: the gate's, and the report-only variants. */
export const ERROR_KINDS = ["independent", "correlated", "none", "alt", "tau-upper"] as const;
export type ErrorKind = (typeof ERROR_KINDS)[number];

/** The variance components the error models use, in logits. */
export interface Components {
  tau: number;
  sigmaW: number;
  /** The report-only upper profile bound of τ. */
  tauUpper: number;
  /** SD of the independent item error of the report-only `alt` variant (Table 6). */
  altSd: number;
}

/** What every thread needs: plain data, so it can be sent to a worker. */
export interface SimSetup {
  /** Scoring parameters of each scored model, by model index. */
  params: SeriesItemParams[];
  /** Distinct-Q-row index of each model index, and the SE of each row (logits). */
  rowOf: number[];
  rowSe: number[];
  /** One cycle as model indices. */
  cycle: number[];
  sigmaP: number;
  quadrature: { min: number; max: number; points: number };
  /** True-θ nodes of the table. */
  nodes: number[];
  components: Components;
}

export function makeSetup(d: Difficulties, components: Components): SimSetup {
  const index = new Map(d.models.map((m, j) => [m.model, j]));
  const steps = Math.round((CORRECTION.NODE_MAX - CORRECTION.NODE_MIN) / CORRECTION.NODE_STEP);
  const nodes = makeGrid({ min: CORRECTION.NODE_MIN, max: CORRECTION.NODE_MAX, points: steps + 1 }).map((x) => Math.round(x * 1e4) / 1e4);
  return {
    params: d.models.map((m) => m.params),
    rowOf: [...d.rowOf],
    rowSe: d.rows.map((r) => r.se),
    cycle: d.cycle.map((m) => index.get(m) ?? -1),
    sigmaP: d.sigmaP,
    quadrature: { min: SCALE.GRID_MIN, max: SCALE.GRID_MAX, points: SCALE.GRID_POINTS },
    nodes,
    components,
  };
}

/** Box–Muller from two uniforms. */
export function normal(rng: Rng): number {
  const u = 1 - rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
}

/** The error components of one replication, in logits. */
export interface Truth {
  /** One value per distinct Q row. */
  v: Float64Array;
  /** One value per model index. */
  u: Float64Array;
  /** One value per presented item. */
  e: Float64Array;
}

/** A replication's draws: the answer uniforms and the error components. */
export interface Draw {
  uniforms: Float64Array;
  truth: Truth;
}

/**
 * Draws one replication for a form of `n` items: the uniforms, then the
 * standard normals of the rows, the models and the items, scaled by the
 * error model. Every normal is drawn under every error model, so the
 * uniforms and the stream do not depend on it.
 */
export function drawReplication(setup: SimSetup, rng: Rng, n: number, kind: ErrorKind): Draw {
  const uniforms = new Float64Array(n);
  for (let i = 0; i < n; i++) uniforms[i] = rng();
  const rows = setup.rowSe.length;
  const models = setup.params.length;
  const zRow = Float64Array.from({ length: rows }, () => normal(rng));
  const zModel = Float64Array.from({ length: models }, () => normal(rng));
  const zItem = Float64Array.from({ length: n }, () => normal(rng));
  const { tau, sigmaW, tauUpper, altSd } = setup.components;
  const v = new Float64Array(rows);
  const u = new Float64Array(models);
  const e = new Float64Array(n);
  if (kind !== "none") {
    for (let r = 0; r < rows; r++) v[r] = (setup.rowSe[r] ?? NaN) * (kind === "correlated" ? (zRow[0] ?? NaN) : (zRow[r] ?? NaN));
    const modelSd = kind === "alt" ? 0 : kind === "tau-upper" ? tauUpper : tau;
    const itemSd = kind === "alt" ? altSd : sigmaW;
    for (let m = 0; m < models; m++) u[m] = modelSd * (zModel[m] ?? NaN);
    for (let i = 0; i < n; i++) e[i] = itemSd * (zItem[i] ?? NaN);
  }
  return { uniforms, truth: { v, u, e } };
}

/** Everything one form length needs in a thread. */
export interface FormSim {
  setup: SimSetup;
  k: number;
  /** Model index at each position. */
  positions: number[];
  scorer: CountScorer;
  /** Items per model index (k each). */
  presented: Int32Array;
}

export function makeFormSim(setup: SimSetup, k: number): FormSim {
  const scorer = makeCountScorer(setup.quadrature, setup.params);
  return {
    setup,
    k,
    positions: formModels(setup.cycle, k),
    scorer,
    presented: Int32Array.from(setup.params, () => k),
  };
}

/** The true difficulty (θ scale) of each presented item: b of its model plus (v + u + e)/σ_p. */
export function trueDifficulties(sim: FormSim, truth: Truth): Float64Array {
  const { setup, positions } = sim;
  return Float64Array.from(positions, (m, i) => {
    const shift = (truth.v[setup.rowOf[m] ?? -1] ?? NaN) + (truth.u[m] ?? NaN) + (truth.e[i] ?? NaN);
    return (setup.params[m]?.b ?? NaN) + shift / setup.sigmaP;
  });
}

/** Number correct per model index at `theta`; the last `unanswered` positions count as wrong. */
export function correctCounts(sim: FormSim, draw: Draw, trueB: Float64Array, theta: number, unanswered = 0, out = new Int32Array(sim.setup.params.length)): Int32Array {
  out.fill(0);
  const { positions, setup } = sim;
  const answered = positions.length - unanswered;
  for (let i = 0; i < answered; i++) {
    const m = positions[i] ?? -1;
    const p = setup.params[m] as SeriesItemParams;
    if ((draw.uniforms[i] ?? 1) < probability(theta, p.a, trueB[i] ?? NaN, p.c)) out[m] = (out[m] ?? 0) + 1;
  }
  return out;
}

/** Salt of a table replication. */
export function tableSalt(k: number, r: number): string {
  return `table:${k}:${r}`;
}

/** Salt of a validation replication. */
export function checkSalt(scene: string, k: number, theta: number | "normal", r: number): string {
  return `check:${scene}:${k}:${theta}:${r}`;
}

/**
 * EAPs of table replications r0 .. r1 − 1 at every node: one replication is
 * one draw (errors and uniforms) answered at every node in turn (common random
 * numbers), with the EAP recomputed only when the counts change.
 */
export function simulateTableReplications(sim: FormSim, r0: number, r1: number): Float64Array[] {
  const { nodes } = sim.setup;
  const out = nodes.map(() => new Float64Array(r1 - r0));
  const counts = new Int32Array(sim.setup.params.length);
  const last = new Int32Array(sim.setup.params.length);
  for (let r = r0; r < r1; r++) {
    const draw = drawReplication(sim.setup, rngFor(SEEDS.TABLE, tableSalt(sim.k, r)), sim.positions.length, "independent");
    const trueB = trueDifficulties(sim, draw.truth);
    let eap = NaN;
    nodes.forEach((theta, j) => {
      correctCounts(sim, draw, trueB, theta, 0, counts);
      if (j === 0 || counts.some((c, m) => c !== last[m])) {
        eap = countEap(sim.scorer, counts, sim.presented).theta;
        last.set(counts);
      }
      (out[j] as Float64Array)[r - r0] = eap;
    });
  }
  return out;
}

/** A validation scene: its salt name, its error model and its share of unanswered items. */
export interface Scene {
  name: string;
  error: ErrorKind;
  unanswered: number;
}

/** Sessions r0 .. r1 − 1 of a scene at a fixed θ, or with θ ~ N(0, 1) drawn first ("normal"). */
export function simulateSessions(
  sim: FormSim,
  scene: Scene,
  theta: number | "normal",
  r0: number,
  r1: number,
): { theta: Float64Array; eap: Float64Array } {
  const thetas = new Float64Array(r1 - r0);
  const eaps = new Float64Array(r1 - r0);
  const counts = new Int32Array(sim.setup.params.length);
  for (let r = r0; r < r1; r++) {
    const rng = rngFor(SEEDS.VALIDATION, checkSalt(scene.name, sim.k, theta, r));
    const t = theta === "normal" ? normal(rng) : theta;
    const draw = drawReplication(sim.setup, rng, sim.positions.length, scene.error);
    correctCounts(sim, draw, trueDifficulties(sim, draw.truth), t, scene.unanswered, counts);
    thetas[r - r0] = t;
    eaps[r - r0] = countEap(sim.scorer, counts, sim.presented).theta;
  }
  return { theta: thetas, eap: eaps };
}
