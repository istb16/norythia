import { readFileSync } from "node:fs";
import * as v from "valibot";
import {
  CorrectionFileSchema,
  ItemsFileSchema,
  ModelSchema,
  SCHEMA_VERSION,
  type CorrectionFile,
  type CorrectionForm,
  type Item,
  type ItemsFile,
  type Model,
} from "../../src/core/data/schemas.ts";
import { correctionInputsHash, correctionTablesHash } from "../../src/core/irt/correction.ts";
import { makeGrid } from "../../src/core/irt/eap.ts";
import { logP, logQ, probability } from "../../src/core/irt/model.ts";
import { rngFor } from "../../src/core/irt/rng.ts";
import { SESSION_MODES, formLength, type SessionMode } from "../../src/core/session/engine.ts";
import { formOrder } from "../../src/core/session/form.ts";
import { DATA_VERSION, FILE_NAMES } from "../items/generate.ts";

/** Master seed of the table streams. Each replication draws from `rngFor(CORRECTION_SEED, "table:<form>:<r>")`. */
export const CORRECTION_SEED = 382_026;
/** Simulated sessions per form. */
export const CORRECTION_REPLICATIONS = 40_000;
/** Probability in each tail of the stored quantiles. */
export const CORRECTION_TAIL = 0.025;
/** Distance between true-θ nodes; they span the quadrature range. */
export const NODE_STEP = 0.1;
/** Decimals of the stored numbers. */
export const DECIMALS = 4;

const SCALE = 10 ** DECIMALS;
const UINT32_RANGE = 4294967296;

export const DATA_DIR = new URL("../../public/data/", import.meta.url);

export interface CorrectionInputs {
  items: ItemsFile;
  model: Model;
}

function readJson(name: string, dir: URL): unknown {
  return JSON.parse(readFileSync(new URL(name, dir), "utf8")) as unknown;
}

/** The committed items and model, validated, with their versions equal to `DATA_VERSION`. */
export function readInputs(dir: URL = DATA_DIR): CorrectionInputs {
  const items = v.parse(ItemsFileSchema, readJson(FILE_NAMES.items, dir));
  const model = v.parse(ModelSchema, readJson(FILE_NAMES.model, dir));
  for (const [name, file] of [
    [FILE_NAMES.items, items],
    [FILE_NAMES.model, model],
  ] as const) {
    if (file.schemaVersion !== SCHEMA_VERSION || file.dataVersion !== DATA_VERSION) {
      throw new Error(`${name} has version ${file.schemaVersion}/${file.dataVersion}, expected ${SCHEMA_VERSION}/${DATA_VERSION}`);
    }
  }
  if (items.items.length % model.form.blockSize !== 0) {
    throw new Error(`${items.items.length} items is not a multiple of the block size ${model.form.blockSize}`);
  }
  return { items, model };
}

/** True-θ nodes: the quadrature range in steps of `NODE_STEP`. */
export function trueThetaNodes(model: Pick<Model, "quadrature">): number[] {
  const { min, max } = model.quadrature;
  const steps = Math.round((max - min) / NODE_STEP);
  if (steps < 1 || Math.abs(steps * NODE_STEP - (max - min)) > 1e-9) {
    throw new Error(`the quadrature range ${min} to ${max} is not a whole number of ${NODE_STEP} steps`);
  }
  return makeGrid({ min, max, points: steps + 1 }).map((x) => Math.round(x * SCALE) / SCALE);
}

/** Nearest value with `DECIMALS` decimals. */
export function roundNearest(x: number): number {
  return Math.round(x * SCALE) / SCALE;
}

/** Largest value with `DECIMALS` decimals that is at most `x`. */
export function roundDown(x: number): number {
  let k = Math.floor(x * SCALE);
  if (k / SCALE > x) k -= 1;
  return k / SCALE;
}

/** Smallest value with `DECIMALS` decimals that is at least `x`. */
export function roundUp(x: number): number {
  let k = Math.ceil(x * SCALE);
  if (k / SCALE < x) k += 1;
  return k / SCALE;
}

/**
 * Lower and upper `tail` quantiles: with t = floor(tail·R) on the values
 * sorted numerically, `sorted[t]` and `sorted[R − 1 − t]`. At most t values
 * lie strictly below the lower one and at most t strictly above the upper one.
 */
export function tailQuantiles(values: ArrayLike<number>, tail: number): { lower: number; upper: number } {
  const sorted = Float64Array.from(values).sort();
  return tailQuantilesOfSorted(sorted, tail);
}

function tailQuantilesOfSorted(sorted: Float64Array, tail: number): { lower: number; upper: number } {
  const n = sorted.length;
  const t = Math.floor(tail * n);
  if (n === 0 || t > n - 1 - t) throw new RangeError(`cannot take ${tail} tails of ${n} values`);
  return { lower: sorted[t] ?? NaN, upper: sorted[n - 1 - t] ?? NaN };
}

/** Code-unit order, as `estimateEap` sums responses. */
function byId(x: { id: string }, y: { id: string }): number {
  return x.id < y.id ? -1 : x.id > y.id ? 1 : 0;
}

/**
 * The EAP of `estimateEap` with the per-item log-probabilities on the grid
 * computed once. Responses are summed in item-id order and every step uses
 * the same arithmetic, so the result is the same number.
 */
export interface FastEap {
  /** The bank in id order; responses refer to these indices. */
  items: readonly Item[];
  grid: Float64Array;
  /** `logP` and `logQ` of item `j` at grid node `g`, at `j·G + g`. */
  logP: Float64Array;
  logQ: Float64Array;
}

export function makeFastEap(inputs: CorrectionInputs): FastEap {
  const items = [...inputs.items.items].sort(byId);
  const grid = Float64Array.from(makeGrid(inputs.model.quadrature));
  const g = grid.length;
  const lp = new Float64Array(items.length * g);
  const lq = new Float64Array(items.length * g);
  items.forEach((item, j) => {
    grid.forEach((theta, k) => {
      lp[j * g + k] = logP(theta, item.a, item.b, item.c);
      lq[j * g + k] = logQ(theta, item.a, item.b, item.c);
    });
  });
  return { items, grid, logP: lp, logQ: lq };
}

/**
 * EAP for answers to the items at `indices` (ascending, so in id order);
 * `correct[n]` is the answer to `indices[n]`.
 */
export function fastEap(eap: FastEap, indices: ArrayLike<number>, correct: ArrayLike<boolean>): number {
  const { grid, logP: lp, logQ: lq } = eap;
  const g = grid.length;
  const logWeights = new Float64Array(g);
  let peak = -Infinity;
  for (let k = 0; k < g; k++) {
    let sum = 0;
    for (let n = 0; n < indices.length; n++) {
      const at = (indices[n] ?? 0) * g + k;
      sum += correct[n] ? (lp[at] ?? NaN) : (lq[at] ?? NaN);
    }
    const theta = grid[k] ?? NaN;
    const lw = sum - 0.5 * theta * theta;
    logWeights[k] = lw;
    if (lw > peak) peak = lw;
  }
  let total = 0;
  for (let k = 0; k < g; k++) {
    const w = Math.exp((logWeights[k] ?? NaN) - peak);
    logWeights[k] = w;
    total += w;
  }
  let mean = 0;
  for (let k = 0; k < g; k++) {
    mean += ((logWeights[k] ?? NaN) / total) * (grid[k] ?? NaN);
  }
  return mean;
}

export interface ReplicationDraw {
  /** The uint32 session seed the item set comes from. */
  sessionSeed: number;
  /** The form's items, as indices into `FastEap.items`, ascending. */
  indices: number[];
  /** One uniform per item of `indices`, in the same order; reused at every node. */
  uniforms: number[];
}

/**
 * Replication `r` of `form`: a session seed, the form's items from the
 * shipped `formOrder`, and one uniform per item. It depends only on
 * `(CORRECTION_SEED, form, r)`.
 */
export function replicationDraw(
  inputs: CorrectionInputs,
  eap: FastEap,
  form: SessionMode,
  r: number,
): ReplicationDraw {
  const rng = rngFor(CORRECTION_SEED, `table:${form}:${r}`);
  const sessionSeed = Math.floor(rng() * UINT32_RANGE);
  const ids = formOrder(inputs.items.items, sessionSeed, inputs.model.form.blockSize).slice(0, formLength(inputs, form));
  const index = new Map(eap.items.map((item, j) => [item.id, j]));
  const indices = ids.map((id) => index.get(id) ?? -1).sort((x, y) => x - y);
  if (indices.includes(-1)) throw new Error("form order returned an unknown item");
  const uniforms = indices.map(() => rng());
  return { sessionSeed, indices, uniforms };
}

export interface SimulateOptions {
  replications?: number;
  theta?: readonly number[];
}

/**
 * EAPs of `replications` simulated sessions at each true-θ node: entry `k` holds
 * one EAP per replication at `theta[k]`. Item i is correct iff its uniform is
 * below P_i(θ_k), so every replication's curve rises with θ (common random
 * numbers). Equal answer patterns at neighbouring nodes share one EAP.
 */
export function simulateForm(inputs: CorrectionInputs, form: SessionMode, options: SimulateOptions = {}): Float64Array[] {
  const replications = options.replications ?? CORRECTION_REPLICATIONS;
  const theta = options.theta ?? trueThetaNodes(inputs.model);
  const eap = makeFastEap(inputs);
  const nodes = theta.length;
  // P of item j at node k, at j·nodes + k.
  const p = new Float64Array(eap.items.length * nodes);
  eap.items.forEach((item, j) => {
    theta.forEach((t, k) => {
      p[j * nodes + k] = probability(t, item.a, item.b, item.c);
    });
  });
  const out = theta.map(() => new Float64Array(replications));
  for (let r = 0; r < replications; r++) {
    const { indices, uniforms } = replicationDraw(inputs, eap, form, r);
    let previous: boolean[] | null = null;
    let previousEap = -Infinity;
    for (let k = 0; k < nodes; k++) {
      const correct = indices.map((j, n) => (uniforms[n] ?? 1) < (p[j * nodes + k] ?? 0));
      let value = previousEap;
      if (previous === null || correct.some((c, n) => c !== previous?.[n])) {
        value = fastEap(eap, indices, correct);
        if (value < previousEap) throw new Error(`replication ${r} of ${form} falls at node ${k}`);
      }
      (out[k] as Float64Array)[r] = value;
      previous = correct;
      previousEap = value;
    }
  }
  return out;
}

export interface NodeSummary {
  theta: number;
  mean: number;
  sd: number;
  lower: number;
  upper: number;
  /** Monte Carlo standard errors of the three numbers. */
  meanSe: number;
  lowerSe: number;
  upperSe: number;
}

/**
 * Mean, quantiles and their Monte Carlo standard errors at one node. A
 * quantile's error is half the spread of the order statistics one binomial
 * standard deviation of the rank either side.
 */
export function summarizeNode(theta: number, values: Float64Array, tail: number = CORRECTION_TAIL): NodeSummary {
  const n = values.length;
  let sum = 0;
  for (const x of values) sum += x;
  const mean = sum / n;
  let ss = 0;
  for (const x of values) ss += (x - mean) * (x - mean);
  const sd = n > 1 ? Math.sqrt(ss / (n - 1)) : 0;
  const sorted = Float64Array.from(values).sort();
  const { lower, upper } = tailQuantilesOfSorted(sorted, tail);
  const t = Math.floor(tail * n);
  const h = Math.ceil(Math.sqrt(n * tail * (1 - tail)));
  const at = (i: number) => sorted[Math.min(n - 1, Math.max(0, i))] ?? NaN;
  return {
    theta,
    mean,
    sd,
    lower,
    upper,
    meanSe: sd / Math.sqrt(n),
    lowerSe: (at(t + h) - at(t - h)) / 2,
    upperSe: (at(n - 1 - t + h) - at(n - 1 - t - h)) / 2,
  };
}

/** Throws unless the curves rise and lower < mean < upper at every node, before rounding. */
export function assertTables(form: string, nodes: readonly NodeSummary[]): void {
  nodes.forEach((s, k) => {
    if (!(s.lower < s.mean && s.mean < s.upper)) {
      throw new Error(`${form} at θ ${s.theta}: lower ${s.lower}, mean ${s.mean}, upper ${s.upper} are not strictly ordered`);
    }
    const prev = nodes[k - 1];
    if (prev && !(prev.mean <= s.mean && prev.lower <= s.lower && prev.upper <= s.upper)) {
      throw new Error(`${form}: a curve falls between θ ${prev.theta} and ${s.theta}`);
    }
  });
}

/** Mean to the nearest stored decimal, lower rounded down, upper rounded up. */
export function toForm(items: number, nodes: readonly NodeSummary[]): CorrectionForm {
  return {
    items,
    mean: nodes.map((s) => roundNearest(s.mean)),
    lower: nodes.map((s) => roundDown(s.lower)),
    upper: nodes.map((s) => roundUp(s.upper)),
  };
}

export interface CorrectionBuild {
  file: CorrectionFile;
  summaries: Record<SessionMode, NodeSummary[]>;
}

/** Simulates both forms and builds `correction.v1.json`. */
export function buildCorrection(inputs: CorrectionInputs = readInputs()): CorrectionBuild {
  const theta = trueThetaNodes(inputs.model);
  const summaries = {} as Record<SessionMode, NodeSummary[]>;
  for (const form of SESSION_MODES) {
    const values = simulateForm(inputs, form, { theta });
    summaries[form] = values.map((x, k) => summarizeNode(theta[k] ?? NaN, x));
    assertTables(form, summaries[form]);
  }
  const forms = {
    standard: toForm(formLength(inputs, "standard"), summaries.standard),
    short: toForm(formLength(inputs, "short"), summaries.short),
  };
  const method = {
    seed: CORRECTION_SEED,
    replications: CORRECTION_REPLICATIONS,
    tail: CORRECTION_TAIL,
    inputsHash: correctionInputsHash(inputs.items.items, inputs.model),
    tablesHash: "",
  };
  method.tablesHash = correctionTablesHash({ method, theta, forms });
  const file: CorrectionFile = { schemaVersion: SCHEMA_VERSION, dataVersion: DATA_VERSION, method, theta, forms };
  v.parse(CorrectionFileSchema, file);
  return { file, summaries };
}

/** Largest difference allowed between a committed and a regenerated table value. */
export const CHECK_TOLERANCE = 1e-3;

/**
 * Differences between the committed file and a regeneration: the structure,
 * versions, method constants, nodes and item counts must be equal, the
 * committed `tablesHash` must match its own tables, and every table value
 * must be within `tolerance`. An empty list means no drift.
 */
export function compareCorrection(committed: unknown, generated: CorrectionFile, tolerance: number = CHECK_TOLERANCE): string[] {
  const parsed = v.safeParse(CorrectionFileSchema, committed);
  if (!parsed.success) return [`the committed file fails its schema: ${parsed.issues[0]?.message ?? "invalid"}`];
  const c = parsed.output;
  const out: string[] = [];
  const same = (label: string, x: unknown, y: unknown) => {
    if (JSON.stringify(x) !== JSON.stringify(y)) out.push(`${label}: committed ${JSON.stringify(x)}, generated ${JSON.stringify(y)}`);
  };
  same("schemaVersion", c.schemaVersion, generated.schemaVersion);
  same("dataVersion", c.dataVersion, generated.dataVersion);
  same("method.seed", c.method.seed, generated.method.seed);
  same("method.replications", c.method.replications, generated.method.replications);
  same("method.tail", c.method.tail, generated.method.tail);
  same("method.inputsHash", c.method.inputsHash, generated.method.inputsHash);
  if (c.method.tablesHash !== correctionTablesHash(c)) out.push("method.tablesHash does not match the committed tables");
  same("theta", c.theta, generated.theta);
  for (const form of SESSION_MODES) {
    same(`forms.${form}.items`, c.forms[form].items, generated.forms[form].items);
    for (const curve of ["mean", "lower", "upper"] as const) {
      const x = c.forms[form][curve];
      const y = generated.forms[form][curve];
      if (x.length !== y.length) {
        out.push(`forms.${form}.${curve}: committed ${x.length} values, generated ${y.length}`);
        continue;
      }
      x.forEach((value, k) => {
        const other = y[k] ?? NaN;
        if (!(Math.abs(value - other) <= tolerance)) {
          out.push(`forms.${form}.${curve}[${k}] (θ ${c.theta[k]}): committed ${value}, generated ${other}`);
        }
      });
    }
  }
  return out;
}
