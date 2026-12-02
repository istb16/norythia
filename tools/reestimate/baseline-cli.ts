import { readFileSync, writeFileSync } from "node:fs";
import type { Item } from "../../src/core/data/schemas.ts";
import { correctionInputsHash } from "../../src/core/irt/correction.ts";
import { SESSION_MODES } from "../../src/core/session/engine.ts";
import { readInputs } from "../correction/generate.ts";
import { PRECISION_BASELINE } from "../correction/validate.ts";
import { cloneMean, readStats } from "../items/dataset.ts";
import { toJson } from "../items/generate.ts";
import { BASELINE_URL, anchorMisses, baselineFilesDiffer, fixedFormBaseline, parseBaselineFile, toBaselineFile, type BaselineRun } from "./baseline.ts";
import { BASELINE } from "./rule.ts";

// Usage: node tools/reestimate/baseline-cli.ts [--check]
// Recomputes the fixed-form precision baseline (#38 procedure, fixed in
// tools/reestimate/rule.ts) on the committed bank and writes
// tools/reestimate/fixed-form-baseline.json. Also runs the same function on
// the ds-001 clone-mean bank (the bank up to dataVersion 2026.12.01-3) and
// fails unless all four values lie within BASELINE.ANCHOR_TOL of
// PRECISION_BASELINE. With --check, compares instead of writing.
const check = process.argv.slice(2).includes("--check");
const inputs = readInputs();

/** The committed bank with every item's a and b back at the ds-001 clone mean. */
function cloneMeanBank(items: readonly Item[]): Item[] {
  const stats = readStats();
  return items.map((item) => {
    const { a, b } = cloneMean(item.source.template, item.source.distractor, stats);
    return { ...item, a, b };
  });
}

const timed = (label: string, run: () => BaselineRun): BaselineRun => {
  const started = performance.now();
  const out = run();
  console.log(`${label}: ${((performance.now() - started) / 1000).toFixed(1)} s`);
  return out;
};
const current = timed("new bank", () => fixedFormBaseline(inputs.items.items, inputs.model));
const anchor = timed("clone-mean bank", () => fixedFormBaseline(cloneMeanBank(inputs.items.items), inputs.model));

const f = (x: number, d = 4) => x.toFixed(d);
console.log("| 版 | 指標 | PRECISION_BASELINE | clone の平均のバンク（錨） | 差 | 新しいバンク |");
console.log("| --- | --- | --- | --- | --- | --- |");
for (const mode of SESSION_MODES) {
  for (const key of ["reliability", "rmse"] as const) {
    const committed = PRECISION_BASELINE[mode][key];
    const diff = anchor.raw[mode][key] - committed;
    console.log(
      `| ${mode} | ${key} | ${committed.toFixed(3)} | ${f(anchor.raw[mode][key])} | ${diff >= 0 ? "+" : ""}${f(diff)} | ${f(current.raw[mode][key])} (${current.values[mode][key].toFixed(3)}) |`,
    );
  }
}
const misses = anchorMisses(anchor.values, PRECISION_BASELINE, BASELINE.ANCHOR_TOL);
if (misses.length > 0) {
  for (const line of misses) console.error(line);
  process.exit(1);
}
console.log(`the anchor holds (every value within ${BASELINE.ANCHOR_TOL} of PRECISION_BASELINE)`);

const file = toBaselineFile(current, inputs.items.dataVersion, correctionInputsHash(inputs.items.items, inputs.model));
if (check) {
  const committed = parseBaselineFile(JSON.parse(readFileSync(BASELINE_URL, "utf8")) as unknown);
  if (baselineFilesDiffer(committed, file)) {
    console.error(`committed ${JSON.stringify(committed)}\ngenerated ${JSON.stringify(file)}`);
    console.error("tools/reestimate/fixed-form-baseline.json does not match a recomputation; run npm run sim:baseline");
    process.exit(1);
  }
  console.log("tools/reestimate/fixed-form-baseline.json matches a recomputation");
} else {
  writeFileSync(BASELINE_URL, toJson(file));
  console.log("wrote tools/reestimate/fixed-form-baseline.json");
}
