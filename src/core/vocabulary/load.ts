import { loadTaskFiles, type FetchLike } from "../data/load.ts";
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
export function loadVocabData(fetchImpl: FetchLike): Promise<VocabData> {
  return loadTaskFiles(fetchImpl, VOCAB_DATA_PATH, VocabManifestSchema, FILE_KEYS, checkVocabularyFiles);
}
