import { writeFileSync } from "node:fs";
import { toJson } from "../generate.ts";
import { CANDIDATE_FILE, generateCandidates, SHOWN_CANDIDATE_FILE, shownCandidates } from "./generate.ts";

const file = generateCandidates();
writeFileSync(CANDIDATE_FILE, toJson(file));
writeFileSync(SHOWN_CANDIDATE_FILE, `${JSON.stringify(shownCandidates(file))}\n`);
console.log(`wrote tools/items/candidates/candidates.v1.json and public/data/candidates/items.v1.json (${file.items.length} items, not calibrated)`);
