import { loadTaskFiles, type FetchLike } from "../data/load.ts";
import { checkSymbolCodingFiles, ScManifestSchema, type ScData } from "./schemas.ts";

/** The directory of the symbol coding task's data files. */
export const SCODE_DATA_PATH = "/data/symbol-coding/";

const FILE_KEYS = ["glyphs", "model", "scale", "status"] as const;

/**
 * Fetches the task's manifest and the files it lists, and validates them
 * with the strict schemas and the checks across files of
 * `checkSymbolCodingFiles` (versions against the manifest, nine distinct
 * glyphs, every table non-decreasing within its end bounds, the error and the
 * reliabilities recomputed, the age bands, the timing and flag constants
 * inside their frozen bounds, every stored `met` recomputed with
 * `conditionMet`). Throws `DataLoadError`. Whether the task is experimental is
 * derived from the status (`experimental`), never stored.
 */
export function loadScodeData(fetchImpl: FetchLike): Promise<ScData> {
  return loadTaskFiles(fetchImpl, SCODE_DATA_PATH, ScManifestSchema, FILE_KEYS, checkSymbolCodingFiles);
}
