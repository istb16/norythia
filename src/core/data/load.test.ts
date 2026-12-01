import { describe, expect, it } from "vitest";
import itemsJson from "../../../public/data/items.v1.json";
import manifestJson from "../../../public/data/manifest.json";
import modelJson from "../../../public/data/model.v1.json";
import practiceJson from "../../../public/data/practice.v1.json";
import { normsFixture, scaleFileFixture } from "../norms/testing.ts";
import { DataLoadError, loadAllData, type DataLoadErrorReason, type FetchLike } from "./load.ts";

const JSON_TYPE = "application/json; charset=utf-8";
const INDEX_HTML = "<!doctype html><html><body><div id=\"root\"></div></body></html>";

function bundled(): Record<string, unknown> {
  return structuredClone({
    "/data/manifest.json": manifestJson,
    "/data/items.v1.json": itemsJson,
    "/data/practice.v1.json": practiceJson,
    "/data/model.v1.json": modelJson,
    "/data/scale.v1.json": scaleFileFixture(manifestJson.dataVersion),
  });
}

/** Behaves like the hosting rewrite: unknown paths get index.html with 200. */
function fakeFetch(files: Record<string, unknown>, requests: [string, RequestInit | undefined][] = []): FetchLike {
  return async (input, init) => {
    requests.push([input, init]);
    if (input in files) {
      const body = files[input];
      return new Response(typeof body === "string" ? body : JSON.stringify(body), {
        status: 200,
        headers: { "content-type": JSON_TYPE },
      });
    }
    return new Response(INDEX_HTML, { status: 200, headers: { "content-type": "text/html" } });
  };
}

async function failure(fetchImpl: FetchLike): Promise<DataLoadError> {
  try {
    await loadAllData(fetchImpl);
  } catch (error) {
    if (error instanceof DataLoadError) return error;
    throw error;
  }
  throw new Error("expected loadAllData to fail");
}

async function expectReason(fetchImpl: FetchLike, reason: DataLoadErrorReason): Promise<DataLoadError> {
  const error = await failure(fetchImpl);
  expect(error.reason).toBe(reason);
  return error;
}

describe("loadAllData", () => {
  it("loads and validates every bundled file without the HTTP cache", async () => {
    const requests: [string, RequestInit | undefined][] = [];
    const data = await loadAllData(fakeFetch(bundled(), requests));
    expect(data.items.items).toHaveLength(64);
    expect(data.practice.items.map((p) => p.id)).toEqual(["p1", "p2"]);
    expect(data.model.form.blockSize).toBe(8);
    expect(data.scale.norms?.status).toBe("estimated");
    expect(data.scale.norms?.references.map((r) => r.id)).toEqual(normsFixture().references.map((r) => r.id));
    expect(data.scale.norms?.references).toEqual(normsFixture().references);
    expect(data).not.toHaveProperty("resultTexts");
    expect(data.manifest.files).not.toHaveProperty("resultTexts");
    expect(requests.map(([url]) => url).sort()).toEqual(Object.keys(bundled()).sort());
    for (const [, init] of requests) {
      expect(init?.cache).toBe("no-cache");
    }
  });

  it("rejects an HTML response for a missing file", async () => {
    const files = bundled();
    delete files["/data/scale.v1.json"];
    const error = await expectReason(fakeFetch(files), "not-json");
    expect(error.file).toBe("scale.v1.json");
  });

  it("rejects an HTML response for the manifest", async () => {
    await expectReason(fakeFetch({}), "not-json");
  });

  it("rejects a body that is not JSON even with a JSON content type", async () => {
    const files = bundled();
    files["/data/model.v1.json"] = INDEX_HTML;
    await expectReason(fakeFetch(files), "not-json");
  });

  it("rejects HTTP errors", async () => {
    const fetchImpl: FetchLike = async () => new Response("", { status: 404 });
    await expectReason(fetchImpl, "network");
  });

  it("rejects network failures", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new TypeError("Failed to fetch");
    };
    await expectReason(fetchImpl, "network");
  });

  it.each(["../manifest.json", "https://example.com/items.json", "items.v1.JSON", "items v1.json"])(
    "does not fetch the file name %s",
    async (name) => {
      const files = bundled();
      const manifest = files["/data/manifest.json"] as typeof manifestJson;
      manifest.files.items = name;
      const requests: [string, RequestInit | undefined][] = [];
      await expectReason(fakeFetch(files, requests), "file-name");
      expect(requests.map(([url]) => url)).toEqual(["/data/manifest.json"]);
    },
  );

  it.each([
    ["dataVersion", "1999.01.01-1"],
    ["schemaVersion", 2],
  ])("rejects a file whose %s differs from the manifest", async (field, value) => {
    const files = bundled();
    (files["/data/items.v1.json"] as Record<string, unknown>)[field] = value;
    const error = await expectReason(fakeFetch(files), "version");
    expect(error.file).toBe("items.v1.json");
  });

  it("rejects data that fails its schema", async () => {
    const files = bundled();
    (files["/data/model.v1.json"] as typeof modelJson).timing.itemSeconds = -1;
    const error = await expectReason(fakeFetch(files), "schema");
    expect(error.file).toBe("model.v1.json");
  });

  it.each([
    ["a block size that does not divide the bank", (files: Record<string, unknown>) => {
      (files["/data/model.v1.json"] as typeof modelJson).form.blockSize = 6;
    }],
    ["a bank that is not a multiple of the block size", (files: Record<string, unknown>) => {
      (files["/data/items.v1.json"] as typeof itemsJson).items.pop();
    }],
  ])("rejects %s", async (_, mutate) => {
    const files = bundled();
    mutate(files);
    const error = await expectReason(fakeFetch(files), "schema");
    expect(error.file).toBe("items.v1.json");
    expect(error.message).toMatch(/block size/);
  });

  it.each([8, 9])("rejects a short form of %i blocks, which is not below the 8 blocks of the bank", async (shortBlocks) => {
    const files = bundled();
    (files["/data/model.v1.json"] as typeof modelJson).form.shortBlocks = shortBlocks;
    const error = await expectReason(fakeFetch(files), "schema");
    expect(error.file).toBe("model.v1.json");
    expect(error.message).toMatch(/shortBlocks/);
  });

  it("accepts a short form one block below the bank's block count", async () => {
    const files = bundled();
    (files["/data/model.v1.json"] as typeof modelJson).form.shortBlocks = 7;
    const data = await loadAllData(fakeFetch(files));
    expect(data.model.form.shortBlocks).toBe(7);
  });
});
