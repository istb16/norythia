import { DataLoadError, MANIFEST_FILE, checkVersions, fetchJson, parse, type FetchLike } from "../data/load.ts";
import { FILE_NAME_PATTERN } from "../data/schemas.ts";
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
export async function loadMrotData(fetchImpl: FetchLike): Promise<MrotData> {
  const rawManifest = await fetchJson(fetchImpl, MANIFEST_FILE, MROT_DATA_PATH);
  const files = (rawManifest as { files?: unknown } | null)?.files;
  if (typeof files === "object" && files !== null) {
    for (const name of Object.values(files)) {
      if (typeof name !== "string" || !FILE_NAME_PATTERN.test(name)) {
        throw new DataLoadError("file-name", MANIFEST_FILE, `refusing to fetch "${String(name)}"`);
      }
    }
  }
  const manifest = parse(MrotManifestSchema, MANIFEST_FILE, rawManifest);
  const raw = await Promise.all(
    FILE_KEYS.map(async (key) => {
      const file = manifest.files[key];
      const value = await fetchJson(fetchImpl, file, MROT_DATA_PATH);
      checkVersions(manifest, file, value);
      return value;
    }),
  );
  const [items, figures, model, scale, correction, status] = raw;
  try {
    return checkMentalRotationFiles({ manifest: rawManifest, items, figures, model, scale, correction, status });
  } catch (error) {
    throw new DataLoadError("schema", `${MROT_DATA_PATH}${MANIFEST_FILE}`, error instanceof Error ? error.message : String(error));
  }
}
