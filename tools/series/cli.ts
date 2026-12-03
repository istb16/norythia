import { availableParallelism } from "node:os";
import { buildDesign } from "./design.ts";
import { CRITERIA } from "./rule.ts";
import { finishRecord, lockProblems, parseCliArgs } from "./run.ts";

// Usage: node tools/series/cli.ts [--check] [--workers n] [--record file]
// Checks the pre-registration lock (#13), runs D1–D3, the REML fit, every
// ladder step and the validation, prints the results and writes
// tools/series/design-record.json. With --check, recomputes in full and
// compares with the committed record instead, and also checks the stored
// hash and commit. Any failed check exits non-zero without writing.
// --record replaces the record's path (for the tests).
const options = parseCliArgs(process.argv.slice(2), availableParallelism());
if (typeof options === "string") {
  console.error(options);
  process.exit(2);
}
const { workers } = options;

const lock = lockProblems(options);
if (lock.length > 0) {
  for (const line of lock) console.error(line);
  console.error("the pre-registration lock fails; nothing was simulated");
  process.exit(1);
}

const { record, seconds } = await buildDesign({ workers });

const f = (x: number, d = 4) => x.toFixed(d);
const r = record.reml;
console.log(`D1 holds; D2 holds (largest difference ${f(record.checks.d2MaxDifference, 3)}); D3 holds`);
console.log(
  `REML: τ ${f(r.tau)}, σ_w ${f(r.sigmaW)}, log-likelihood ${f(r.logLik, 6)} (grid max ${f(r.gridMax, 6)})${r.tauAtZero ? ", τ at 0" : ""}; ` +
    `τ upper profile bound ${f(r.tauUpper)}${r.tauUpperAtBound ? " (at the search bound)" : ""}; naive ANOVA τ ${f(r.naiveTau)}`,
);
console.log(`refitted easiness vs published: ${Object.keys(r.published).map((k) => `${k} ${f(r.refitEasiness[k] ?? NaN, 2)}/${r.published[k]}`).join(", ")}`);
const d = record.difficulties;
console.log(`cycle ${d.cycle.join(" ")}; S ${f(d.rmsSe)}; meanSe ${f(d.meanSe)}; sdRelSe ${f(d.sdRelSe)}`);
for (const s of record.steps) {
  const m = s.marginal;
  console.log(
    `k ${s.k} (n ${s.items}): ${s.pass ? "PASS" : "fail"}${s.narrowPass ? " (narrow)" : ""}; reliability ${f(m.reliability)} ± ${f(m.reliabilitySe)} ` +
      `(floor ${CRITERIA.P1_RELIABILITY}), r² ${f(m.squaredCorrelation)}, RMSE ${f(m.rmse)}, EAP reliability ${f(m.eapReliability)}, coverage ${f(m.coverage)}`,
  );
  const minCov = s.fixed.reduce((a, b) => (b.coverage < a.coverage ? b : a));
  console.log(`  min fixed coverage ${f(minCov.coverage)} at θ ${minCov.theta}; max interior ${f(s.maxInteriorCoverage)}`);
  for (const c of s.conditions) console.log(`  ${c.id} ${c.pass ? "holds" : `fails: ${c.failures.join("; ")}`}`);
  console.log(`  report only: ${Object.entries(s.variants).map(([key, v]) => `${key} ${f(v.reliability)}`).join(", ")}`);
  console.log(`  cap: ${s.cap.map((c) => `${c.share}/${c.theta}: bias ${f(c.bias, 3)} cov ${f(c.coverage, 3)}`).join("; ")}`);
}
console.log(`outcome ${record.outcome}${record.chosenK === null ? "" : `, k ${record.chosenK}`}${record.narrowPass ? ", narrow pass" : ""}`);
console.log(`pathDigest ${record.pathDigest}; prereg ${record.prereg.commit} ${record.prereg.hash}`);
console.log(`simulated in ${seconds.toFixed(1)} s with ${workers} worker(s)`);

process.exitCode = finishRecord(options, record);
