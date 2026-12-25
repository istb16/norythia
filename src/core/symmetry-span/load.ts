import { loadTaskFiles, type FetchLike } from "../data/load.ts";
import { checkSymmetrySpanFiles, SspanManifestSchema, type SspanData } from "./schemas.ts";

/** The directory of the symmetry span task's data files. */
export const SSPAN_DATA_PATH = "/data/symmetry-span/";

const FILE_KEYS = ["items", "model", "scale", "correction", "status"] as const;

/**
 * Fetches the task's manifest and the files it lists, and validates them
 * with the strict schemas and the checks across files of
 * `checkSymmetrySpanFiles` (versions, the fixed order against the set sizes,
 * the form length, both correction hashes, the nodes against the display
 * bounds, every stored `met` recomputed with `conditionMet`). Throws
 * `DataLoadError`. Whether the task is experimental is derived from the
 * status (`experimental`), never stored.
 */
export function loadSspanData(fetchImpl: FetchLike): Promise<SspanData> {
  return loadTaskFiles(fetchImpl, SSPAN_DATA_PATH, SspanManifestSchema, FILE_KEYS, checkSymmetrySpanFiles);
}
