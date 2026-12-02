import { readFileSync, writeFileSync } from "node:fs";
import { toJson } from "../items/generate.ts";
import { OVERRIDE_URL, validateOverride } from "../items/override.ts";
import { readStats } from "../items/dataset.ts";
import { reestimate, toOverride } from "./estimate.ts";

// Usage: node tools/reestimate/cli.ts [--check]
// Re-estimates the target clones of the five drifting units (#51) by the
// method fixed in tools/reestimate/rule.ts, checks E1–E4 (any failure stops
// with an error) and writes tools/items/reestimated-clones.json. With --check,
// compares a regeneration with the committed file instead of writing it.
const check = process.argv.slice(2).includes("--check");
const model = JSON.parse(readFileSync(new URL("../../public/data/model.v1.json", import.meta.url), "utf8")) as {
  quadrature: { min: number; max: number; points: number };
};

const started = performance.now();
const { groups, estimates } = reestimate();
const file = toOverride(estimates, model.quadrature);
validateOverride(file, readStats());
const seconds = (performance.now() - started) / 1000;

const f = (x: number, d = 4) => x.toFixed(d);
for (const g of ["ds004", "longform", "shortform"] as const) {
  const { mean, sd } = groups[g].prior;
  console.log(`prior ${g}: n ${groups[g].respondents.length}, μ̂ ${f(mean)}, σ̂ ${f(sd)}`);
}
console.log("itemId unit   n(ds004/long/short)  a (from → new, SE ln a)        b (from → new, SE b)           L at the mode, grid max");
for (const e of estimates) {
  const c = file.clones.find((x) => x.itemId === e.itemId);
  if (!c) throw new Error(`clone ${e.itemId} missing`);
  console.log(
    `${String(e.itemId).padStart(6)} ${`${e.template}-${e.distractor}`.padEnd(6)} ${`${e.n.ds004}/${e.n.longform}/${e.n.shortform}`.padEnd(20)} ` +
      `${f(c.from.a)} → ${f(c.a)} (${f(c.se.lnA)})   ${f(c.from.b)} → ${f(c.b)} (${f(c.se.b)})   ${e.mode.value.toFixed(6)}, ${e.mode.gridMax.toFixed(6)}`,
  );
}
console.log(`E1–E4 hold; estimated in ${seconds.toFixed(1)} s`);

if (check) {
  const committed = JSON.parse(readFileSync(OVERRIDE_URL, "utf8")) as unknown;
  if (JSON.stringify(committed) !== JSON.stringify(file)) {
    console.error("tools/items/reestimated-clones.json does not match a regeneration; run npm run gen:reestimate");
    process.exit(1);
  }
  console.log("tools/items/reestimated-clones.json matches a regeneration");
} else {
  writeFileSync(OVERRIDE_URL, toJson(file));
  console.log("wrote tools/items/reestimated-clones.json");
}
