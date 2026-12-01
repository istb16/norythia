import * as v from "valibot";
import { correctionInputsHash, correctionTablesHash } from "../irt/correction.ts";
import { SESSION_MODES, formLength } from "../session/engine.ts";
import {
  DATA_FILE_SCHEMAS,
  FILE_NAME_PATTERN,
  ManifestSchema,
  type CorrectionFile,
  type DataFileKey,
  type ItemsFile,
  type Manifest,
  type Model,
  type PracticeFile,
  type Scale,
} from "./schemas.ts";

export const DATA_BASE_PATH = "/data/";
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

export interface LoadedData {
  manifest: Manifest;
  items: ItemsFile;
  practice: PracticeFile;
  model: Model;
  scale: Scale;
  correction: CorrectionFile;
}

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

async function fetchJson(fetchImpl: FetchLike, file: string): Promise<unknown> {
  let response: Response;
  try {
    response = await fetchImpl(`${DATA_BASE_PATH}${file}`, { cache: "no-cache" });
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

function parse<const TSchema extends v.GenericSchema>(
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

function checkVersions(manifest: Manifest, file: string, value: unknown): void {
  const record = (typeof value === "object" && value !== null ? value : {}) as Record<string, unknown>;
  if (record.schemaVersion !== manifest.schemaVersion || record.dataVersion !== manifest.dataVersion) {
    throw new DataLoadError(
      "version",
      file,
      `version ${String(record.schemaVersion)}/${String(record.dataVersion)} does not match manifest ${manifest.schemaVersion}/${manifest.dataVersion}`,
    );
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
 * mismatches and schema failures, including a bank whose size is not a
 * multiple of the form's block size and correction tables that do not fit
 * the other files.
 */
export async function loadAllData(fetchImpl: FetchLike): Promise<LoadedData> {
  const rawManifest = await fetchJson(fetchImpl, MANIFEST_FILE);

  const files = (rawManifest as { files?: unknown } | null)?.files;
  if (typeof files === "object" && files !== null) {
    for (const name of Object.values(files)) {
      if (typeof name !== "string" || !FILE_NAME_PATTERN.test(name)) {
        throw new DataLoadError("file-name", MANIFEST_FILE, `refusing to fetch "${String(name)}"`);
      }
    }
  }
  const manifest = parse(ManifestSchema, MANIFEST_FILE, rawManifest);

  const [items, practice, model, scale, correction] = await Promise.all([
    loadFile(fetchImpl, manifest, "items"),
    loadFile(fetchImpl, manifest, "practice"),
    loadFile(fetchImpl, manifest, "model"),
    loadFile(fetchImpl, manifest, "scale"),
    loadFile(fetchImpl, manifest, "correction"),
  ]);

  // The fixed form cuts the bank into blocks, so this spans two files.
  const { blockSize, shortBlocks } = model.form;
  if (items.items.length % blockSize !== 0) {
    throw new DataLoadError(
      "schema",
      manifest.files.items,
      `${items.items.length} items is not a multiple of the block size ${blockSize} in ${manifest.files.model}`,
    );
  }
  // The short form must be a proper part of the fixed form.
  if (shortBlocks >= items.items.length / blockSize) {
    throw new DataLoadError(
      "schema",
      manifest.files.model,
      `form.shortBlocks ${shortBlocks} must be below the ${items.items.length / blockSize} blocks of ${manifest.files.items}`,
    );
  }
  checkCorrection(manifest, items, model, scale, correction);
  return { manifest, items, practice, model, scale, correction };
}
