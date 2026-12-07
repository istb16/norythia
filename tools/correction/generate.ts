import { readFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { Worker } from "node:worker_threads";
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
import {
  CAT_RULE_VERSION,
  applyCatResponse,
  createCatWalk,
  makeCatBank,
  selectCatItem,
  truncateCatWalk,
  type CatBank,
  type CatWalk,
} from "../../src/core/irt/cat.ts";
import { correctionInputsHash, correctionTablesHash, fnv1a64 } from "../../src/core/irt/correction.ts";
import { makeGrid } from "../../src/core/irt/eap.ts";
import { logP, logQ, probability } from "../../src/core/irt/model.ts";
import { rngFor } from "../../src/core/irt/rng.ts";
import { SESSION_MODES, formLength, structureCount, type SessionMode } from "../../src/core/session/engine.ts";
import { DATA_VERSION, FILE_NAMES } from "../items/generate.ts";

/** Master seed of the table streams. Replication r draws from `rngFor(CORRECTION_SEED, "table:<r>")`. */
export const CORRECTION_SEED = 382_026;
/** Simulated sessions; each gives one value of both versions' tables. */
export const CORRECTION_REPLICATIONS = 80_000;
/** Probability in each tail of the stored quantiles. */
export const CORRECTION_TAIL = 0.025;
/** Distance between true-θ nodes; they span the quadrature range. */
export const NODE_STEP = 0.1;
/** Decimals of the stored numbers. */
export const DECIMALS = 4;
/** Largest move of a value by the monotone repair, in Monte Carlo standard errors of that value. */
export const REPAIR_SE_LIMIT = 3;
/** Decimals of the pre-repair values in the generation record. */
export const RECORD_DECIMALS = 6;

const SCALE = 10 ** DECIMALS;
const UINT32_RANGE = 4294967296;

export const DATA_DIR = new URL("../../public/data/", import.meta.url);
/** The generation record: committed beside the generator, not served. */
export const RECORD_URL = new URL("./generation-record.json", import.meta.url);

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
  const structures = structureCount({ items });
  if (model.cat.shortItems >= structures) {
    throw new Error(`cat.shortItems ${model.cat.shortItems} must be below the ${structures} structures`);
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

/**
 * Largest value with `DECIMALS` decimals that is at most `x`. `x · SCALE` can
 * miss the integer in either direction (0.0003 · 10⁴ = 2.9999999999999996),
 * so the step is checked both ways against `x` itself.
 */
export function roundDown(x: number): number {
  let k = Math.floor(x * SCALE);
  if ((k + 1) / SCALE <= x) k += 1;
  if (k / SCALE > x) k -= 1;
  return k / SCALE;
}

/** Smallest value with `DECIMALS` decimals that is at least `x`; the mirror of `roundDown`. */
export function roundUp(x: number): number {
  let k = Math.ceil(x * SCALE);
  if ((k - 1) / SCALE >= x) k -= 1;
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
  /** The bank in id order; responses refer to these indices (the same as `CatBank`'s). */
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
 * `correct[n]` is the answer to `indices[n]` (a boolean or 0/1).
 */
export function fastEap(eap: FastEap, indices: ArrayLike<number>, correct: ArrayLike<boolean | number>): number {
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

/**
 * The EAP of the walk's first `n` responses, summed in id order as
 * `estimateEap` does.
 */
export function walkEap(eap: FastEap, walk: CatWalk, n: number): number {
  const order = Array.from({ length: n }, (_, i) => i).sort((x, y) => (walk.items[x] ?? 0) - (walk.items[y] ?? 0));
  return fastEap(
    eap,
    order.map((i) => walk.items[i] ?? 0),
    order.map((i) => walk.correct[i] ?? 0),
  );
}

/**
 * Brings `walk` to `length` responses where the answer to item j is
 * `answer(j)`. The steps whose answers are unchanged are kept (the path
 * depends only on the seed and the answers, so they would be chosen again);
 * the walk is cut back at the first changed answer and continued by the rule.
 * Returns the number of steps kept.
 */
export function advanceWalk(walk: CatWalk, seed: number, topK: number, length: number, answer: (j: number) => boolean): number {
  let kept = 0;
  while (kept < walk.n && answer(walk.items[kept] ?? -1) === (walk.correct[kept] === 1)) kept++;
  truncateCatWalk(walk, kept);
  while (walk.n < length) {
    const item = selectCatItem(walk, seed, topK);
    if (item < 0) throw new Error("no candidate left");
    applyCatResponse(walk, item, answer(item));
  }
  return kept;
}

/** Everything the table simulation needs, built once per thread. */
export interface Simulation {
  bank: CatBank;
  eap: FastEap;
  theta: readonly number[];
  /** P of item j at node k, at j·nodes + k. */
  p: Float64Array;
  standardLength: number;
  shortLength: number;
  topK: number;
}

export function makeSimulation(inputs: CorrectionInputs, theta: readonly number[]): Simulation {
  const bank = makeCatBank(inputs.items.items, inputs.model.quadrature);
  const eap = makeFastEap(inputs);
  if (eap.items.some((item, j) => bank.ids[j] !== item.id)) throw new Error("the bank and the EAP tables differ in order");
  const nodes = theta.length;
  const p = new Float64Array(eap.items.length * nodes);
  eap.items.forEach((item, j) => {
    theta.forEach((t, k) => {
      p[j * nodes + k] = probability(t, item.a, item.b, item.c);
    });
  });
  return {
    bank,
    eap,
    theta,
    p,
    standardLength: formLength(inputs, "standard"),
    shortLength: formLength(inputs, "short"),
    topK: inputs.model.cat.topK,
  };
}

export interface ReplicationDraw {
  /** The uint32 session seed the selection draws from. */
  sessionSeed: number;
  /** One uniform per bank item in id order; item j is correct iff its uniform is below P_j(θ). */
  uniforms: Float64Array;
}

/** Replication `r`: a session seed, then one uniform per bank item. It depends only on `(CORRECTION_SEED, r)`. */
export function replicationDraw(itemCount: number, r: number): ReplicationDraw {
  const rng = rngFor(CORRECTION_SEED, `table:${r}`);
  const sessionSeed = Math.floor(rng() * UINT32_RANGE);
  const uniforms = new Float64Array(itemCount);
  for (let j = 0; j < itemCount; j++) uniforms[j] = rng();
  return { sessionSeed, uniforms };
}

/** One EAP per replication at each node, for both versions. */
export type SimulatedTables = Record<SessionMode, Float64Array[]>;

/**
 * EAPs of replications `r0 .. r1 − 1` at every node. Each replication is one
 * simulated standard session per node, with the answers from its uniforms
 * (common random numbers); the short EAP is taken after the first
 * `shortLength` items of the same session. Nodes run in ascending θ and each
 * reuses the previous node's steps up to the first changed answer.
 */
export function simulateReplications(sim: Simulation, r0: number, r1: number): SimulatedTables {
  const { bank, eap, theta, p, standardLength, shortLength, topK } = sim;
  const nodes = theta.length;
  const count = r1 - r0;
  const out: SimulatedTables = {
    standard: theta.map(() => new Float64Array(count)),
    short: theta.map(() => new Float64Array(count)),
  };
  const walk = createCatWalk(bank);
  for (let r = r0; r < r1; r++) {
    const { sessionSeed, uniforms } = replicationDraw(bank.ids.length, r);
    truncateCatWalk(walk, 0);
    let shortEap = NaN;
    let standardEap = NaN;
    for (let k = 0; k < nodes; k++) {
      const answer = (j: number) => (uniforms[j] ?? 1) < (p[j * nodes + k] ?? 0);
      const before = walk.n;
      const kept = advanceWalk(walk, sessionSeed, topK, standardLength, answer);
      if (kept < before || before === 0) {
        if (kept < shortLength || before === 0) shortEap = walkEap(eap, walk, shortLength);
        standardEap = walkEap(eap, walk, standardLength);
      }
      (out.short[k] as Float64Array)[r - r0] = shortEap;
      (out.standard[k] as Float64Array)[r - r0] = standardEap;
    }
  }
  return out;
}

export interface SimulateOptions {
  replications?: number;
  theta?: readonly number[];
  /** Worker threads; 1 runs in this thread. Defaults to `availableParallelism()`. */
  workers?: number;
}

/** Replications per task handed to a worker. */
const CHUNK = 500;

/** Runs `simulateReplications` over `[0, replications)` in this thread. */
export function simulateTables(inputs: CorrectionInputs, options: SimulateOptions = {}): SimulatedTables {
  const theta = options.theta ?? trueThetaNodes(inputs.model);
  return simulateReplications(makeSimulation(inputs, theta), 0, options.replications ?? CORRECTION_REPLICATIONS);
}

/** Message to a worker: simulate replications `r0 .. r1 − 1`. */
export interface WorkerTask {
  r0: number;
  r1: number;
}
/** What a worker is started with. */
export interface WorkerSetup {
  inputs: CorrectionInputs;
  theta: number[];
}
/** A worker's reply: the task and its tables. */
export interface WorkerReply extends WorkerTask {
  tables: SimulatedTables;
}

/**
 * Like `simulateTables`, split across worker threads by replication. Every
 * replication has its own stream, so the result does not depend on the
 * number of workers.
 */
export async function simulateTablesParallel(inputs: CorrectionInputs, options: SimulateOptions = {}): Promise<SimulatedTables> {
  const theta = [...(options.theta ?? trueThetaNodes(inputs.model))];
  const replications = options.replications ?? CORRECTION_REPLICATIONS;
  const workers = Math.max(1, Math.min(options.workers ?? availableParallelism(), Math.ceil(replications / CHUNK)));
  if (workers === 1) return simulateTables(inputs, { replications, theta });

  const out: SimulatedTables = {
    standard: theta.map(() => new Float64Array(replications)),
    short: theta.map(() => new Float64Array(replications)),
  };
  const tasks: WorkerTask[] = [];
  for (let r0 = 0; r0 < replications; r0 += CHUNK) tasks.push({ r0, r1: Math.min(replications, r0 + CHUNK) });
  const setup: WorkerSetup = { inputs, theta };
  const pool = Array.from({ length: workers }, () => new Worker(new URL("./worker.ts", import.meta.url), { workerData: setup }));
  try {
    await Promise.all(
      pool.map(
        (worker) =>
          new Promise<void>((resolve, reject) => {
            const next = () => {
              const task = tasks.shift();
              if (!task) {
                resolve();
                return;
              }
              worker.postMessage(task);
            };
            worker.on("message", (reply: WorkerReply) => {
              for (const mode of SESSION_MODES) {
                reply.tables[mode].forEach((values, k) => (out[mode][k] as Float64Array).set(values, reply.r0));
              }
              next();
            });
            worker.on("error", reject);
            worker.on("exit", (code) => {
              if (code !== 0) reject(new Error(`a worker stopped with code ${code}`));
            });
            next();
          }),
      ),
    );
  } finally {
    await Promise.all(pool.map((worker) => worker.terminate()));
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

/** Pool-adjacent-violators: the non-decreasing sequence closest to `values` in least squares. */
export function poolAdjacentViolators(values: readonly number[]): number[] {
  const level: number[] = [];
  const weight: number[] = [];
  for (const x of values) {
    level.push(x);
    weight.push(1);
    while (level.length > 1 && (level[level.length - 2] ?? NaN) > (level[level.length - 1] ?? NaN)) {
      const w2 = weight.pop() ?? 0;
      const v2 = level.pop() ?? NaN;
      const w1 = weight.pop() ?? 0;
      const v1 = level.pop() ?? NaN;
      level.push((v1 * w1 + v2 * w2) / (w1 + w2));
      weight.push(w1 + w2);
    }
  }
  return level.flatMap((x, i) => Array.from({ length: weight[i] ?? 0 }, () => x));
}

/** Each value replaced by the smallest value at or after it: only lowers values. */
export function runningMinFromRight(values: readonly number[]): number[] {
  const out = [...values];
  for (let k = out.length - 2; k >= 0; k--) out[k] = Math.min(out[k] ?? NaN, out[k + 1] ?? NaN);
  return out;
}

/** Each value replaced by the largest value at or before it: only raises values. */
export function runningMaxFromLeft(values: readonly number[]): number[] {
  const out = [...values];
  for (let k = 1; k < out.length; k++) out[k] = Math.max(out[k] ?? NaN, out[k - 1] ?? NaN);
  return out;
}

/** Number of nodes where a curve falls below the node before it. */
export function countViolations(values: readonly number[]): number {
  let count = 0;
  for (let k = 1; k < values.length; k++) if ((values[k] ?? NaN) < (values[k - 1] ?? NaN)) count++;
  return count;
}

export const CURVES = ["mean", "lower", "upper"] as const;
export type Curve = (typeof CURVES)[number];

/** What the monotone repair did to one curve. */
export interface CurveRepair {
  /** Nodes where the curve fell before the repair. */
  violations: number;
  /** Nodes the repair changed, with their values before it (`RECORD_DECIMALS` decimals). */
  nodes: { index: number; before: number }[];
}
export type FormRepairs = Record<Curve, CurveRepair>;

/** The committed record of a generation; `--check` recomputes it. */
export interface GenerationRecord {
  ruleVersion: string;
  /** FNV-1a over the paths of `fingerprintSessions()`. */
  pathDigest: string;
  repairs: Record<SessionMode, FormRepairs>;
}

const SE_KEY: Record<Curve, "meanSe" | "lowerSe" | "upperSe"> = { mean: "meanSe", lower: "lowerSe", upper: "upperSe" };

export function roundRecord(x: number): number {
  const scale = 10 ** RECORD_DECIMALS;
  return Math.round(x * scale) / scale;
}

/**
 * Makes the three curves non-decreasing before rounding: the mean by
 * pool-adjacent-violators, the lower curve by a running minimum from the
 * right and the upper one by a running maximum from the left, so both
 * quantile repairs only widen intervals. Throws if a value moves by more than
 * `REPAIR_SE_LIMIT` Monte Carlo standard errors of its node, or if
 * lower < mean < upper fails anywhere after the repair.
 */
export function repairCurves(form: string, nodes: readonly NodeSummary[]): { repaired: NodeSummary[]; repairs: FormRepairs } {
  const raw: Record<Curve, number[]> = {
    mean: nodes.map((s) => s.mean),
    lower: nodes.map((s) => s.lower),
    upper: nodes.map((s) => s.upper),
  };
  const fixed: Record<Curve, number[]> = {
    mean: poolAdjacentViolators(raw.mean),
    lower: runningMinFromRight(raw.lower),
    upper: runningMaxFromLeft(raw.upper),
  };
  const repairs = {} as FormRepairs;
  for (const curve of CURVES) {
    const changed: CurveRepair["nodes"] = [];
    raw[curve].forEach((before, k) => {
      const after = fixed[curve][k] ?? NaN;
      if (after === before) return;
      const node = nodes[k] as NodeSummary;
      const limit = REPAIR_SE_LIMIT * node[SE_KEY[curve]];
      if (!(Math.abs(after - before) <= limit)) {
        throw new Error(
          `${form} ${curve} at θ ${node.theta}: the monotone repair moves ${before} to ${after}, more than ${REPAIR_SE_LIMIT} Monte Carlo SE (${limit})`,
        );
      }
      changed.push({ index: k, before: roundRecord(before) });
    });
    repairs[curve] = { violations: countViolations(raw[curve]), nodes: changed };
  }
  const repaired = nodes.map((s, k) => ({
    ...s,
    mean: fixed.mean[k] ?? NaN,
    lower: fixed.lower[k] ?? NaN,
    upper: fixed.upper[k] ?? NaN,
  }));
  for (const s of repaired) {
    if (!(s.lower < s.mean && s.mean < s.upper)) {
      throw new Error(`${form} at θ ${s.theta}: lower ${s.lower}, mean ${s.mean}, upper ${s.upper} are not strictly ordered`);
    }
  }
  return { repaired, repairs };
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

/** Number of seeds in the path fingerprint. */
export const FINGERPRINT_SEED_COUNT = 200;
/** The seeds of the path fingerprint: the ends, 1, and seeds drawn from `CORRECTION_SEED`. */
export function fingerprintSeeds(): number[] {
  const drawn = Array.from({ length: FINGERPRINT_SEED_COUNT - 3 }, (_, i) =>
    Math.floor(rngFor(CORRECTION_SEED, `fingerprint:${i}`)() * UINT32_RANGE),
  );
  return [0, 1, 4294967295, ...drawn];
}

/** Answer patterns of the path fingerprint, by step number. */
export const FINGERPRINT_PATTERNS = ["all-correct", "all-incorrect", "random"] as const;

/**
 * The administered standard-version paths (item ids) of every fingerprint
 * seed under every pattern; the random pattern answers step n with the n-th
 * draw of `rngFor(seed, "fingerprint-answers")` below 0.5.
 */
export function fingerprintPaths(inputs: CorrectionInputs): string[][] {
  const bank = makeCatBank(inputs.items.items, inputs.model.quadrature);
  const length = formLength(inputs, "standard");
  const { topK } = inputs.model.cat;
  const paths: string[][] = [];
  for (const seed of fingerprintSeeds()) {
    for (const pattern of FINGERPRINT_PATTERNS) {
      const rng = rngFor(seed, "fingerprint-answers");
      const walk = createCatWalk(bank);
      while (walk.n < length) {
        const item = selectCatItem(walk, seed, topK);
        const correct = pattern === "all-correct" ? true : pattern === "all-incorrect" ? false : rng() < 0.5;
        applyCatResponse(walk, item, correct);
      }
      paths.push(Array.from(walk.items.subarray(0, length), (j) => bank.ids[j] ?? ""));
    }
  }
  return paths;
}

export function pathDigest(inputs: CorrectionInputs): string {
  return fnv1a64(JSON.stringify(fingerprintPaths(inputs)));
}

export interface CorrectionBuild {
  file: CorrectionFile;
  record: GenerationRecord;
  /** Node summaries before the repair. */
  raw: Record<SessionMode, NodeSummary[]>;
  /** Node summaries after the repair, before rounding. */
  summaries: Record<SessionMode, NodeSummary[]>;
}

/** Simulates both versions and builds `correction.v1.json` and the generation record. */
export async function buildCorrection(inputs: CorrectionInputs = readInputs(), options: SimulateOptions = {}): Promise<CorrectionBuild> {
  const theta = options.theta ? [...options.theta] : trueThetaNodes(inputs.model);
  const replications = options.replications ?? CORRECTION_REPLICATIONS;
  const tables = await simulateTablesParallel(inputs, { ...options, theta, replications });
  const raw = {} as Record<SessionMode, NodeSummary[]>;
  const summaries = {} as Record<SessionMode, NodeSummary[]>;
  const repairs = {} as Record<SessionMode, FormRepairs>;
  for (const form of SESSION_MODES) {
    raw[form] = tables[form].map((x, k) => summarizeNode(theta[k] ?? NaN, x));
    const result = repairCurves(form, raw[form]);
    summaries[form] = result.repaired;
    repairs[form] = result.repairs;
  }
  const forms = {
    standard: toForm(formLength(inputs, "standard"), summaries.standard),
    short: toForm(formLength(inputs, "short"), summaries.short),
  };
  const method = {
    seed: CORRECTION_SEED,
    replications,
    tail: CORRECTION_TAIL,
    inputsHash: correctionInputsHash(inputs.items.items, inputs.model),
    tablesHash: "",
  };
  method.tablesHash = correctionTablesHash({ method, theta, forms });
  const file: CorrectionFile = { schemaVersion: SCHEMA_VERSION, dataVersion: DATA_VERSION, method, theta, forms };
  v.parse(CorrectionFileSchema, file);
  const record: GenerationRecord = { ruleVersion: CAT_RULE_VERSION, pathDigest: pathDigest(inputs), repairs };
  return { file, record, raw, summaries };
}

/** Largest difference allowed between a committed and a regenerated table value or pre-repair value. */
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
    for (const curve of CURVES) {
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

/** The committed generation record, or null when it is missing or not JSON. */
export function readRecord(url: URL = RECORD_URL): unknown {
  try {
    return JSON.parse(readFileSync(url, "utf8")) as unknown;
  } catch {
    return null;
  }
}

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null;

/**
 * Differences between the committed generation record and a regeneration:
 * the rule version, the path digest and every curve's list of repaired nodes
 * must be equal, the violation counts too, and every pre-repair value must be
 * within `tolerance`.
 */
export function compareRecord(committed: unknown, generated: GenerationRecord, tolerance: number = CHECK_TOLERANCE): string[] {
  if (!isRecord(committed)) return ["the committed generation record is missing or not an object"];
  const out: string[] = [];
  if (committed.ruleVersion !== generated.ruleVersion) {
    out.push(`ruleVersion: committed ${JSON.stringify(committed.ruleVersion)}, generated ${JSON.stringify(generated.ruleVersion)}`);
  }
  if (committed.pathDigest !== generated.pathDigest) {
    out.push(`pathDigest: committed ${JSON.stringify(committed.pathDigest)}, generated ${JSON.stringify(generated.pathDigest)}`);
  }
  // A damaged shape is reported as such, even where the generated list is empty.
  if (!isRecord(committed.repairs)) {
    out.push(`repairs: committed ${JSON.stringify(committed.repairs)} is not an object`);
    return out;
  }
  const repairs = committed.repairs;
  for (const form of SESSION_MODES) {
    const formRepairs = repairs[form];
    if (!isRecord(formRepairs)) {
      out.push(`repairs.${form}: committed ${JSON.stringify(formRepairs)} is not an object`);
      continue;
    }
    for (const curve of CURVES) {
      const label = `repairs.${form}.${curve}`;
      const c = formRepairs[curve];
      if (!isRecord(c)) {
        out.push(`${label}: committed ${JSON.stringify(c)} is not an object`);
        continue;
      }
      const g = generated.repairs[form][curve];
      if (c.violations !== g.violations) out.push(`${label}.violations: committed ${JSON.stringify(c.violations)}, generated ${g.violations}`);
      if (!Array.isArray(c.nodes) || !c.nodes.every((n) => isRecord(n) && typeof n.index === "number")) {
        out.push(`${label}.nodes: committed ${JSON.stringify(c.nodes)} is not a list of nodes with an index`);
        continue;
      }
      const nodes = c.nodes as Record<string, unknown>[];
      const indices = nodes.map((n) => n.index);
      const expected = g.nodes.map((n) => n.index);
      if (JSON.stringify(indices) !== JSON.stringify(expected)) {
        out.push(`${label}: committed repaired nodes ${JSON.stringify(indices)}, generated ${JSON.stringify(expected)}`);
        continue;
      }
      g.nodes.forEach((n, i) => {
        const before = nodes[i]?.before;
        if (!(typeof before === "number" && Math.abs(before - n.before) <= tolerance)) {
          out.push(`${label} node ${n.index}: committed value before repair ${JSON.stringify(before)}, generated ${n.before}`);
        }
      });
    }
  }
  return out;
}
