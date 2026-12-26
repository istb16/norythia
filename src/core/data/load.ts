import * as v from "valibot";
import { correctionInputsHash, correctionTablesHash } from "../irt/correction.ts";
import { SESSION_MODES, formLength, structureCount } from "../session/engine.ts";
import {
  DATA_FILE_SCHEMAS,
  FILE_NAME_PATTERN,
  ManifestSchema,
  type CorrectionFile,
  type DataFileKey,
  type ItemsFile,
  type LoadedData,
  type Manifest,
  type Model,
  type Scale,
} from "./schemas.ts";

export type { LoadedData };

const DATA_BASE_PATH = "/data/";
export const MANIFEST_FILE = "manifest.json";

export type DataLoadErrorReason = "network" | "not-json" | "file-name" | "version" | "schema";

export class DataLoadError extends Error {
  readonly reason: DataLoadErrorReason;
  readonly file: string;

  constructor(reason: DataLoadErrorReason, file: string, message: string) {
    super(`${file}: ${message}`);
    this.name = "DataLoadError";
    this.reason = reason;
    this.file = file;
  }
}

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** The page's `fetch`, looked up at each call. */
export const browserFetch: FetchLike = (input, init) => fetch(input, init);

/**
 * Fetches and parses one JSON file of `directory` (the matrix test's is
 * `/data/`, a later test's `/data/<id>/`). Throws `DataLoadError`.
 */
export async function fetchJson(fetchImpl: FetchLike, file: string, directory: string = DATA_BASE_PATH): Promise<unknown> {
  let response: Response;
  try {
    response = await fetchImpl(`${directory}${file}`, { cache: "no-cache" });
  } catch (error) {
    throw new DataLoadError("network", file, `request failed (${String(error)})`);
  }
  if (!response.ok) {
    throw new DataLoadError("network", file, `HTTP ${response.status}`);
  }
  // Missing files come back as index.html with 200 because of the SPA rewrite.
  const contentType = response.headers.get("content-type") ?? "";
  if (!/\bjson\b/i.test(contentType)) {
    throw new DataLoadError("not-json", file, `unexpected content type "${contentType}"`);
  }
  const text = await response.text();
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new DataLoadError("not-json", file, "response is not valid JSON");
  }
}

/** Validates `value` against `schema`; throws a `schema` `DataLoadError` naming the first issue. */
export function parse<const TSchema extends v.GenericSchema>(
  schema: TSchema,
  file: string,
  value: unknown,
): v.InferOutput<TSchema> {
  const result = v.safeParse(schema, value);
  if (!result.success) {
    const issue = result.issues[0];
    const path = issue ? (v.getDotPath(issue) ?? "") : "";
    throw new DataLoadError("schema", file, `${path ? `${path}: ` : ""}${issue?.message ?? "invalid"}`);
  }
  return result.output;
}

/** Throws a `version` `DataLoadError` unless `value` carries the manifest's schema and data versions. */
export function checkVersions(
  manifest: { readonly schemaVersion: number; readonly dataVersion: string },
  file: string,
  value: unknown,
): void {
  const record = (typeof value === "object" && value !== null ? value : {}) as Record<string, unknown>;
  if (record.schemaVersion !== manifest.schemaVersion || record.dataVersion !== manifest.dataVersion) {
    throw new DataLoadError(
      "version",
      file,
      `version ${String(record.schemaVersion)}/${String(record.dataVersion)} does not match manifest ${manifest.schemaVersion}/${manifest.dataVersion}`,
    );
  }
}

/** Fetches the manifest of `directory`, refuses unsafe file names, and validates it. Throws `DataLoadError`. */
async function loadManifest<const TSchema extends v.GenericSchema>(
  fetchImpl: FetchLike,
  directory: string,
  schema: TSchema,
): Promise<{ readonly raw: unknown; readonly manifest: v.InferOutput<TSchema> }> {
  const raw = await fetchJson(fetchImpl, MANIFEST_FILE, directory);
  const files = (raw as { files?: unknown } | null)?.files;
  if (typeof files === "object" && files !== null) {
    for (const name of Object.values(files)) {
      if (typeof name !== "string" || !FILE_NAME_PATTERN.test(name)) {
        throw new DataLoadError("file-name", MANIFEST_FILE, `refusing to fetch "${String(name)}"`);
      }
    }
  }
  return { raw, manifest: parse(schema, MANIFEST_FILE, raw) };
}

/** What a task's manifest names: its versions and one file per key. */
type TaskManifest<K extends string> = {
  readonly schemaVersion: number;
  readonly dataVersion: string;
  readonly files: Readonly<Record<K, string>>;
};

/**
 * Loads the data of a task registered after the matrix test: the manifest of
 * `directory` and the file of every key, each checked against the manifest's
 * versions, then handed unparsed to `check`, the task's own validation of
 * every file and across them. Throws `DataLoadError`, also for what `check`
 * throws.
 */
export async function loadTaskFiles<K extends string, T>(
  fetchImpl: FetchLike,
  directory: string,
  schema: v.GenericSchema<unknown, TaskManifest<K>>,
  keys: readonly K[],
  check: (files: { readonly manifest: unknown } & Readonly<Record<K, unknown>>) => T,
): Promise<T> {
  const { raw, manifest } = await loadManifest(fetchImpl, directory, schema);
  const entries = await Promise.all(
    keys.map(async (key) => {
      const file = manifest.files[key];
      const value = await fetchJson(fetchImpl, file, directory);
      checkVersions(manifest, file, value);
      return [key, value] as const;
    }),
  );
  try {
    return check({ manifest: raw, ...(Object.fromEntries(entries) as Record<K, unknown>) });
  } catch (error) {
    throw new DataLoadError("schema", `${directory}${MANIFEST_FILE}`, error instanceof Error ? error.message : String(error));
  }
}

async function loadFile<K extends DataFileKey>(
  fetchImpl: FetchLike,
  manifest: Manifest,
  key: K,
): Promise<v.InferOutput<(typeof DATA_FILE_SCHEMAS)[K]>> {
  const file = manifest.files[key];
  const raw = await fetchJson(fetchImpl, file);
  checkVersions(manifest, file, raw);
  return parse(DATA_FILE_SCHEMAS[key], file, raw);
}

/**
 * Ties the correction tables to the other files: both hashes must match, each
 * form's item count must be the form's length, and the true-θ nodes must
 * reach every display bound of every reference group, also after the
 * sensitivity shift by the reference's allowance.
 */
function checkCorrection(manifest: Manifest, items: ItemsFile, model: Model, scale: Scale, correction: CorrectionFile): void {
  const file = manifest.files.correction;
  const fail = (message: string): never => {
    throw new DataLoadError("schema", file, message);
  };
  if (correction.method.inputsHash !== correctionInputsHash(items.items, model)) {
    fail(`method.inputsHash does not match ${manifest.files.items} and ${manifest.files.model}`);
  }
  if (correction.method.tablesHash !== correctionTablesHash(correction)) {
    fail("method.tablesHash does not match the tables");
  }
  for (const mode of SESSION_MODES) {
    const expected = formLength({ items, model }, mode);
    if (correction.forms[mode].items !== expected) {
      fail(`forms.${mode}.items ${correction.forms[mode].items} is not the form length ${expected}`);
    }
  }
  const norms = scale.norms;
  if (norms === null) return;
  const thetaMin = correction.theta[0] ?? NaN;
  const thetaMax = correction.theta[correction.theta.length - 1] ?? NaN;
  const { zMin, zMax } = norms.display;
  for (const reference of norms.references) {
    const delta = reference.allowance;
    for (const group of [reference.overall, ...reference.ageGroups]) {
      const low = group.mean - delta + zMin * group.sd;
      const high = group.mean + delta + zMax * group.sd;
      if (!(thetaMin <= low && thetaMax >= high)) {
        fail(
          `theta ${thetaMin} to ${thetaMax} does not reach ${low} to ${high} needed by reference ${reference.id} in ${manifest.files.scale}`,
        );
      }
    }
  }
}

/**
 * Fetches the manifest and every data file it lists, and validates them.
 * Throws `DataLoadError` on non-JSON responses, unsafe file names, version
 * mismatches and schema failures, including a short version that is not
 * shorter than the bank's structure count and correction tables that do not
 * fit the other files.
 */
export async function loadAllData(fetchImpl: FetchLike): Promise<LoadedData> {
  const { manifest } = await loadManifest(fetchImpl, DATA_BASE_PATH, ManifestSchema);

  const [items, practice, model, scale, correction] = await Promise.all([
    loadFile(fetchImpl, manifest, "items"),
    loadFile(fetchImpl, manifest, "practice"),
    loadFile(fetchImpl, manifest, "model"),
    loadFile(fetchImpl, manifest, "scale"),
    loadFile(fetchImpl, manifest, "correction"),
  ]);

  // The short version must be a proper part of the standard one, which gives
  // one item of every structure, so this spans two files.
  const structures = structureCount({ items });
  if (model.cat.shortItems >= structures) {
    throw new DataLoadError(
      "schema",
      manifest.files.model,
      `cat.shortItems ${model.cat.shortItems} must be below the ${structures} structures of ${manifest.files.items}`,
    );
  }
  checkCorrection(manifest, items, model, scale, correction);
  return { manifest, items, practice, model, scale, correction };
}

/**
 * Loads every test's data, all or nothing: the first failure rejects the
 * whole load. Files deploy together with the code, so a broken file is a
 * broken release.
 */
export async function loadTests(
  loaders: readonly { readonly id: string; readonly load: () => Promise<unknown> }[],
): Promise<ReadonlyMap<string, unknown>> {
  const loaded = await Promise.all(loaders.map(async ({ id, load }) => [id, await load()] as const));
  return new Map(loaded);
}
