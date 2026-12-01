import { readFileSync, writeFileSync } from "node:fs";
import { SESSION_MODES } from "../../src/core/session/engine.ts";
import { FILE_NAMES, toJson } from "../items/generate.ts";
import { DATA_DIR, buildCorrection, compareCorrection } from "./generate.ts";

// Usage: node tools/correction/cli.ts [--check]
// Simulates both forms and writes public/data/correction.v1.json. With --check,
// regenerates in full and compares with the committed file instead, exiting
// non-zero on drift.
const check = process.argv.slice(2).includes("--check");
const target = new URL(FILE_NAMES.correction, DATA_DIR);

const started = performance.now();
const { file, summaries } = buildCorrection();
const seconds = (performance.now() - started) / 1000;

const fmt = (x: number) => x.toFixed(4).padStart(8);
for (const form of SESSION_MODES) {
  console.log(`${form} (${file.forms[form].items} items): θ, mean ± se, lower ± se, upper ± se`);
  for (const s of summaries[form]) {
    console.log(
      `${s.theta.toFixed(1).padStart(5)} ${fmt(s.mean)} ±${s.meanSe.toFixed(4)} ${fmt(s.lower)} ±${s.lowerSe.toFixed(4)} ${fmt(s.upper)} ±${s.upperSe.toFixed(4)}`,
    );
  }
  const f = file.forms[form];
  const range = (list: readonly number[]) => `${list[0]} to ${list[list.length - 1]}`;
  console.log(`${form}: mean ${range(f.mean)}, lower ${range(f.lower)}, upper ${range(f.upper)}`);
}
console.log(`inputsHash ${file.method.inputsHash}, tablesHash ${file.method.tablesHash}`);
console.log(`simulated in ${seconds.toFixed(1)} s`);

if (check) {
  const committed = JSON.parse(readFileSync(target, "utf8")) as unknown;
  const drift = compareCorrection(committed, file);
  if (drift.length > 0) {
    for (const line of drift.slice(0, 50)) console.error(line);
    if (drift.length > 50) console.error(`… and ${drift.length - 50} more`);
    console.error(`public/data/${FILE_NAMES.correction} does not match a regeneration; run npm run gen:correction`);
    process.exit(1);
  }
  console.log(`public/data/${FILE_NAMES.correction} matches a regeneration`);
} else {
  writeFileSync(target, toJson(file));
  console.log(`wrote public/data/${FILE_NAMES.correction}`);
}
