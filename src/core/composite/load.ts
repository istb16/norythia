import { DataLoadError, MANIFEST_FILE, checkVersions, fetchJson, parse, type FetchLike } from "../data/load.ts";
import { FILE_NAME_PATTERN } from "../data/schemas.ts";
import { CompositeManifestSchema, CompositeModelSchema, type CompositeData } from "./schemas.ts";

/** The directory of the composite's data files. */
export const COMPOSITE_DATA_PATH = "/data/composite/";

/** Fetches the composite's manifest and model and validates both. Throws `DataLoadError`. */
export async function loadCompositeData(fetchImpl: FetchLike): Promise<CompositeData> {
  const rawManifest = await fetchJson(fetchImpl, MANIFEST_FILE, COMPOSITE_DATA_PATH);
  const name = (rawManifest as { files?: { model?: unknown } } | null)?.files?.model;
  if (typeof name === "string" && !FILE_NAME_PATTERN.test(name)) {
    throw new DataLoadError("file-name", MANIFEST_FILE, `refusing to fetch "${name}"`);
  }
  const manifest = parse(CompositeManifestSchema, MANIFEST_FILE, rawManifest);
  const rawModel = await fetchJson(fetchImpl, manifest.files.model, COMPOSITE_DATA_PATH);
  checkVersions(manifest, manifest.files.model, rawModel);
  return { manifest, model: parse(CompositeModelSchema, manifest.files.model, rawModel) };
}
