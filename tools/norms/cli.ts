import { writeFileSync } from "node:fs";
import { FILE_NAMES, toJson } from "../items/generate.ts";
import { computeNorms, scaleFile, toNorms } from "./generate.ts";

// Usage: node tools/norms/cli.ts
// Runs the norms chain on the committed datasets and writes public/data/scale.v1.json.
const computation = computeNorms();
const norms = toNorms(computation);
writeFileSync(new URL(`../../public/data/${FILE_NAMES.scale}`, import.meta.url), toJson(scaleFile(norms)));

const { counts, marginal, regression, us, usCov } = computation;
console.log(`screening: ${JSON.stringify(counts)}`);
console.log(`marginal: mean ${marginal.mean.toFixed(4)}, sd ${marginal.sd.toFixed(4)}`);
console.log(`regression: n ${regression.n}, sd ${regression.sd.toFixed(4)}`);
console.log(`US 18-64: mean ${us.mean.toFixed(4)}, sd ${us.sd.toFixed(4)}, cov ${JSON.stringify(usCov)}`);
for (const d of norms.chain.bridge.domains) console.log(`bridge ${d.id}: gap ${d.gap}, sdRatio ${d.sdRatio}`);
const { selection, transfer } = norms.chain.allowances;
console.log(`allowances: selection ${selection}, transfer ${transfer}`);
for (const ref of norms.references) {
  const { country, ageMin, ageMax } = ref.population;
  console.log(`${country} ${ageMin}-${ageMax} (allowance ${ref.allowance}): ${JSON.stringify(ref.overall)}`);
  for (const g of ref.ageGroups) console.log(`${country} ${g.id}: ${JSON.stringify({ ...g, id: undefined })}`);
}
console.log(`wrote public/data/${FILE_NAMES.scale}`);
