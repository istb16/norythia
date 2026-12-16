import { DataLoadError, MANIFEST_FILE, checkVersions, fetchJson, parse, type FetchLike } from "../data/load.ts";
import { FILE_NAME_PATTERN } from "../data/schemas.ts";
import { checkVocabularyFiles, VocabManifestSchema, type VocabData } from "./schemas.ts";

/** The directory of the vocabulary task's data files. */
export const VOCAB_DATA_PATH = "/data/vocabulary/";

const FILE_KEYS = ["items", "model", "scale", "correction", "status"] as const;

/**
 * Fetches the task's manifest and the files it lists, and validates them
 * with the strict schemas and the checks across files of
 * `checkVocabularyFiles` (versions against the manifest, the words and their
 * options, both correction hashes, the nodes against the display bounds,
 * every stored `met` recomputed with `conditionMet`). Throws
 * `DataLoadError`. Whether the task is experimental is derived from the
 * status (`experimental`), never stored.
 */
export async function loadVocabData(fetchImpl: FetchLike): Promise<VocabData> {
  const rawManifest = await fetchJson(fetchImpl, MANIFEST_FILE, VOCAB_DATA_PATH);
  const files = (rawManifest as { files?: unknown } | null)?.files;
  if (typeof files === "object" && files !== null) {
    for (const name of Object.values(files)) {
      if (typeof name !== "string" || !FILE_NAME_PATTERN.test(name)) {
        throw new DataLoadError("file-name", MANIFEST_FILE, `refusing to fetch "${String(name)}"`);
      }
    }
  }
  const manifest = parse(VocabManifestSchema, MANIFEST_FILE, rawManifest);
  const raw = await Promise.all(
    FILE_KEYS.map(async (key) => {
      const file = manifest.files[key];
      const value = await fetchJson(fetchImpl, file, VOCAB_DATA_PATH);
      checkVersions(manifest, file, value);
      return value;
    }),
  );
  const [items, model, scale, correction, status] = raw;
  try {
    return checkVocabularyFiles({ manifest: rawManifest, items, model, scale, correction, status });
  } catch (error) {
    throw new DataLoadError("schema", `${VOCAB_DATA_PATH}${MANIFEST_FILE}`, error instanceof Error ? error.message : String(error));
  }
}
