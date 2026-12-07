import { describe, expect, it } from "vitest";
import { DataLoadError, type FetchLike } from "../data/load.ts";
import { loadSspanData, SSPAN_DATA_PATH } from "./load.ts";
import { SSPAN_FILES, sspanShippedFiles } from "./testing.ts";

/** A fetch over the shipped files, with `edit` applied to one file's JSON. */
function fetchWith(edit: (path: string, value: unknown) => unknown = (_, value) => value): FetchLike & { readonly requested: string[] } {
  const requested: string[] = [];
  const impl = (input: string) => {
    requested.push(input);
    const body = Object.hasOwn(SSPAN_FILES, input) ? SSPAN_FILES[input] : undefined;
    if (body === undefined) return Promise.resolve(new Response("", { status: 404 }));
    const headers = { "Content-Type": "application/json" };
    return Promise.resolve(new Response(JSON.stringify(edit(input, structuredClone(body))), { status: 200, headers }));
  };
  return Object.assign(impl, { requested });
}

describe("loadSspanData", () => {
  it("loads the shipped files from the task's own directory", async () => {
    const fetchImpl = fetchWith();
    const data = await loadSspanData(fetchImpl);
    expect(data).toEqual(sspanShippedFiles());
    expect(fetchImpl.requested.every((path) => path.startsWith(SSPAN_DATA_PATH))).toBe(true);
    expect(fetchImpl.requested).toHaveLength(6);
  });

  it("rejects a file whose data version differs from the manifest", async () => {
    const fetchImpl = fetchWith((path, value) => (path.endsWith("model.v1.json") ? { ...(value as object), dataVersion: "other" } : value));
    await expect(loadSspanData(fetchImpl)).rejects.toBeInstanceOf(DataLoadError);
  });

  it("rejects a status whose met flag the acceptance rule does not give", async () => {
    const fetchImpl = fetchWith((path, value) => {
      if (!path.endsWith("status.v1.json")) return value;
      const status = value as { conditions: { met: boolean }[] };
      return { ...status, conditions: status.conditions.map((c) => ({ ...c, met: true })) };
    });
    await expect(loadSspanData(fetchImpl)).rejects.toThrow(/conditionMet/);
  });

  it("refuses to fetch a file name outside the pattern", async () => {
    const fetchImpl = fetchWith((path, value) =>
      path.endsWith("manifest.json") ? { ...(value as object), files: { ...(value as { files: object }).files, items: "../x.json" } } : value,
    );
    await expect(loadSspanData(fetchImpl)).rejects.toMatchObject({ reason: "file-name" });
    expect(fetchImpl.requested).toHaveLength(1);
  });
});
