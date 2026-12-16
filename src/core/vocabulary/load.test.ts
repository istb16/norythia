import { describe, expect, it } from "vitest";
import { DataLoadError, type FetchLike } from "../data/load.ts";
import { loadVocabData, VOCAB_DATA_PATH } from "./load.ts";
import { VOCAB_FILES, vocabShippedFiles } from "./testing.ts";

/** A fetch over the shipped files, with `edit` applied to one file's JSON. */
function fetchWith(edit: (path: string, value: unknown) => unknown = (_, value) => value): FetchLike & { readonly requested: string[] } {
  const requested: string[] = [];
  const impl = (input: string) => {
    requested.push(input);
    const body = Object.hasOwn(VOCAB_FILES, input) ? VOCAB_FILES[input] : undefined;
    if (body === undefined) return Promise.resolve(new Response("", { status: 404 }));
    const headers = { "Content-Type": "application/json" };
    return Promise.resolve(new Response(JSON.stringify(edit(input, structuredClone(body))), { status: 200, headers }));
  };
  return Object.assign(impl, { requested });
}

const FILES = ["items", "model", "scale", "correction", "status"] as const;

describe("loadVocabData", () => {
  it("loads the shipped files from the task's own directory", async () => {
    const fetchImpl = fetchWith();
    expect(await loadVocabData(fetchImpl)).toEqual(vocabShippedFiles());
    expect(fetchImpl.requested.every((path) => path.startsWith(VOCAB_DATA_PATH))).toBe(true);
    expect(fetchImpl.requested).toHaveLength(6);
  });

  it.each(FILES)("rejects %s when it cannot be fetched", async (name) => {
    const impl = fetchWith();
    const fetchImpl = Object.assign(
      (input: string) => (input.endsWith(`/${name}.v1.json`) ? Promise.resolve(new Response("", { status: 404 })) : impl(input)),
      { requested: impl.requested },
    );
    await expect(loadVocabData(fetchImpl)).rejects.toBeInstanceOf(DataLoadError);
  });

  it.each(FILES)("rejects %s when its data version differs from the manifest", async (name) => {
    const fetchImpl = fetchWith((path, value) => (path.endsWith(`/${name}.v1.json`) ? { ...(value as object), dataVersion: "other" } : value));
    await expect(loadVocabData(fetchImpl)).rejects.toBeInstanceOf(DataLoadError);
  });

  it("rejects a status whose met differs from conditionMet", async () => {
    const fetchImpl = fetchWith((path, value) => {
      if (!path.endsWith("/status.v1.json")) return value;
      const status = value as { conditions: { met: boolean }[] };
      status.conditions.forEach((c) => (c.met = true));
      return status;
    });
    await expect(loadVocabData(fetchImpl)).rejects.toMatchObject({ reason: "schema" });
  });

  it("refuses to fetch a file name outside the pattern", async () => {
    const fetchImpl = fetchWith((path, value) =>
      path.endsWith("/manifest.json") ? { ...(value as object), files: { ...(value as { files: object }).files, model: "../x.json" } } : value,
    );
    await expect(loadVocabData(fetchImpl)).rejects.toMatchObject({ reason: "file-name" });
  });
});
