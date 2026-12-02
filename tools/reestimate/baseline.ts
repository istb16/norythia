import type { CorrectionForm, Item, Model } from "../../src/core/data/schemas.ts";
import { correctEstimate } from "../../src/core/irt/correction.ts";
import { makeGrid } from "../../src/core/irt/eap.ts";
import { logP, logQ, probability } from "../../src/core/irt/model.ts";
import { rngFor } from "../../src/core/irt/rng.ts";
import { SESSION_MODES, type SessionMode } from "../../src/core/session/engine.ts";
import { repairCurves, summarizeNode, toForm, trueThetaNodes } from "../correction/generate.ts";
import { reliability } from "../correction/validate.ts";
import { formOrder } from "../precision/form.ts";
import { BASELINE } from "./rule.ts";

/**
 * The fixed-form precision baseline (#38) recomputed on a given bank (#51,
 * B3b), by the procedure fixed in `rule.ts` before the new values existed:
 * the fixed form of one item per structure (MD at even, PD at odd index), the
 * order of `formOrder`, EAP under N(0, 1), a correction table per version from
 * `BASELINE.TABLE_REPLICATIONS` sessions at the true-θ nodes, and reliability
 * and RMSE of θ* under θ ~ N(0, 1). Self-contained: it reads nothing but its
 * arguments. See docs/reference/research-notes.md, 「ずれの大きい 5 単位の再推定（#51）」.
 */

export interface PrecisionValues {
  reliability: number;
  rmse: number;
}
export type PrecisionBaseline = Record<SessionMode, PrecisionValues>;

export interface BaselineOptions {
  seed?: number;
  tableReplications?: number;
  marginalReplications?: number;
}

export interface BaselineRun {
  /** Rounded to `BASELINE.DECIMALS`, as committed. */
  values: PrecisionBaseline;
  /** Before rounding. */
  raw: PrecisionBaseline;
  forms: Record<SessionMode, CorrectionForm>;
}

const UINT32_RANGE = 4294967296;

/** One item per structure in ascending order: MD at even index, PD at odd index (the #38 fixed form). */
export function fixedFormItems(items: readonly Item[]): Item[] {
  const templates = [...new Set(items.map((i) => i.source.template))].sort((x, y) => x - y);
  return templates.map((template, s) => {
    const distractor = s % 2 === 0 ? "md" : "pd";
    const item = items.find((i) => i.source.template === template && i.source.distractor === distractor);
    if (!item) throw new Error(`no ${distractor} item for template ${template}`);
    return item;
  });
}

/** Box–Muller from two uniforms, as `validate.ts` draws θ. */
function normal(rng: () => number): number {
  const u = 1 - rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
}

interface Prepared {
  form: Item[];
  grid: Float64Array;
  /** log P and log Q of form item i at grid node g, at i·G + g. */
  lp: Float64Array;
  lq: Float64Array;
  /** −θ²/2 at each grid node. */
  logPrior: Float64Array;
  index: Map<string, number>;
}

function prepare(items: readonly Item[], model: Pick<Model, "quadrature">): Prepared {
  const form = fixedFormItems(items);
  const grid = Float64Array.from(makeGrid(model.quadrature));
  const g = grid.length;
  const lp = new Float64Array(form.length * g);
  const lq = new Float64Array(form.length * g);
  form.forEach((item, i) => {
    grid.forEach((theta, k) => {
      lp[i * g + k] = logP(theta, item.a, item.b, item.c);
      lq[i * g + k] = logQ(theta, item.a, item.b, item.c);
    });
  });
  return { form, grid, lp, lq, logPrior: grid.map((t) => -0.5 * t * t), index: new Map(form.map((item, i) => [item.id, i])) };
}

/** The EAP of a log-likelihood on the grid under N(0, 1). */
function eapOf(p: Prepared, logLik: Float64Array): number {
  const g = p.grid.length;
  let peak = -Infinity;
  for (let k = 0; k < g; k++) peak = Math.max(peak, (logLik[k] as number) + (p.logPrior[k] as number));
  let total = 0;
  let first = 0;
  for (let k = 0; k < g; k++) {
    const w = Math.exp((logLik[k] as number) + (p.logPrior[k] as number) - peak);
    total += w;
    first += w * (p.grid[k] as number);
  }
  return first / total;
}

/** Form indices in the session's order; the short version is the first `BASELINE.SHORT_ITEMS`. */
function sessionOrder(p: Prepared, sessionSeed: number): number[] {
  return formOrder(
    p.form.map((item) => ({ id: item.id, b: item.b })),
    sessionSeed,
    BASELINE.BLOCK_SIZE,
  ).map((id) => p.index.get(id) as number);
}

/** A session: its seed for the order, then one uniform per form item in form order. */
function drawSession(rng: () => number, count: number): { order: number; uniforms: Float64Array } {
  const order = Math.floor(rng() * UINT32_RANGE);
  const uniforms = new Float64Array(count);
  for (let i = 0; i < count; i++) uniforms[i] = rng();
  return { order, uniforms };
}

/** EAPs of both versions at every node, one per replication, with common random numbers across nodes. */
function simulateTables(p: Prepared, theta: readonly number[], seed: number, replications: number): Record<SessionMode, Float64Array[]> {
  const n = p.form.length;
  const g = p.grid.length;
  const out = { standard: theta.map(() => new Float64Array(replications)), short: theta.map(() => new Float64Array(replications)) };
  const prob = theta.map((t) => p.form.map((item) => probability(t, item.a, item.b, item.c)));
  const inShort = new Uint8Array(n);
  const std = new Float64Array(g);
  const short = new Float64Array(g);
  const correct = new Uint8Array(n);
  for (let r = 0; r < replications; r++) {
    const { order, uniforms } = drawSession(rngFor(seed, `table:${r}`), n);
    inShort.fill(0);
    for (const i of sessionOrder(p, order).slice(0, BASELINE.SHORT_ITEMS)) inShort[i] = 1;
    std.fill(0);
    short.fill(0);
    correct.fill(0);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < g; k++) {
        const q = p.lq[i * g + k] as number;
        std[k] = (std[k] as number) + q;
        if (inShort[i]) short[k] = (short[k] as number) + q;
      }
    }
    theta.forEach((_, node) => {
      const pk = prob[node] as number[];
      // P rises with θ, so an answer only turns from incorrect to correct along the nodes.
      for (let i = 0; i < n; i++) {
        if (correct[i] || !((uniforms[i] as number) < (pk[i] as number))) continue;
        correct[i] = 1;
        for (let k = 0; k < g; k++) {
          const d = (p.lp[i * g + k] as number) - (p.lq[i * g + k] as number);
          std[k] = (std[k] as number) + d;
          if (inShort[i]) short[k] = (short[k] as number) + d;
        }
      }
      (out.standard[node] as Float64Array)[r] = eapOf(p, std);
      (out.short[node] as Float64Array)[r] = eapOf(p, short);
    });
  }
  return out;
}

/** θ and θ* of `replications` sessions of one version with θ ~ N(0, 1). */
function marginalRun(p: Prepared, mode: SessionMode, form: CorrectionForm, nodes: readonly number[], seed: number, replications: number) {
  const n = p.form.length;
  const g = p.grid.length;
  const theta = new Array<number>(replications);
  const shown = new Array<number>(replications);
  const logLik = new Float64Array(g);
  for (let r = 0; r < replications; r++) {
    const rng = rngFor(seed, `marginal:${mode}:${r}`);
    const t = normal(rng);
    const { order, uniforms } = drawSession(rng, n);
    const given = mode === "standard" ? sessionOrder(p, order) : sessionOrder(p, order).slice(0, BASELINE.SHORT_ITEMS);
    logLik.fill(0);
    for (const i of [...given].sort((x, y) => x - y)) {
      const item = p.form[i] as Item;
      const right = (uniforms[i] as number) < probability(t, item.a, item.b, item.c);
      const table = right ? p.lp : p.lq;
      for (let k = 0; k < g; k++) logLik[k] = (logLik[k] as number) + (table[i * g + k] as number);
    }
    theta[r] = t;
    shown[r] = correctEstimate(eapOf(p, logLik), form, nodes).theta.value;
  }
  return { theta, shown };
}

const round = (x: number) => {
  const scale = 10 ** BASELINE.DECIMALS;
  return Math.round(x * scale) / scale + 0;
};

/** The fixed-form reliability (error-variance form) and RMSE of θ* of both versions on `items`. */
export function fixedFormBaseline(items: readonly Item[], model: Pick<Model, "quadrature">, options: BaselineOptions = {}): BaselineRun {
  const seed = options.seed ?? BASELINE.SEED;
  const tableReplications = options.tableReplications ?? BASELINE.TABLE_REPLICATIONS;
  const marginalReplications = options.marginalReplications ?? BASELINE.MARGINAL_REPLICATIONS;
  const p = prepare(items, model);
  const nodes = trueThetaNodes(model);
  const tables = simulateTables(p, nodes, seed, tableReplications);
  const forms = {} as Record<SessionMode, CorrectionForm>;
  const raw = {} as PrecisionBaseline;
  for (const mode of SESSION_MODES) {
    const summaries = tables[mode].map((x, k) => summarizeNode(nodes[k] as number, x));
    const length = mode === "standard" ? p.form.length : BASELINE.SHORT_ITEMS;
    forms[mode] = toForm(length, repairCurves(`fixed form ${mode}`, summaries).repaired);
    const { theta, shown } = marginalRun(p, mode, forms[mode], nodes, seed, marginalReplications);
    const sq = theta.reduce((s, t, r) => s + ((shown[r] as number) - t) ** 2, 0);
    raw[mode] = { reliability: reliability(theta, shown).errorVariance, rmse: Math.sqrt(sq / theta.length) };
  }
  const values = Object.fromEntries(SESSION_MODES.map((m) => [m, { reliability: round(raw[m].reliability), rmse: round(raw[m].rmse) }])) as PrecisionBaseline;
  return { values, raw, forms };
}

/** What `tools/reestimate/fixed-form-baseline.json` holds. */
export interface BaselineFile {
  command: string;
  dataVersion: string;
  inputsHash: string;
  seed: number;
  tableReplications: number;
  marginalReplications: number;
  standard: PrecisionValues;
  short: PrecisionValues;
}

export const BASELINE_URL = new URL("./fixed-form-baseline.json", import.meta.url);
export const BASELINE_COMMAND = "npm run sim:baseline";

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const isValues = (x: unknown): x is PrecisionValues =>
  isRecord(x) && Object.keys(x).length === 2 && Number.isFinite(x.reliability) && Number.isFinite(x.rmse);

/** Checks the shape of a baseline file; throws on the first breach. */
export function parseBaselineFile(x: unknown): BaselineFile {
  const keys = ["command", "dataVersion", "inputsHash", "seed", "tableReplications", "marginalReplications", "standard", "short"];
  if (!isRecord(x) || JSON.stringify(Object.keys(x)) !== JSON.stringify(keys)) throw new Error(`baseline file: keys are not ${keys.join(", ")}`);
  for (const k of ["command", "dataVersion", "inputsHash"]) if (typeof x[k] !== "string") throw new Error(`baseline file: ${k} is not a string`);
  for (const k of ["seed", "tableReplications", "marginalReplications"]) {
    if (!Number.isInteger(x[k])) throw new Error(`baseline file: ${k} is not an integer`);
  }
  for (const m of SESSION_MODES) if (!isValues(x[m])) throw new Error(`baseline file: ${m} is not { reliability, rmse }`);
  return x as unknown as BaselineFile;
}

export function toBaselineFile(run: BaselineRun, dataVersion: string, inputsHash: string): BaselineFile {
  return {
    command: BASELINE_COMMAND,
    dataVersion,
    inputsHash,
    seed: BASELINE.SEED,
    tableReplications: BASELINE.TABLE_REPLICATIONS,
    marginalReplications: BASELINE.MARGINAL_REPLICATIONS,
    standard: run.values.standard,
    short: run.values.short,
  };
}

/** The anchor misses: every value of `anchor` more than `tol` from `reference` (a NaN is a miss). */
export function anchorMisses(anchor: PrecisionBaseline, reference: PrecisionBaseline, tol: number): string[] {
  const out: string[] = [];
  for (const mode of SESSION_MODES) {
    for (const key of ["reliability", "rmse"] as const) {
      const value = anchor[mode][key];
      const base = reference[mode][key];
      if (!(Math.abs(value - base) <= tol)) out.push(`anchor ${mode} ${key}: ${value} is more than ${tol} from ${base}`);
    }
  }
  return out;
}

/** Whether the committed baseline file and a freshly generated one differ in any value. */
export function baselineFilesDiffer(committed: BaselineFile, generated: BaselineFile): boolean {
  return JSON.stringify(committed) !== JSON.stringify(generated);
}
