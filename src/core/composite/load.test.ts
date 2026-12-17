import { describe, expect, it } from "vitest";
import manifestJson from "../../../public/data/composite/manifest.json";
import modelJson from "../../../public/data/composite/model.v1.json";
import { DataLoadError, type FetchLike } from "../data/load.ts";
import { COMPOSITE_DATA_PATH, loadCompositeData } from "./load.ts";

const FILES: Record<string, unknown> = {
  [`${COMPOSITE_DATA_PATH}manifest.json`]: manifestJson,
  [`${COMPOSITE_DATA_PATH}model.v1.json`]: modelJson,
};

function fetchWith(edit: (path: string, value: unknown) => unknown = (_, value) => value): FetchLike {
  return (input: string) => {
    const body = FILES[input];
    if (body === undefined) return Promise.resolve(new Response("", { status: 404 }));
    return Promise.resolve(new Response(JSON.stringify(edit(input, structuredClone(body))), { status: 200, headers: { "Content-Type": "application/json" } }));
  };
}

describe("loadCompositeData (#18)", () => {
  it("loads the shipped manifest and model", async () => {
    const data = await loadCompositeData(fetchWith());
    expect(data.model.rho).toBe(modelJson.rho);
  });

  it("rejects a model whose data version differs from the manifest", async () => {
    const fetchImpl = fetchWith((path, value) => (path.endsWith("model.v1.json") ? { ...(value as object), dataVersion: "other" } : value));
    await expect(loadCompositeData(fetchImpl)).rejects.toBeInstanceOf(DataLoadError);
  });

  it("refuses a file name outside the pattern", async () => {
    const fetchImpl = fetchWith((path, value) => (path.endsWith("manifest.json") ? { ...(value as object), files: { model: "../x.json" } } : value));
    await expect(loadCompositeData(fetchImpl)).rejects.toBeInstanceOf(DataLoadError);
  });
});
