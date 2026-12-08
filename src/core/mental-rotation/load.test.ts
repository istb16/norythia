import { describe, expect, it } from "vitest";
import { DataLoadError, type FetchLike } from "../data/load.ts";
import { loadMrotData, MROT_DATA_PATH } from "./load.ts";
import { MROT_FILES, mrotShippedFiles } from "./testing.ts";

/** A fetch over the shipped files, with `edit` applied to one file's JSON. */
function fetchWith(edit: (path: string, value: unknown) => unknown = (_, value) => value): FetchLike & { readonly requested: string[] } {
  const requested: string[] = [];
  const impl = (input: string) => {
    requested.push(input);
    const body = Object.hasOwn(MROT_FILES, input) ? MROT_FILES[input] : undefined;
    if (body === undefined) return Promise.resolve(new Response("", { status: 404 }));
    const headers = { "Content-Type": "application/json" };
    return Promise.resolve(new Response(JSON.stringify(edit(input, structuredClone(body))), { status: 200, headers }));
  };
  return Object.assign(impl, { requested });
}

describe("loadMrotData", () => {
  it("loads the shipped files from the task's own directory", async () => {
    const fetchImpl = fetchWith();
    const data = await loadMrotData(fetchImpl);
    expect(data).toEqual(mrotShippedFiles());
    expect(fetchImpl.requested.every((path) => path.startsWith(MROT_DATA_PATH))).toBe(true);
    expect(fetchImpl.requested).toHaveLength(7);
  });

  it("holds the timing tolerances", () => {
    const { model } = mrotShippedFiles();
    expect(model.minStepMs).toBeGreaterThan(0);
    expect(model.clockToleranceMs).toBeGreaterThan(0);
  });

  it("rejects a file whose data version differs from the manifest", async () => {
    const fetchImpl = fetchWith((path, value) => (path.endsWith("figures.v1.json") ? { ...(value as object), dataVersion: "other" } : value));
    await expect(loadMrotData(fetchImpl)).rejects.toBeInstanceOf(DataLoadError);
  });

  const FILES = ["items", "figures", "model", "scale", "correction", "status"] as const;

  it.each(FILES)("rejects %s when it cannot be fetched", async (name) => {
    const impl = fetchWith();
    const fetchImpl = Object.assign(
      (input: string) => (input.endsWith(`/${name}.v1.json`) ? Promise.resolve(new Response("", { status: 404 })) : impl(input)),
      { requested: impl.requested },
    );
    await expect(loadMrotData(fetchImpl)).rejects.toBeInstanceOf(DataLoadError);
  });

  it.each(FILES)("rejects %s when it is not JSON", async (name) => {
    const impl = fetchWith();
    const fetchImpl = Object.assign(
      (input: string) => (input.endsWith(`/${name}.v1.json`) ? Promise.resolve(new Response("{", { status: 200 })) : impl(input)),
      { requested: impl.requested },
    );
    await expect(loadMrotData(fetchImpl)).rejects.toBeInstanceOf(DataLoadError);
  });

  it.each(FILES)("rejects %s when its data version differs from the manifest", async (name) => {
    const fetchImpl = fetchWith((path, value) => (path.endsWith(`/${name}.v1.json`) ? { ...(value as object), dataVersion: "other" } : value));
    await expect(loadMrotData(fetchImpl)).rejects.toBeInstanceOf(DataLoadError);
  });

  it("rejects a status whose met flag the acceptance rule does not give", async () => {
    const fetchImpl = fetchWith((path, value) => {
      if (!path.endsWith("status.v1.json")) return value;
      const status = value as { conditions: { met: boolean }[] };
      return { ...status, conditions: status.conditions.map((c) => ({ ...c, met: true })) };
    });
    await expect(loadMrotData(fetchImpl)).rejects.toThrow(/conditionMet/);
  });

  it("rejects a model without the timing tolerances", async () => {
    const fetchImpl = fetchWith((path, value) => {
      if (!path.endsWith("model.v1.json")) return value;
      const rest: Record<string, unknown> = { ...(value as Record<string, unknown>) };
      delete rest.minStepMs;
      return rest;
    });
    await expect(loadMrotData(fetchImpl)).rejects.toBeInstanceOf(DataLoadError);
  });

  it("refuses to fetch a file name outside the pattern", async () => {
    const fetchImpl = fetchWith((path, value) =>
      path.endsWith("manifest.json") ? { ...(value as object), files: { ...(value as { files: object }).files, figures: "../x.json" } } : value,
    );
    await expect(loadMrotData(fetchImpl)).rejects.toMatchObject({ reason: "file-name" });
    expect(fetchImpl.requested).toHaveLength(1);
  });
});
