import * as v from "valibot";
import { fetchJson, parse, type FetchLike } from "../data/load.ts";
import { LayerSchema, OPTION_COUNT } from "../data/schemas.ts";
import { rngFor, shuffled } from "../irt/rng.ts";

/**
 * The unscored candidate items (#18) shown to contributors after the test.
 * `public/data/candidates/items.v1.json` is written by `npm run
 * gen:candidates` from the candidate bank; it holds what is drawn and
 * no key, since nothing here is scored.
 */
export const CANDIDATES_DIRECTORY = "/data/candidates/";
export const CANDIDATES_FILE = "items.v1.json";

/** Candidate cells hold up to this many figures (the count and overlay rules), more than the test's items. */
const MAX_LAYERS = 7;

const CandidateCell = v.strictObject({
  layers: v.pipe(v.array(LayerSchema), v.minLength(1), v.maxLength(MAX_LAYERS)),
});

const CandidateSchema = v.strictObject({
  id: v.pipe(v.string(), v.regex(/^t\d{3}-(md|pd)$/)),
  structure: v.pipe(v.number(), v.integer(), v.minValue(1)),
  cells: v.pipe(v.array(CandidateCell), v.length(8)),
  options: v.pipe(v.array(CandidateCell), v.length(OPTION_COUNT)),
});
export type Candidate = v.InferOutput<typeof CandidateSchema>;

export const CandidatesFileSchema = v.strictObject({
  schemaVersion: v.literal(1),
  candidateVersion: v.pipe(v.string(), v.regex(/^[0-9a-z.-]{1,64}$/)),
  items: v.pipe(v.array(CandidateSchema), v.minLength(1)),
});
export type CandidatesFile = v.InferOutput<typeof CandidatesFileSchema>;

/** Throws `DataLoadError`. */
export async function loadCandidates(fetchImpl: FetchLike): Promise<CandidatesFile> {
  return parse(CandidatesFileSchema, CANDIDATES_FILE, await fetchJson(fetchImpl, CANDIDATES_FILE, CANDIDATES_DIRECTORY));
}

/**
 * The extra items of the sitting with this seed: `count` structures drawn
 * with equal chance, and one item of each, since the MD and PD items of a
 * structure show the same cells.
 */
export function drawExtra(file: CandidatesFile, seed: number, count: number): string[] {
  const rng = rngFor(seed, "contribution");
  const structures = [...new Set(file.items.map((item) => item.structure))];
  return shuffled(structures, rng)
    .slice(0, count)
    .map((structure) => {
      const items = file.items.filter((item) => item.structure === structure);
      return items[Math.floor(rng() * items.length)]?.id ?? "";
    });
}
