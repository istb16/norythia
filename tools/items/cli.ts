import { writeFileSync } from "node:fs";
import { FILE_NAMES, generateBank, generateManifest, toJson } from "./generate.ts";

const dataDir = new URL("../../public/data/", import.meta.url);

const { items, practice } = generateBank();
const outputs: [string, unknown][] = [
  [FILE_NAMES.items, items],
  [FILE_NAMES.practice, practice],
  ["manifest.json", generateManifest()],
];

for (const [name, value] of outputs) {
  writeFileSync(new URL(name, dataDir), toJson(value));
  console.log(`wrote public/data/${name}`);
}
