import { DataLoadError, MANIFEST_FILE, checkVersions, fetchJson, parse, type FetchLike } from "../data/load.ts";
import { FILE_NAME_PATTERN } from "../data/schemas.ts";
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
export async function loadScodeData(fetchImpl: FetchLike): Promise<ScData> {
  const rawManifest = await fetchJson(fetchImpl, MANIFEST_FILE, SCODE_DATA_PATH);
  const files = (rawManifest as { files?: unknown } | null)?.files;
  if (typeof files === "object" && files !== null) {
    for (const name of Object.values(files)) {
      if (typeof name !== "string" || !FILE_NAME_PATTERN.test(name)) {
        throw new DataLoadError("file-name", MANIFEST_FILE, `refusing to fetch "${String(name)}"`);
      }
    }
  }
  const manifest = parse(ScManifestSchema, MANIFEST_FILE, rawManifest);
  const raw = await Promise.all(
    FILE_KEYS.map(async (key) => {
      const file = manifest.files[key];
      const value = await fetchJson(fetchImpl, file, SCODE_DATA_PATH);
      checkVersions(manifest, file, value);
      return value;
    }),
  );
  const [glyphs, model, scale, status] = raw;
  try {
    return checkSymbolCodingFiles({ manifest: rawManifest, glyphs, model, scale, status });
  } catch (error) {
    throw new DataLoadError("schema", `${SCODE_DATA_PATH}${MANIFEST_FILE}`, error instanceof Error ? error.message : String(error));
  }
}
