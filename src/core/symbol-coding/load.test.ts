import { describe, expect, it } from "vitest";
import { DataLoadError, type FetchLike } from "../data/load.ts";
import { loadScodeData, SCODE_DATA_PATH } from "./load.ts";
import { SCODE_FILES, scodeShippedFiles } from "./testing.ts";

/** A fetch over the shipped files, with `edit` applied to one file's JSON. */
function fetchWith(edit: (path: string, value: unknown) => unknown = (_, value) => value): FetchLike & { readonly requested: string[] } {
  const requested: string[] = [];
  const impl = (input: string) => {
    requested.push(input);
    const body = Object.hasOwn(SCODE_FILES, input) ? SCODE_FILES[input] : undefined;
    if (body === undefined) return Promise.resolve(new Response("", { status: 404 }));
    const headers = { "Content-Type": "application/json" };
    return Promise.resolve(new Response(JSON.stringify(edit(input, structuredClone(body))), { status: 200, headers }));
  };
  return Object.assign(impl, { requested });
}

const FILES = ["glyphs", "model", "scale", "status"] as const;

describe("loadScodeData", () => {
  it("loads the shipped files from the task's own directory", async () => {
    const fetchImpl = fetchWith();
    expect(await loadScodeData(fetchImpl)).toEqual(scodeShippedFiles());
    expect(fetchImpl.requested.every((path) => path.startsWith(SCODE_DATA_PATH))).toBe(true);
    expect(fetchImpl.requested).toHaveLength(5);
  });

  it("holds the owner's timing and flag constants", () => {
    const { model } = scodeShippedFiles();
    expect(model).toMatchObject({ minStepMs: 300, clockToleranceMs: 2000, conditions: { accuracy: { min: 0.8 } }, maxResponses: 900 });
  });

  it.each([
    ["minStepMs", { minStepMs: 99 }],
    ["minStepMs", { minStepMs: 401 }],
    ["clockToleranceMs", { clockToleranceMs: 5001 }],
    ["conditions.accuracy.min", { conditions: { accuracy: { min: 0.96 } } }],
    ["conditions.accuracy.min", { conditions: { accuracy: { min: 0.49 } } }],
  ])("rejects a model file with %s outside its frozen bound", async (_name, change) => {
    const fetchImpl = fetchWith((path, value) => (path.endsWith("/model.v1.json") ? { ...(value as object), ...change } : value));
    await expect(loadScodeData(fetchImpl)).rejects.toBeInstanceOf(DataLoadError);
  });

  it.each(FILES)("rejects %s when it cannot be fetched", async (name) => {
    const impl = fetchWith();
    const fetchImpl = Object.assign(
      (input: string) => (input.endsWith(`/${name}.v1.json`) ? Promise.resolve(new Response("", { status: 404 })) : impl(input)),
      { requested: impl.requested },
    );
    await expect(loadScodeData(fetchImpl)).rejects.toBeInstanceOf(DataLoadError);
  });

  it.each(FILES)("rejects %s when its data version differs from the manifest", async (name) => {
    const fetchImpl = fetchWith((path, value) => (path.endsWith(`/${name}.v1.json`) ? { ...(value as object), dataVersion: "other" } : value));
    await expect(loadScodeData(fetchImpl)).rejects.toBeInstanceOf(DataLoadError);
  });

  it("refuses to fetch a file name outside the pattern", async () => {
    const fetchImpl = fetchWith((path, value) =>
      path.endsWith("/manifest.json") ? { ...(value as object), files: { ...(value as { files: object }).files, model: "../x.json" } } : value,
    );
    await expect(loadScodeData(fetchImpl)).rejects.toMatchObject({ reason: "file-name" });
  });
});
