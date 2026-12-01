import { readFileSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { SESSION_MODES } from "../../src/core/session/engine.ts";
import { FILE_NAMES, toJson } from "../items/generate.ts";
import { CURVES, DATA_DIR, RECORD_URL, buildCorrection, compareCorrection, compareRecord, readInputs, readRecord } from "./generate.ts";

// Usage: node tools/correction/cli.ts [--check] [--workers n]
// Simulates both versions and writes public/data/correction.v1.json and
// tools/correction/generation-record.json. With --check, regenerates in full
// and compares both with the committed files instead, exiting non-zero on
// drift. --workers sets the number of worker threads (default: every
// available core); the output does not depend on it.
const args = process.argv.slice(2);
const check = args.includes("--check");
const workersAt = args.indexOf("--workers");
const workers = workersAt >= 0 ? Number(args[workersAt + 1]) : availableParallelism();
if (!Number.isInteger(workers) || workers < 1) {
  console.error("--workers needs a positive integer");
  process.exit(2);
}
const target = new URL(FILE_NAMES.correction, DATA_DIR);

const started = performance.now();
const { file, record, raw, summaries } = await buildCorrection(readInputs(), { workers });
const seconds = (performance.now() - started) / 1000;

const fmt = (x: number) => x.toFixed(4).padStart(8);
for (const form of SESSION_MODES) {
  console.log(`${form} (${file.forms[form].items} items): θ, mean ± se, lower ± se, upper ± se (before the repair)`);
  for (const s of raw[form]) {
    console.log(
      `${s.theta.toFixed(1).padStart(5)} ${fmt(s.mean)} ±${s.meanSe.toFixed(4)} ${fmt(s.lower)} ±${s.lowerSe.toFixed(4)} ${fmt(s.upper)} ±${s.upperSe.toFixed(4)}`,
    );
  }
  const f = file.forms[form];
  const range = (list: readonly number[]) => `${list[0]} to ${list[list.length - 1]}`;
  console.log(`${form}: mean ${range(f.mean)}, lower ${range(f.lower)}, upper ${range(f.upper)}`);
  for (const curve of CURVES) {
    const r = record.repairs[form][curve];
    const moved = r.nodes.map((n) => {
      const after = summaries[form][n.index]?.[curve] ?? NaN;
      return `θ ${raw[form][n.index]?.theta} ${n.before} → ${after.toFixed(6)}`;
    });
    console.log(`${form} ${curve}: ${r.violations} violation(s), ${r.nodes.length} node(s) repaired${moved.length > 0 ? `: ${moved.join("; ")}` : ""}`);
  }
}
console.log(`inputsHash ${file.method.inputsHash}, tablesHash ${file.method.tablesHash}`);
console.log(`ruleVersion ${record.ruleVersion}, pathDigest ${record.pathDigest}`);
console.log(`simulated in ${seconds.toFixed(1)} s with ${workers} worker(s)`);

if (check) {
  const committed = JSON.parse(readFileSync(target, "utf8")) as unknown;
  const drift = [...compareCorrection(committed, file), ...compareRecord(readRecord(), record)];
  if (drift.length > 0) {
    for (const line of drift.slice(0, 50)) console.error(line);
    if (drift.length > 50) console.error(`… and ${drift.length - 50} more`);
    console.error(
      `public/data/${FILE_NAMES.correction} or tools/correction/generation-record.json does not match a regeneration; run npm run gen:correction`,
    );
    process.exit(1);
  }
  console.log(`public/data/${FILE_NAMES.correction} and tools/correction/generation-record.json match a regeneration`);
} else {
  writeFileSync(target, toJson(file));
  writeFileSync(RECORD_URL, toJson(record));
  console.log(`wrote public/data/${FILE_NAMES.correction} and tools/correction/generation-record.json`);
}
