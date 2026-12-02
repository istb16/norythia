import { describe, expect, it, vi } from "vitest";
import correctionJson from "../../../public/data/correction.v1.json";
import itemsJson from "../../../public/data/items.v1.json";
import manifestJson from "../../../public/data/manifest.json";
import modelJson from "../../../public/data/model.v1.json";
import practiceJson from "../../../public/data/practice.v1.json";
import { correctionInputsHash, correctionTablesHash } from "../irt/correction.ts";
import { normsFixture, scaleFileFixture } from "../norms/testing.ts";
import { DataLoadError, loadAllData, type DataLoadErrorReason, type FetchLike } from "./load.ts";
import type { CorrectionFile, ItemsFile, Scale } from "./schemas.ts";

const JSON_TYPE = "application/json; charset=utf-8";
const INDEX_HTML = "<!doctype html><html><body><div id=\"root\"></div></body></html>";

function bundled(): Record<string, unknown> {
  return structuredClone({
    "/data/manifest.json": manifestJson,
    "/data/items.v1.json": itemsJson,
    "/data/practice.v1.json": practiceJson,
    "/data/model.v1.json": modelJson,
    "/data/scale.v1.json": scaleFileFixture(manifestJson.dataVersion),
    "/data/correction.v1.json": correctionJson,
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
    expect(data.items.items).toHaveLength(128);
    expect(data.practice.items.map((p) => p.id)).toEqual(["p1", "p2"]);
    expect(data.model.cat).toEqual({ shortItems: 24, topK: 5 });
    expect(data.scale.norms?.status).toBe("estimated");
    expect(data.scale.norms?.references.map((r) => r.id)).toEqual(normsFixture().references.map((r) => r.id));
    expect(data.scale.norms?.references).toEqual(normsFixture().references);
    expect(data.correction.forms.standard.items).toBe(64);
    expect(data.correction.forms.short.items).toBe(24);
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

  it("rejects a model whose rapid-answer seconds are not below the time limit", async () => {
    const files = bundled();
    (files["/data/model.v1.json"] as typeof modelJson).conditions.rapid.seconds = 30;
    const error = await expectReason(fakeFetch(files), "schema");
    expect(error.file).toBe("model.v1.json");
    expect(error.message).toMatch(/conditions\.rapid\.seconds/);
  });

  it("rejects a model whose unanswered count exceeds its denominator", async () => {
    const files = bundled();
    (files["/data/model.v1.json"] as typeof modelJson).conditions.unanswered.count = 17;
    const error = await expectReason(fakeFetch(files), "schema");
    expect(error.file).toBe("model.v1.json");
  });

  it("loads the conditions block", async () => {
    const data = await loadAllData(fakeFetch(bundled()));
    expect(data.model.conditions).toEqual({
      rapid: { seconds: 3, count: 4, of: 16 },
      unanswered: { count: 4, of: 16 },
      samePosition: { maxFalseFlag: 1e-6 },
    });
  });

  it("keeps the correction tables' inputsHash independent of the conditions block", async () => {
    const files = bundled();
    const model = files["/data/model.v1.json"] as typeof modelJson;
    const items = (files["/data/items.v1.json"] as ItemsFile).items;
    const before = correctionInputsHash(items, model);
    expect(before).toBe(correctionJson.method.inputsHash);
    model.conditions = {
      rapid: { seconds: 5, count: 1, of: 8 },
      unanswered: { count: 2, of: 3 },
      samePosition: { maxFalseFlag: 0.01 },
    };
    expect(correctionInputsHash(items, model)).toBe(before);
    // The unchanged tables still load with the edited block.
    const data = await loadAllData(fakeFetch(files));
    expect(data.model.conditions.rapid.seconds).toBe(5);
  });

  it.each([64, 65])("rejects a short version of %i items, which is not below the 64 structures of the bank", async (shortItems) => {
    const files = bundled();
    (files["/data/model.v1.json"] as typeof modelJson).cat.shortItems = shortItems;
    const error = await expectReason(fakeFetch(files), "schema");
    expect(error.file).toBe("model.v1.json");
    expect(error.message).toMatch(/shortItems/);
  });

  it("counts structures, not items, for the short version's limit", async () => {
    const files = bundled();
    // Dropping the PD items keeps all 64 structures.
    const items = files["/data/items.v1.json"] as typeof itemsJson;
    items.items = items.items.filter((item) => item.source.distractor === "md");
    (files["/data/model.v1.json"] as typeof modelJson).cat.shortItems = 64;
    const error = await expectReason(fakeFetch(files), "schema");
    expect(error.message).toMatch(/64 structures/);
  });

  it("accepts a short version one item below the structure count", async () => {
    const files = bundled();
    const model = files["/data/model.v1.json"] as typeof modelJson;
    model.cat.shortItems = 63;
    // Tables built for that version, so only the length is under test.
    const correction = files["/data/correction.v1.json"] as CorrectionFile;
    correction.method.inputsHash = correctionInputsHash((files["/data/items.v1.json"] as ItemsFile).items, model);
    correction.forms.short.items = 63;
    correction.method.tablesHash = correctionTablesHash(correction);
    const data = await loadAllData(fakeFetch(files));
    expect(data.model.cat.shortItems).toBe(63);
  });

  it("rejects a bank with a (template, distractor) pair twice", async () => {
    const files = bundled();
    const items = (files["/data/items.v1.json"] as typeof itemsJson).items;
    const [first, second] = items;
    if (!first || !second) throw new Error("no items");
    second.source = { ...first.source };
    const error = await expectReason(fakeFetch(files), "schema");
    expect(error.file).toBe("items.v1.json");
  });
});

describe("loadAllData with the correction tables", () => {
  const correctionOf = (files: Record<string, unknown>) => files["/data/correction.v1.json"] as CorrectionFile;
  const scaleOf = (files: Record<string, unknown>) => files["/data/scale.v1.json"] as Scale;
  const rehash = (c: CorrectionFile) => {
    c.method.tablesHash = correctionTablesHash(c);
  };

  async function expectCorrectionError(files: Record<string, unknown>, pattern: RegExp): Promise<void> {
    const error = await expectReason(fakeFetch(files), "schema");
    expect(error.file).toBe("correction.v1.json");
    expect(error.message).toMatch(pattern);
  }

  it("rejects a correction file whose data version differs", async () => {
    const files = bundled();
    correctionOf(files).dataVersion = "1999.01.01-1";
    const error = await expectReason(fakeFetch(files), "version");
    expect(error.file).toBe("correction.v1.json");
  });

  it("rejects a correction file that fails its schema", async () => {
    const files = bundled();
    correctionOf(files).theta[1] = correctionOf(files).theta[0] ?? 0;
    const error = await expectReason(fakeFetch(files), "schema");
    expect(error.file).toBe("correction.v1.json");
  });

  it("rejects a form whose item count is not the form length", async () => {
    const files = bundled();
    const c = correctionOf(files);
    c.forms.short.items = 32;
    rehash(c);
    await expectCorrectionError(files, /forms\.short\.items 32 is not the form length 24/);
  });

  it("rejects the standard form with a wrong item count", async () => {
    const files = bundled();
    const c = correctionOf(files);
    c.forms.standard.items = 63;
    rehash(c);
    await expectCorrectionError(files, /forms\.standard\.items/);
  });

  it("rejects tables built for another item parameter, with the version unchanged", async () => {
    const files = bundled();
    const first = (files["/data/items.v1.json"] as typeof itemsJson).items[0];
    if (!first) throw new Error("no items");
    first.b += 0.001;
    await expectCorrectionError(files, /inputsHash/);
  });

  it.each([
    ["short version", (model: typeof modelJson) => (model.cat.shortItems = 25)],
    ["randomesque width", (model: typeof modelJson) => (model.cat.topK = 4)],
  ])("rejects tables built for another %s, with the version unchanged", async (_, mutate) => {
    const files = bundled();
    mutate(files["/data/model.v1.json"] as typeof modelJson);
    await expectCorrectionError(files, /inputsHash/);
  });

  it("rejects tables built for another structure of an item, with the version unchanged", async () => {
    const files = bundled();
    const items = (files["/data/items.v1.json"] as typeof itemsJson).items;
    const first = items[0];
    if (!first) throw new Error("no items");
    // A template no other item uses, so the bank stays valid.
    first.source = { ...first.source, template: 999 };
    await expectCorrectionError(files, /inputsHash/);
  });

  it("rejects tables built with another selection rule version, with the version unchanged", async () => {
    vi.resetModules();
    vi.doMock("../irt/cat.ts", async (importOriginal) => {
      const actual = await importOriginal<typeof import("../irt/cat.ts")>();
      return { ...actual, CAT_RULE_VERSION: `${actual.CAT_RULE_VERSION}-edited` };
    });
    try {
      const fresh = await import("./load.ts");
      const error = await fresh.loadAllData(fakeFetch(bundled())).then(
        () => null,
        (e: unknown) => e,
      );
      expect(error).toBeInstanceOf(fresh.DataLoadError);
      expect((error as DataLoadError).reason).toBe("schema");
      expect((error as DataLoadError).message).toMatch(/inputsHash/);
    } finally {
      vi.doUnmock("../irt/cat.ts");
      vi.resetModules();
    }
  });

  it("rejects an edited curve value that keeps the curves valid", async () => {
    const files = bundled();
    const mean = correctionOf(files).forms.standard.mean;
    const k = 40;
    const next = mean[k + 1] ?? NaN;
    const edited = Math.round(((mean[k] ?? NaN) + next) * 5000) / 10000;
    expect(edited).not.toBe(mean[k]);
    mean[k] = edited;
    await expectCorrectionError(files, /tablesHash/);
  });

  it.each([
    ["upper", 1.5, /reach .* needed by reference jp/],
    ["lower", -1.5, /reach .* needed by reference jp/],
  ])("rejects tables whose %s end misses a display bound only through the allowance", async (_, mean, pattern) => {
    const files = bundled();
    const scale = scaleOf(files);
    const jp = scale.norms?.references.find((r) => r.id === "jp");
    if (!jp || !scale.norms) throw new Error("fixture needs the jp reference");
    jp.overall.mean = mean;
    const { zMin, zMax } = scale.norms.display;
    const end = mean > 0 ? mean + zMax * jp.overall.sd : mean + zMin * jp.overall.sd;
    // Without the allowance the group would fit inside the ±4 table.
    expect(Math.abs(end)).toBeLessThanOrEqual(4);
    expect(Math.abs(end) + jp.allowance).toBeGreaterThan(4);
    await expectCorrectionError(files, pattern);
  });

  /** Every group of every shipped reference: the overall one and each age group. */
  const groups = (() => {
    const norms = scaleOf(bundled()).norms;
    if (!norms) throw new Error("fixture needs norms");
    return norms.references.flatMap((r) => [
      [r.id, "overall", -1] as const,
      ...r.ageGroups.map((g, i) => [r.id, `age group ${g.id}`, i] as const),
    ]);
  })();

  it("has an age group and a second reference to check", () => {
    expect(groups.some(([, , i]) => i >= 0)).toBe(true);
    expect(groups.some(([id]) => id === "us")).toBe(true);
  });

  describe.each(groups)("for reference %s, %s", (id, _name, index) => {
    it.each(["upper", "lower"] as const)("rejects tables whose %s end misses a display bound only through the allowance", async (side) => {
      const files = bundled();
      const scale = scaleOf(files);
      const reference = scale.norms?.references.find((r) => r.id === id);
      if (!reference || !scale.norms) throw new Error(`fixture needs the ${id} reference`);
      const group = index < 0 ? reference.overall : reference.ageGroups[index];
      if (!group) throw new Error(`fixture needs age group ${index}`);
      const correction = correctionOf(files);
      const thetaMin = correction.theta[0] ?? NaN;
      const thetaMax = correction.theta[correction.theta.length - 1] ?? NaN;
      const { zMin, zMax } = scale.norms.display;
      const delta = reference.allowance;
      expect(delta).toBeGreaterThan(0);
      // Half the allowance from the table end: inside without it, outside with it.
      group.mean = side === "upper" ? thetaMax - zMax * group.sd - delta / 2 : thetaMin - zMin * group.sd + delta / 2;
      // The US reference must stay tied to the chain's US step.
      if (id === "us" && index < 0) scale.norms.chain.us.mean = group.mean;
      const end = side === "upper" ? group.mean + zMax * group.sd : group.mean + zMin * group.sd;
      expect(end).toBeGreaterThanOrEqual(thetaMin);
      expect(end).toBeLessThanOrEqual(thetaMax);
      expect(side === "upper" ? end + delta > thetaMax : end - delta < thetaMin).toBe(true);
      await expectCorrectionError(files, new RegExp(`reach .* needed by reference ${id} `));
    });
  });

  it("skips the range check when no norms are shipped", async () => {
    const files = bundled();
    scaleOf(files).norms = null;
    const data = await loadAllData(fakeFetch(files));
    expect(data.scale.norms).toBeNull();
    expect(data.correction.theta[0]).toBe(-4);
  });
});
