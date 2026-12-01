// Information ceiling under the constraints (#42). Usage: node tools/precision/ceiling.ts
import { information } from "../../src/core/irt/model.ts";
import { A, B, C, S, SHIPPED, BEST_EXP, BEST_0 } from "./common.ts";
const I = (j: number, t: number) => information(t, A[j]!, B[j]!, C);
const sets: Record<string, (t: number) => number> = {
  "shipped-64": (t) => SHIPPED.reduce((s, j) => s + I(j, t), 0),
  "bestExp-64": (t) => BEST_EXP.reduce((s, j) => s + I(j, t), 0),
  "best0-64": (t) => BEST_0.reduce((s, j) => s + I(j, t), 0),
  "pointwise-max-64 (ceiling, 64)": (t) => { let s = 0; for (let k = 0; k < S; k++) s += Math.max(I(2 * k, t), I(2 * k + 1, t)); return s; },
  "pointwise-top24 (ceiling, 24)": (t) => Array.from({ length: S }, (_, k) => Math.max(I(2 * k, t), I(2 * k + 1, t))).sort((x, y) => y - x).slice(0, 24).reduce((a, b) => a + b, 0),
  "shipped-top24 (shipped versions, 24)": (t) => SHIPPED.map((j) => I(j, t)).sort((x, y) => y - x).slice(0, 24).reduce((a, b) => a + b, 0),
  "all-128 (MD+PD both; violates constraint)": (t) => { let s = 0; for (let j = 0; j < 2 * S; j++) s += I(j, t); return s; },
};
const pts = [-3, -2, -1, 0, 1, 2, 3];
console.log("| set | E[1/(1+TI)] → R_bayes | E[1/TI] → R_ML | " + pts.map((t) => `TI(${t})`).join(" | ") + " | θ range with TI ≥ 10 |");
console.log("|" + " --- |".repeat(4 + pts.length));
for (const [name, f] of Object.entries(sets)) {
  let w = 0, eb = 0, em = 0, lo = NaN, hi = NaN;
  for (let t = -6; t <= 6.000001; t += 0.01) {
    const ti = f(t), p = Math.exp(-0.5 * t * t);
    w += p; eb += p / (1 + ti); em += p / ti;
    if (ti >= 10) { if (Number.isNaN(lo)) lo = t; hi = t; }
  }
  console.log(`| ${name} | ${(1 - eb / w).toFixed(3)} | ${(1 - em / w).toFixed(3)} | ` + pts.map((t) => f(t).toFixed(2)).join(" | ") + ` | ${Number.isNaN(lo) ? "none" : lo.toFixed(2) + " to " + hi.toFixed(2)} |`);
}
