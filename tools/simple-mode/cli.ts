import { readFileSync, writeFileSync } from "node:fs";
import { dataVersions, makeWorld, PEOPLE, scenarios, simulate, SIMPLE_SEED, summarize } from "./compare.ts";

/**
 * `npm run sim:simple-mode` writes comparison-record.json;
 * `-- --check` simulates again and compares, writing nothing.
 */
const RECORD_URL = new URL("./comparison-record.json", import.meta.url);

const world = makeWorld();
const record = {
  command: "npm run sim:simple-mode",
  dataVersions: dataVersions(),
  seed: SIMPLE_SEED,
  results: scenarios(world).map((s) => summarize(s, simulate(world, s, PEOPLE))),
};
const text = `${JSON.stringify(record, null, 2)}\n`;
if (process.argv.includes("--check")) {
  if (readFileSync(RECORD_URL, "utf8") !== text) {
    console.error("comparison-record.json differs from a new run");
    process.exitCode = 1;
  } else console.log("comparison-record.json matches a new run");
} else {
  writeFileSync(RECORD_URL, text);
  for (const { scenario, gap, error, interval } of record.results) console.log(scenario.id, JSON.stringify({ gap, error, interval }));
}
