import * as v from "valibot";
import { describe, expect, it } from "vitest";
import correctionJson from "../../../public/data/correction.v1.json";
import itemsJson from "../../../public/data/items.v1.json";
import manifestJson from "../../../public/data/manifest.json";
import modelJson from "../../../public/data/model.v1.json";
import practiceJson from "../../../public/data/practice.v1.json";
import { DataLoadError, checkVersions, fetchJson, loadAllData, loadTests, parse, type FetchLike } from "../data/load.ts";
import { MAX_STORED_DATA_VERSION_LENGTH } from "./schema.ts";
import { ManifestFileName, ManifestSchema, manifestBaseEntries, versioned } from "../data/schemas.ts";
import { scaleFileFixture } from "../norms/testing.ts";

const FixtureManifestSchema = v.strictObject({
  ...manifestBaseEntries(2),
  files: v.strictObject({ steps: ManifestFileName }),
});
const FixtureStepsSchema = v.strictObject({ ...versioned(2), steps: v.array(v.number()) });

/** How a later test loads its own directory with the shared loader parts. */
async function loadFixture(fetchImpl: FetchLike): Promise<{ dataVersion: string; steps: number[] }> {
  const directory = "/data/fixture/";
  const manifest = parse(FixtureManifestSchema, "manifest.json", await fetchJson(fetchImpl, "manifest.json", directory));
  const raw = await fetchJson(fetchImpl, manifest.files.steps, directory);
  checkVersions(manifest, manifest.files.steps, raw);
  const steps = parse(FixtureStepsSchema, manifest.files.steps, raw);
  return { dataVersion: manifest.dataVersion, steps: steps.steps };
}

function files(): Record<string, unknown> {
  return structuredClone({
    "/data/manifest.json": manifestJson,
    "/data/items.v1.json": itemsJson,
    "/data/practice.v1.json": practiceJson,
    "/data/model.v1.json": modelJson,
    "/data/scale.v1.json": scaleFileFixture(manifestJson.dataVersion),
    "/data/correction.v1.json": correctionJson,
    "/data/fixture/manifest.json": {
      schemaVersion: 2,
      dataVersion: "fixture-1",
      provisional: true,
      files: { steps: "steps.v2.json" },
    },
    "/data/fixture/steps.v2.json": { schemaVersion: 2, dataVersion: "fixture-1", steps: [1, 2, 3] },
  });
}

function fakeFetch(served: Record<string, unknown>): FetchLike {
  return async (input) =>
    input in served
      ? new Response(JSON.stringify(served[input]), { status: 200, headers: { "content-type": "application/json" } })
      : new Response("<!doctype html>", { status: 200, headers: { "content-type": "text/html" } });
}

describe("loading several tests", () => {
  it("the fixture (schema version 2) loads beside matrix, whose manifest output is unchanged", async () => {
    const fetchImpl = fakeFetch(files());
    const loaded = await loadTests([
      { id: "matrix", load: () => loadAllData(fetchImpl) },
      { id: "fixture", load: () => loadFixture(fetchImpl) },
    ]);
    expect(loaded.get("fixture")).toEqual({ dataVersion: "fixture-1", steps: [1, 2, 3] });
    const matrix = loaded.get("matrix") as Awaited<ReturnType<typeof loadAllData>>;
    expect(matrix.manifest).toEqual(v.parse(ManifestSchema, manifestJson));
  });

  it("a fixture file of another version is refused", async () => {
    const served = files();
    served["/data/fixture/steps.v2.json"] = { schemaVersion: 1, dataVersion: "fixture-1", steps: [] };
    await expect(loadFixture(fakeFetch(served))).rejects.toMatchObject({ reason: "version" });
  });

  it("a data version longer than a stored session may carry is refused at load", async () => {
    const served = files();
    const long = "v".repeat(MAX_STORED_DATA_VERSION_LENGTH + 1);
    served["/data/fixture/manifest.json"] = { ...(served["/data/fixture/manifest.json"] as object), dataVersion: long };
    served["/data/fixture/steps.v2.json"] = { schemaVersion: 2, dataVersion: long, steps: [1] };
    await expect(loadFixture(fakeFetch(served))).rejects.toBeInstanceOf(DataLoadError);
  });

  it("one failing load rejects the whole load", async () => {
    const served = files();
    delete served["/data/fixture/manifest.json"];
    const fetchImpl = fakeFetch(served);
    const load = loadTests([
      { id: "matrix", load: () => loadAllData(fetchImpl) },
      { id: "fixture", load: () => loadFixture(fetchImpl) },
    ]);
    await expect(load).rejects.toBeInstanceOf(DataLoadError);
  });
});
