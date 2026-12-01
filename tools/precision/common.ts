// Shared bank, designs and session engine for the #42 precision study.
// Reuses the app's IRT code and the item tools; reads the quadrature from
// public/data/model.v1.json and the parameters from ds-001.
//
// This is a record of #42. The app moved to adaptive selection in #44 with
// its own rule (src/core/irt/cat.ts); this engine stays as it was. The study
// ran on the fixed form of that time (64 items, one per template, MD on even
// and PD on odd template index, blocks of 8, short form of 3 blocks), which is
// rebuilt here from local constants, so the numbers in research-notes.md
// reproduce as they did at commit 89ed34a.
import { readFileSync } from "node:fs";
import { makeGrid } from "../../src/core/irt/eap.ts";
import { information, probability } from "../../src/core/irt/model.ts";
import { rngFor } from "../../src/core/irt/rng.ts";
import { cloneMean, readStats, GUESSING } from "../../tools/items/dataset.ts";
import { formOrder } from "./form.ts";

/** The repository root, relative to this module. */
const ROOT = new URL("../../", import.meta.url);
/** Master seed of this study (#42). */
export const SEED = 42_2026;
/** Block size and short-form blocks of the fixed form the study compared against. */
export const BLOCK_SIZE = 8;
export const SHORT_BLOCKS = 3;

/** The parts of model.v1.json this study uses. */
interface StudyModel {
  quadrature: { min: number; max: number; points: number };
}

const readData = (name: string): unknown => JSON.parse(readFileSync(new URL(`public/data/${name}`, ROOT), "utf8"));
export const model = readData("model.v1.json") as StudyModel;
/** Item id of the fixed form, as the study used it in its block designs. */
const legacyItemId = (template: number) => `t${String(template).padStart(2, "0")}`;

// ---------- bank: 64 structures × {md, pd}; item index j = 2·s + v (v = 0 md, 1 pd)
const stats = readStats();
export const TEMPLATES: number[] = [...new Set(stats.map((r) => r.template))].sort((x, y) => x - y);
export const S = TEMPLATES.length; // 64
export const J = 2 * S;
export const A = new Float64Array(J);
export const B = new Float64Array(J);
export const C = GUESSING;
TEMPLATES.forEach((t, s) => {
  (["md", "pd"] as const).forEach((type, v) => {
    const { a, b } = cloneMean(t, type, stats);
    A[2 * s + v] = a;
    B[2 * s + v] = b;
  });
});
export const structureOf = (j: number) => j >> 1;
export const versionName = (j: number) => (j & 1 ? "pd" : "md");

/** The fixed form's set: per template in ascending order, MD on even and PD on odd index. */
export const SHIPPED: number[] = TEMPLATES.map((_, s) => 2 * s + (s % 2 === 0 ? 0 : 1));

// ---------- quadrature (same grid as the app)
export const GRID = Float64Array.from(makeGrid(model.quadrature));
export const G = GRID.length;
export const PRIOR = GRID.map((t) => Math.exp(-0.5 * t * t));
export const PG = new Float64Array(J * G);
export const QG = new Float64Array(J * G);
for (let j = 0; j < J; j++) {
  for (let k = 0; k < G; k++) {
    const p = probability(GRID[k]!, A[j]!, B[j]!, C);
    PG[j * G + k] = p;
    QG[j * G + k] = 1 - p;
  }
}

// ---------- information lookup for item selection (nearest node of a 0.001 grid on [-4, 4])
export const INFO_MIN = -4;
export const INFO_STEP = 0.001;
export const INFO_L = 8001;
export const INFO = new Float64Array(J * INFO_L);
for (let j = 0; j < J; j++) {
  for (let l = 0; l < INFO_L; l++) INFO[j * INFO_L + l] = information(INFO_MIN + l * INFO_STEP, A[j]!, B[j]!, C);
}
export function infoIndex(theta: number): number {
  const l = Math.round((theta - INFO_MIN) / INFO_STEP);
  return l < 0 ? 0 : l >= INFO_L ? INFO_L - 1 : l;
}

// ---------- expected information under N(0,1) (fine quadrature)
export function expectedInfo(j: number): number {
  let num = 0;
  let den = 0;
  for (let x = -6; x <= 6.0000001; x += 0.01) {
    const w = Math.exp(-0.5 * x * x);
    num += w * information(x, A[j]!, B[j]!, C);
    den += w;
  }
  return num / den;
}

// ---------- designs
export type Design =
  | { name: string; kind: "fixed"; items: number[] }
  | { name: string; kind: "block"; set: number[]; length: number }
  | { name: string; kind: "cat"; maxLen: number; topK: number; seTarget: number | null; pool: "both" | "shipped" };

function bestBy(score: (j: number) => number): number[] {
  return TEMPLATES.map((_, s) => (score(2 * s + 1) > score(2 * s) ? 2 * s + 1 : 2 * s));
}
const EXP_INFO = Array.from({ length: J }, (_, j) => expectedInfo(j));
const INFO0 = Array.from({ length: J }, (_, j) => information(0, A[j]!, B[j]!, C));
export const BEST_EXP = bestBy((j) => EXP_INFO[j]!);
export const BEST_0 = bestBy((j) => INFO0[j]!);
const top = (set: number[], score: (j: number) => number, n: number) => [...set].sort((x, y) => score(y) - score(x) || x - y).slice(0, n);
export const expInfo = (j: number) => EXP_INFO[j]!;
export const info0 = (j: number) => INFO0[j]!;

export const SHORT = SHORT_BLOCKS * BLOCK_SIZE; // 24

export const DESIGNS: Design[] = [
  { name: "D1-shipped-64", kind: "fixed", items: SHIPPED },
  { name: "D1-shipped-24block", kind: "block", set: SHIPPED, length: SHORT },
  { name: "D2E-bestExp-64", kind: "fixed", items: BEST_EXP },
  { name: "D2E-bestExp-24top", kind: "fixed", items: top(BEST_EXP, expInfo, SHORT) },
  { name: "D2E-bestExp-24block", kind: "block", set: BEST_EXP, length: SHORT },
  { name: "D2Z-best0-64", kind: "fixed", items: BEST_0 },
  { name: "D2Z-best0-24top", kind: "fixed", items: top(BEST_0, info0, SHORT) },
  { name: "D2Z-best0-24block", kind: "block", set: BEST_0, length: SHORT },
  { name: "D3-cat-64", kind: "cat", maxLen: 64, topK: 1, seTarget: null, pool: "both" },
  { name: "D3-cat-64-rk5", kind: "cat", maxLen: 64, topK: 5, seTarget: null, pool: "both" },
  { name: "D3-cat-24", kind: "cat", maxLen: SHORT, topK: 1, seTarget: null, pool: "both" },
  { name: "D3-cat-24-rk3", kind: "cat", maxLen: SHORT, topK: 3, seTarget: null, pool: "both" },
  { name: "D3-cat-24-rk5", kind: "cat", maxLen: SHORT, topK: 5, seTarget: null, pool: "both" },
  { name: "D3s-cat-24-shippedVersions", kind: "cat", maxLen: SHORT, topK: 1, seTarget: null, pool: "shipped" },
  { name: "D4-vcat-se0.30", kind: "cat", maxLen: 64, topK: 1, seTarget: 0.3, pool: "both" },
  { name: "D4-vcat-se0.25", kind: "cat", maxLen: 64, topK: 1, seTarget: 0.25, pool: "both" },
];

const SHIPPED_VERSION = new Int8Array(S);
SHIPPED.forEach((j) => (SHIPPED_VERSION[structureOf(j)] = j & 1));

// ---------- session engine (posterior in linear space, renormalised each item)
export interface Result {
  eap: number;
  se: number;
  n: number;
}

function moments(w: Float64Array): { mean: number; sd: number } {
  let tot = 0;
  let m = 0;
  for (let k = 0; k < G; k++) {
    tot += w[k]!;
    m += w[k]! * GRID[k]!;
  }
  m /= tot;
  let v = 0;
  for (let k = 0; k < G; k++) {
    const d = GRID[k]! - m;
    v += w[k]! * d * d;
  }
  return { mean: m, sd: Math.sqrt(v / tot) };
}

function apply(w: Float64Array, j: number, correct: boolean): void {
  const tab = correct ? PG : QG;
  const off = j * G;
  let mx = 0;
  for (let k = 0; k < G; k++) {
    const x = w[k]! * tab[off + k]!;
    w[k] = x;
    if (x > mx) mx = x;
  }
  const inv = 1 / mx;
  for (let k = 0; k < G; k++) w[k]! *= inv;
}

/** Items of a non-adaptive design for one replication (aux supplies the block-order seed). */
export function fixedItems(d: Design, aux: () => number): number[] {
  if (d.kind === "fixed") return d.items;
  if (d.kind === "block") {
    const seed = Math.floor(aux() * 4294967296);
    const items = d.set.map((j) => ({ id: legacyItemId(TEMPLATES[structureOf(j)]!), b: B[j]!, j }));
    const byId = new Map(items.map((x) => [x.id, x.j]));
    return formOrder(items, seed, BLOCK_SIZE)
      .slice(0, d.length)
      .map((id) => byId.get(id)!);
  }
  throw new Error("not fixed");
}

const w = new Float64Array(G);
const usedS = new Uint8Array(S);
const cand = new Int32Array(S);
const candI = new Float64Array(S);

/**
 * One session at θ. `u[j]` is the uniform of item j (correct iff u < P_j(θ)).
 * `items` for fixed designs; CAT draws randomesque picks from `aux`.
 * `log` (optional) receives the administered item indices.
 */
export function session(d: Design, theta: number, u: Float64Array, items: number[] | null, aux: () => number, log?: Int32Array): Result {
  w.set(PRIOR);
  if (d.kind !== "cat") {
    const list = items!;
    for (let n = 0; n < list.length; n++) {
      const j = list[n]!;
      apply(w, j, u[j]! < probability(theta, A[j]!, B[j]!, C));
      if (log) log[j]! += 1;
    }
    const m = moments(w);
    return { eap: m.mean, se: m.sd, n: list.length };
  }
  usedS.fill(0);
  let est = moments(w);
  let n = 0;
  while (n < d.maxLen) {
    const l = infoIndex(est.mean);
    // per unused structure: its better version at the current EAP (or the shipped one)
    let nc = 0;
    for (let s = 0; s < S; s++) {
      if (usedS[s]) continue;
      let j: number;
      if (d.pool === "shipped") j = 2 * s + SHIPPED_VERSION[s]!;
      else j = INFO[(2 * s + 1) * INFO_L + l]! > INFO[2 * s * INFO_L + l]! ? 2 * s + 1 : 2 * s;
      cand[nc] = j;
      candI[nc] = INFO[j * INFO_L + l]!;
      nc++;
    }
    let pick: number;
    if (d.topK <= 1 || nc === 1) {
      let best = 0;
      for (let i = 1; i < nc; i++) if (candI[i]! > candI[best]!) best = i;
      pick = cand[best]!;
    } else {
      // partial selection of the top-k by information, then a uniform pick among them
      const k = Math.min(d.topK, nc);
      const idx = Array.from({ length: nc }, (_, i) => i).sort((x, y) => candI[y]! - candI[x]! || x - y);
      pick = cand[idx[Math.floor(aux() * k)]!]!;
    }
    usedS[structureOf(pick)] = 1;
    apply(w, pick, u[pick]! < probability(theta, A[pick]!, B[pick]!, C));
    if (log) log[pick]! += 1;
    n++;
    est = moments(w);
    if (d.seTarget !== null && est.sd <= d.seTarget) break;
  }
  return { eap: est.mean, se: est.sd, n };
}

// ---------- random streams (salts do not contain the design name: designs share θ and uniforms)
export function drawUniforms(rng: () => number): Float64Array {
  const u = new Float64Array(J);
  for (let j = 0; j < J; j++) u[j] = rng();
  return u;
}
export function normal(rng: () => number): number {
  const u = 1 - rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
}
export { rngFor };

// ---------- shapes of the worker messages and the results file
export interface Task {
  design: string;
  phase: "table" | "cond" | "marg";
  /** table: all nodes; cond: the θ points; marg: ignored */
  thetas: number[];
  r0: number;
  r1: number;
}
export interface TableReply {
  /** One array per node, one EAP per replication. */
  eap: Float64Array[];
}
export interface CondReply {
  /** θ point p, replication i at p·R + i. */
  eap: Float64Array;
  se: Float64Array;
  n: Float64Array;
}
export interface MargReply {
  theta: Float64Array;
  eap: Float64Array;
  se: Float64Array;
  n: Float64Array;
  /** Administrations per item. */
  log: Int32Array;
}
export type Reply = TableReply | CondReply | MargReply;

export interface ReliabilityRow {
  errorVariance: number;
  squaredCorrelation: number;
  slope: number;
}
export interface CondRow {
  theta: number;
  eapBias: number;
  eapRmse: number;
  bias: number;
  medianBias: number;
  sd: number;
  rmse: number;
  coverage: number;
  finite: number;
  flagged: number;
  meanSe: number;
  items: number;
  itemsP10: number;
  itemsP50: number;
  itemsP90: number;
}
export interface MargRow {
  relCorrected: ReliabilityRow;
  relEap: ReliabilityRow;
  relCorrectedSe: number;
  relEapSe: number;
  rmseCorrected: number;
  rmseEap: number;
  coverage: number;
  items: number;
  itemsP10: number;
  itemsP50: number;
  itemsP90: number;
  itemsMax: number;
  maxItemExposure: number;
  maxStructureExposure: number;
  itemsNeverUsed: number;
  structuresNeverUsed: number;
  pdShare: number;
}
export interface StudyResult {
  name: string;
  /** The design as run; a fixed design lists its items under `set`. */
  design: object;
  tableViolations: { mean: number; lower: number; upper: number };
  table: { theta: number[]; mean: number[]; lower: number[]; upper: number[] };
  cond: CondRow[];
  marg: MargRow;
  seconds: { table: number; cond: number; marg: number };
}
export interface ResultsFile {
  seed: number;
  R: number;
  N: number;
  M: number;
  workers: number;
  node: string;
  totalSeconds: number;
  results: StudyResult[];
}
