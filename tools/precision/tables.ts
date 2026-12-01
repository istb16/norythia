// Formats a results file of run.ts as Markdown tables.
// Usage: node tools/precision/tables.ts <dir>/results-<tag>.json
import { readFileSync } from "node:fs";
import type { CondRow, ResultsFile } from "./common.ts";

const path = process.argv[2];
if (!path) {
  console.error("usage: node tools/precision/tables.ts <results-<tag>.json>");
  process.exit(2);
}
const j = JSON.parse(readFileSync(path, "utf8")) as ResultsFile;
const f = (x: number, d = 3) => x.toFixed(d);
console.log(`seed ${j.seed}, R=${j.R} (table, per node), N=${j.N} (per θ), M=${j.M} (marginal), workers ${j.workers}, ${j.node}, total ${f(j.totalSeconds, 1)} s\n`);
console.log("| design | rel θ* (err-var) | rel EAP (err-var) | corr² θ* | corr² EAP | slope θ* | RMSE θ* | RMSE EAP | mean items (p10/p50/p90) | coverage (marg) | coverage min (θ=−3..3) | max abs bias θ* (θ=−2..2) | max abs bias θ* (θ=−1..1) | max item exposure | max structure exposure | items never used | PD share | table violations m/ℓ/u | runtime s |");
console.log("|" + " --- |".repeat(19));
for (const r of j.results) {
  const m = r.marg, c = r.cond;
  const inR = (lo: number, hi: number) => c.filter((x) => x.theta >= lo && x.theta <= hi);
  const mb = (xs: CondRow[]) => Math.max(...xs.map((x) => Math.abs(x.bias)));
  const v = r.tableViolations;
  console.log(`| ${r.name} | ${f(m.relCorrected.errorVariance)} (±${f(m.relCorrectedSe, 4)}) | ${f(m.relEap.errorVariance)} (±${f(m.relEapSe, 4)}) | ${f(m.relCorrected.squaredCorrelation)} | ${f(m.relEap.squaredCorrelation)} | ${f(m.relCorrected.slope)} | ${f(m.rmseCorrected)} | ${f(m.rmseEap)} | ${f(m.items, 1)} (${m.itemsP10}/${m.itemsP50}/${m.itemsP90}) | ${f(m.coverage, 4)} | ${f(Math.min(...c.map((x) => x.coverage)), 4)} | ${f(mb(inR(-2, 2)))} | ${f(mb(inR(-1, 1)))} | ${f(m.maxItemExposure)} | ${f(m.maxStructureExposure)} | ${m.itemsNeverUsed} | ${f(m.pdShare)} | ${v.mean}/${v.lower}/${v.upper} | ${f(r.seconds.table + r.seconds.cond + r.seconds.marg, 1)} |`);
}
console.log("\n## Conditional\n");
for (const r of j.results) {
  console.log(`### ${r.name}\n`);
  console.log("| θ | EAP bias | EAP RMSE | θ* bias | θ* median bias | θ* SD | θ* RMSE | coverage | finite interval | flagged θ* | mean post. SD | items mean (p10/p50/p90) |");
  console.log("|" + " --- |".repeat(12));
  for (const x of r.cond) console.log(`| ${x.theta} | ${f(x.eapBias)} | ${f(x.eapRmse)} | ${f(x.bias)} | ${f(x.medianBias)} | ${f(x.sd)} | ${f(x.rmse)} | ${f(x.coverage, 4)} | ${f(x.finite)} | ${f(x.flagged)} | ${f(x.meanSe)} | ${f(x.items, 1)} (${x.itemsP10}/${x.itemsP50}/${x.itemsP90}) |`);
  console.log("");
}
