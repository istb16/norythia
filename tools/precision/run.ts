// Precision study of the form designs (#42): fixed forms, best MD/PD version per
// structure, CAT and variable-length CAT, each scored by EAP and by a per-design
// shrinkage correction built as in #38.
//
// Reproduce the full run from the repository root (about 4 minutes with 22 workers):
//   node tools/precision/run.ts --out <dir> --R 40000 --N 20000 --M 100000 --tag main
//   node tools/precision/tables.ts <dir>/results-main.json
// --out is required; use a directory outside the repository. Other options:
// --only <name,...> runs some designs, --workers <n> sets the pool size (default:
// cores − 2). The numbers depend only on SEED and the counts, not on the workers.
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { availableParallelism } from "node:os";
import { Worker } from "node:worker_threads";
import { correctEstimate } from "../../src/core/irt/correction.ts";
import { summarizeNode, toForm, trueThetaNodes, type NodeSummary } from "../../tools/correction/generate.ts";
import { covers, reliability } from "../../tools/correction/validate.ts";
import {
  DESIGNS,
  J,
  S,
  SEED,
  model,
  type CondReply,
  type CondRow,
  type MargReply,
  type MargRow,
  type Reply,
  type ResultsFile,
  type StudyResult,
  type TableReply,
  type Task,
} from "./common.ts";

const arg = (k: string, d: string): string => {
  const i = process.argv.indexOf(`--${k}`);
  return i >= 0 ? (process.argv[i + 1] ?? d) : d;
};
const outArg = arg("out", "");
if (!outArg) {
  console.error("usage: node tools/precision/run.ts --out <dir> [--R 40000] [--N 20000] [--M 100000] [--tag main] [--only a,b] [--workers n]");
  process.exit(2);
}
const OUT = resolve(outArg);
const R = Number(arg("R", "40000"));
const N = Number(arg("N", "20000"));
const M = Number(arg("M", "100000"));
const only = arg("only", "");
const tag = arg("tag", "main");
const W = Number(arg("workers", String(Math.max(1, availableParallelism() - 2))));
const COND = [-3, -2, -1, 0, 1, 2, 3];
const NODES = trueThetaNodes(model);

// ---------- worker pool
const pool: Worker[] = Array.from({ length: W }, () => new Worker(new URL("./worker.ts", import.meta.url)));
const idle = [...pool];
const queue: { task: Task; resolve: (x: Reply) => void }[] = [];
function pump() {
  while (idle.length && queue.length) {
    const wk = idle.pop();
    const next = queue.shift();
    if (!wk || !next) return;
    const { task, resolve } = next;
    wk.once("message", (msg: Reply) => {
      idle.push(wk);
      resolve(msg);
      pump();
    });
    wk.postMessage(task);
  }
}
function run(task: Task & { phase: "table" }): Promise<TableReply>;
function run(task: Task & { phase: "cond" }): Promise<CondReply>;
function run(task: Task & { phase: "marg" }): Promise<MargReply>;
function run(task: Task): Promise<Reply> {
  return new Promise<Reply>((resolve) => {
    queue.push({ task, resolve });
    pump();
  });
}
function chunks(total: number, size: number): [number, number][] {
  const out: [number, number][] = [];
  for (let r = 0; r < total; r += size) out.push([r, Math.min(total, r + size)]);
  return out;
}

// ---------- helpers
const mean = (xs: ArrayLike<number>) => { let s = 0; for (let i = 0; i < xs.length; i++) s += xs[i]!; return s / xs.length; };
function quant(xs: ArrayLike<number>, p: number) { const s = Float64Array.from(xs).sort(); return s[Math.min(s.length - 1, Math.floor(p * s.length))]!; }
/** Pool-adjacent-violators (non-decreasing). */
function pava(y: number[]): number[] {
  const v: number[] = [], wts: number[] = [], len: number[] = [];
  for (const x of y) {
    v.push(x); wts.push(1); len.push(1);
    while (v.length > 1 && v[v.length - 2]! > v[v.length - 1]!) {
      const w2 = wts.pop()!, v2 = v.pop()!, l2 = len.pop()!;
      const w1 = wts.pop()!, v1 = v.pop()!, l1 = len.pop()!;
      v.push((v1 * w1 + v2 * w2) / (w1 + w2)); wts.push(w1 + w2); len.push(l1 + l2);
    }
  }
  return v.flatMap((x, i) => Array(len[i]).fill(x));
}

async function study(name: string): Promise<StudyResult> {
  const d = DESIGNS.find((x) => x.name === name);
  if (!d) throw new Error(`unknown design ${name}`);
  const t0 = performance.now();
  // ---- table
  const parts = await Promise.all(chunks(R, Math.ceil(R / (W * 2))).map(([r0, r1]) => run({ design: name, phase: "table", thetas: NODES, r0, r1 })));
  const byNode = NODES.map((_, k) => {
    const out = new Float64Array(R);
    let o = 0;
    for (const p of parts) {
      const chunk = p.eap[k] ?? new Float64Array(0);
      out.set(chunk, o);
      o += chunk.length;
    }
    return out;
  });
  const summaries: NodeSummary[] = byNode.map((x, k) => summarizeNode(NODES[k]!, x));
  // monotonicity: count violations, then repair conservatively (mean: PAVA; lower: running min from the right; upper: running max from the left)
  const viol = { mean: 0, lower: 0, upper: 0 };
  for (let k = 1; k < summaries.length; k++) {
    if (summaries[k]!.mean < summaries[k - 1]!.mean) viol.mean++;
    if (summaries[k]!.lower < summaries[k - 1]!.lower) viol.lower++;
    if (summaries[k]!.upper < summaries[k - 1]!.upper) viol.upper++;
  }
  const m = pava(summaries.map((s) => s.mean));
  const lo = summaries.map((s) => s.lower);
  for (let k = lo.length - 2; k >= 0; k--) lo[k] = Math.min(lo[k]!, lo[k + 1]!);
  const up = summaries.map((s) => s.upper);
  for (let k = 1; k < up.length; k++) up[k] = Math.max(up[k]!, up[k - 1]!);
  const repaired = summaries.map((s, k) => ({ ...s, mean: m[k]!, lower: lo[k]!, upper: up[k]! }));
  const form = toForm(0, repaired);
  const tTable = performance.now();

  const correct = (eap: number) => correctEstimate(eap, form, NODES);

  // ---- conditional
  const cparts = await Promise.all(chunks(N, Math.ceil(N / W)).map(([r0, r1]) => run({ design: name, phase: "cond", thetas: COND, r0, r1 })));
  const cond: CondRow[] = COND.map((theta, p) => {
    const eaps: number[] = [], ses: number[] = [], ns: number[] = [];
    for (const part of cparts) {
      const len = part.eap.length / COND.length;
      for (let i = 0; i < len; i++) {
        eaps.push(part.eap[p * len + i] ?? NaN);
        ses.push(part.se[p * len + i] ?? NaN);
        ns.push(part.n[p * len + i] ?? NaN);
      }
    }
    const cs = eaps.map(correct);
    const ts = cs.map((c) => c.theta.value);
    const err = ts.map((x) => x - theta);
    const mt = mean(ts);
    let v = 0; for (const x of ts) v += (x - mt) ** 2;
    return {
      theta,
      eapBias: mean(eaps) - theta,
      eapRmse: Math.sqrt(mean(eaps.map((x) => (x - theta) ** 2))),
      bias: mean(err),
      medianBias: quant(err, 0.5),
      sd: Math.sqrt(v / (ts.length - 1)),
      rmse: Math.sqrt(mean(err.map((e) => e * e))),
      coverage: cs.filter((c) => covers(c, theta)).length / cs.length,
      finite: cs.filter((c) => c.lo.bound === null && c.hi.bound === null).length / cs.length,
      flagged: cs.filter((c) => c.theta.bound !== null).length / cs.length,
      meanSe: mean(ses),
      items: mean(ns), itemsP10: quant(ns, 0.1), itemsP50: quant(ns, 0.5), itemsP90: quant(ns, 0.9),
    };
  });
  const tCond = performance.now();

  // ---- marginal
  const mparts = await Promise.all(chunks(M, Math.ceil(M / (W * 2))).map(([r0, r1]) => run({ design: name, phase: "marg", thetas: [], r0, r1 })));
  const th: number[] = [], ea: number[] = [], ns: number[] = [];
  const log = new Float64Array(J);
  for (const p of mparts) { th.push(...p.theta); ea.push(...p.eap); ns.push(...p.n); p.log.forEach((c, j) => (log[j] = (log[j] ?? 0) + c)); }
  const cs = ea.map(correct);
  const ts = cs.map((c) => c.theta.value);
  const relC = reliability(th, ts);
  const relE = reliability(th, ea);
  // Monte Carlo SE of the error-variance reliability: 20 batches of M/20 sessions
  const batchSe = (est: number[]) => { const K = 20, L = Math.floor(th.length / K); const v: number[] = []; for (let b = 0; b < K; b++) v.push(reliability(th.slice(b * L, (b + 1) * L), est.slice(b * L, (b + 1) * L)).errorVariance); const mv = mean(v); return Math.sqrt(v.reduce((a, x) => a + (x - mv) ** 2, 0) / (K - 1) / K); };
  const relCse = batchSe(ts), relEse = batchSe(ea);
  const itemRate = Array.from(log, (c) => c / M);
  const structRate = Array.from({ length: S }, (_, s) => itemRate[2 * s]! + itemRate[2 * s + 1]!);
  const totalAdmin = log.reduce((a, b) => a + b, 0);
  const pdShare = Array.from(log).filter((_, j) => j & 1).reduce((a, b) => a + b, 0) / totalAdmin;
  const marg: MargRow = {
    relCorrected: relC, relEap: relE, relCorrectedSe: relCse, relEapSe: relEse,
    rmseCorrected: Math.sqrt(mean(ts.map((x, i) => (x - th[i]!) ** 2))),
    rmseEap: Math.sqrt(mean(ea.map((x, i) => (x - th[i]!) ** 2))),
    coverage: cs.filter((c, i) => covers(c, th[i]!)).length / cs.length,
    items: mean(ns), itemsP10: quant(ns, 0.1), itemsP50: quant(ns, 0.5), itemsP90: quant(ns, 0.9), itemsMax: Math.max(...ns),
    maxItemExposure: Math.max(...itemRate), maxStructureExposure: Math.max(...structRate),
    itemsNeverUsed: itemRate.filter((x) => x === 0).length, structuresNeverUsed: structRate.filter((x) => x === 0).length,
    pdShare,
  };
  const tEnd = performance.now();
  const res: StudyResult = {
    name, design: d.kind === "fixed" ? { ...d, items: undefined, set: d.items } : d.kind === "block" ? { ...d } : d,
    tableViolations: viol,
    table: { theta: NODES, mean: form.mean, lower: form.lower, upper: form.upper },
    cond, marg,
    seconds: { table: (tTable - t0) / 1000, cond: (tCond - tTable) / 1000, marg: (tEnd - tCond) / 1000 },
  };
  console.log(`${name}: rel θ* ${relC.errorVariance.toFixed(3)} EAP ${relE.errorVariance.toFixed(3)} items ${marg.items.toFixed(1)} cov ${marg.coverage.toFixed(4)} viol ${JSON.stringify(viol)} t ${((tEnd - t0) / 1000).toFixed(1)}s`);
  return res;
}

const start = performance.now();
const names = only ? only.split(",") : DESIGNS.map((d) => d.name);
const results: StudyResult[] = [];
for (const n of names) results.push(await study(n));
const total = (performance.now() - start) / 1000;
const file: ResultsFile = { seed: SEED, R, N, M, workers: W, node: process.version, totalSeconds: total, results };
mkdirSync(OUT, { recursive: true });
const outFile = resolve(OUT, `results-${tag}.json`);
writeFileSync(outFile, JSON.stringify(file, null, 1));
console.log(`wrote ${outFile}`);
console.log(`total ${total.toFixed(1)} s`);
for (const w of pool) await w.terminate();
