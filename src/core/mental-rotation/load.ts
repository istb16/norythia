import { loadTaskFiles, type FetchLike } from "../data/load.ts";
import { checkMentalRotationFiles, MrotManifestSchema, type MrotData } from "./schemas.ts";

/** The directory of the mental rotation task's data files. */
export const MROT_DATA_PATH = "/data/mental-rotation/";

const FILE_KEYS = ["items", "figures", "model", "scale", "correction", "status"] as const;

/**
 * Fetches the task's manifest and the files it lists, and validates them
 * with the strict schemas and the checks across files of
 * `checkMentalRotationFiles` (versions against the manifest, the four blocks,
 * the 12 connected figures, the order counts, both correction hashes, the
 * nodes against the display bounds, every stored `met` recomputed with
 * `conditionMet`). Throws `DataLoadError`. Whether the task is experimental
 * is derived from the status (`experimental`), never stored.
 */
export function loadMrotData(fetchImpl: FetchLike): Promise<MrotData> {
  return loadTaskFiles(fetchImpl, MROT_DATA_PATH, MrotManifestSchema, FILE_KEYS, checkMentalRotationFiles);
}
