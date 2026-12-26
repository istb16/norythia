import { writeFileSync } from "node:fs";
import { toJson } from "../generate.ts";
import { CANDIDATE_FILE, generateCandidates } from "./generate.ts";

const file = generateCandidates();
writeFileSync(CANDIDATE_FILE, toJson(file));
console.log(`wrote tools/items/candidates/candidates.v1.json (${file.items.length} items, not calibrated)`);
