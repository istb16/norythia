import { readFileSync, writeFileSync } from "node:fs";
import {
  AGGREGATES_FILE,
  DATASET_DIR,
  aggregate,
  countrySample,
  parsePuf,
  pufColumns,
  toJson,
} from "./piaac.ts";

// Usage: node tools/norms/piaac-cli.ts <prgjpnp2.csv> <prgusap2.csv>
// The public-use files stay outside the repository; only the aggregates are written.
const [jpPath, usPath] = process.argv.slice(2);
if (!jpPath || !usPath) {
  throw new Error("usage: node tools/norms/piaac-cli.ts <prgjpnp2.csv> <prgusap2.csv>");
}

const load = (path: string) => countrySample(parsePuf(readFileSync(path, "utf8"), pufColumns()));
const jp = load(jpPath);
const us = load(usPath);

writeFileSync(new URL(AGGREGATES_FILE, DATASET_DIR), toJson(aggregate(jp, us)));
console.log(`wrote docs/reference/datasets/ds-006/${AGGREGATES_FILE}`);
