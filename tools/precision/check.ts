// Sanity checks: engine EAP equals the app's estimateEap; version choices.
// Usage: node tools/precision/check.ts
import { estimateEap } from "../../src/core/irt/eap.ts";
import type { ScoredResponse } from "../../src/core/irt/types.ts";
import { A, B, C, GRID, DESIGNS, SHIPPED, BEST_EXP, BEST_0, rngFor, SEED, drawUniforms, session, fixedItems, expInfo, info0 } from "./common.ts";
let maxd = 0, maxs = 0;
for (let r = 0; r < 300; r++) {
  const rng = rngFor(SEED, `check:${r}`);
  const theta = rng() * 6 - 3;
  const u = drawUniforms(rng);
  for (const d of DESIGNS) {
    const aux = rngFor(SEED, `check:${r}:aux`);
    const items = d.kind === "cat" ? null : fixedItems(d, aux);
    const log = new Int32Array(128);
    const res = session(d, theta, u, items, rngFor(SEED, `check:${r}:aux`+(d.kind==="cat"?"":"x")), log);
    const resp: ScoredResponse[] = [];
    log.forEach((c, j) => { if (c) resp.push({ itemId: String(j).padStart(3, "0"), a: A[j]!, b: B[j]!, c: C, correct: u[j]! < (C + (1 - C) / (1 + Math.exp(-A[j]! * (theta - B[j]!)))) }); });
    if (resp.length !== res.n) throw new Error("count");
    const ref = estimateEap([...GRID], resp);
    maxd = Math.max(maxd, Math.abs(ref.theta - res.eap)); maxs = Math.max(maxs, Math.abs(ref.se - res.se));
  }
}
console.log("max |EAP diff|", maxd, "max |SE diff|", maxs);
const diff = (x: number[], y: number[]) => x.filter((j, i) => j !== y[i]).length;
const sortS = (x: number[]) => [...x].sort((p, q) => (p >> 1) - (q >> 1));
console.log("structures where bestExp differs from shipped:", diff(sortS(BEST_EXP), sortS(SHIPPED)), "best0 vs shipped:", diff(sortS(BEST_0), sortS(SHIPPED)), "bestExp vs best0:", diff(BEST_EXP, BEST_0));
console.log("PD count shipped/bestExp/best0:", SHIPPED.filter(j=>j&1).length, BEST_EXP.filter(j=>j&1).length, BEST_0.filter(j=>j&1).length);
const sum = (xs: number[], f: (j: number) => number) => xs.reduce((s, j) => s + f(j), 0);
console.log("sum expected info shipped/bestExp/best0:", sum(SHIPPED, expInfo).toFixed(3), sum(BEST_EXP, expInfo).toFixed(3), sum(BEST_0, expInfo).toFixed(3));
console.log("sum info(0) shipped/bestExp/best0:", sum(SHIPPED, info0).toFixed(3), sum(BEST_EXP, info0).toFixed(3), sum(BEST_0, info0).toFixed(3));
for (const d of DESIGNS) if (d.kind === "fixed" && d.items.length === 24) console.log(d.name, "b range", Math.min(...d.items.map(j=>B[j]!)).toFixed(2), Math.max(...d.items.map(j=>B[j]!)).toFixed(2));
