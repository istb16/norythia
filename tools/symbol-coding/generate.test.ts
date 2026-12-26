import { spawnSync } from "node:child_process";
import { existsSync, linkSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { normalQuantile } from "../../src/core/symbol-coding/normal.ts";
import { AGE_BAND_COUNT, checkSymbolCodingFiles, GLYPH_COUNT, MIN_GLYPH_DIFFERENCE, missedConditions, SC_REFERENCE_ID, SC_SD_REF_SOURCE } from "../../src/core/symbol-coding/schemas.ts";
import { halfWidthOf, INTERVAL, PUBLISHED_RELIABILITY, semRawOf, type NormTable } from "../../src/core/symbol-coding/table.ts";
import { readCommitted, sha256 } from "./dataset.ts";
import { Histogram } from "./ends.ts";
import { buildTable } from "./norm.ts";
import { a2Value, compute, DATA_VERSION, ESTIMATED_MINUTES, generate, goldenHashes, OUT_DIR, RECORD_URL, runGenerate, type RunGenerateOptions } from "./generate.ts";
import { drawGlyphs, glyphEntries, REVIEW_URL, saltAt } from "./glyph-draw.ts";
import { AGE_BANDS, GENERATOR, MODEL, SCALE } from "./rule.ts";

const dirs: string[] = [];
function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "scode-gen-"));
  dirs.push(dir);
  return dir;
}
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

/** The names and texts of the committed data files and the record. */
function snapshot(): Record<string, string> {
  const out: Record<string, string> = { record: readFileSync(RECORD_URL, "utf8") };
  for (const name of readdirSync(OUT_DIR).sort()) out[name] = readFileSync(new URL(name, OUT_DIR), "utf8");
  return out;
}

const entry = (salt: string) => ({ salt, glyphs: glyphEntries(drawGlyphs(salt)).map((g) => g.segments), reason: "test" });
const ACCEPT_FIRST = { rejected: [], accepted: "glyphs", extra: [] };

/** Runs the generator into a fresh folder, without the lock (lock-order.test.ts covers it); returns the code, the folder and the messages. */
function run(options: RunGenerateOptions) {
  const dir = tempDir();
  const errors: string[] = [];
  const logs: string[] = [];
  const code = runGenerate({ skipLock: true, outDir: pathToFileURL(`${dir}/`), recordUrl: pathToFileURL(join(dir, "generation-record.json")), log: (l) => logs.push(l), error: (l) => errors.push(l), ...options });
  return { code, dir, errors, logs };
}

describe("the app-side constants equal rule.ts", () => {
  it("interval, published value, reference, glyph count and distance, bands", () => {
    expect(INTERVAL).toEqual({ Z_CRIT: MODEL.Z_CRIT, ROUNDING: MODEL.ROUNDING });
    expect(PUBLISHED_RELIABILITY).toBe(MODEL.PUBLISHED);
    expect(SC_SD_REF_SOURCE).toBe(MODEL.SD_REF);
    expect(SC_REFERENCE_ID).toBe(SCALE.REFERENCE_ID);
    expect(GLYPH_COUNT).toBe(GENERATOR.COUNT);
    expect(MIN_GLYPH_DIFFERENCE).toBe(GENERATOR.MIN_DIFFERENCE);
    expect(AGE_BAND_COUNT).toBe(AGE_BANDS.length);
  });
});

describe("the computation on the committed ds-011 files", () => {
  const c = compute();

  it("builds the pooled and six band tables with the ends of the extract", () => {
    expect(c.pooled.table).toMatchObject({ floor: 10, ceiling: 89, zLow: -2.9921, zHigh: 2.983 });
    expect(c.bands.map((b) => [b.table.floor, b.table.ceiling])).toEqual([[17, 97], [18, 93], [16, 84], [12, 72], [9, 63], [3, 54]]);
    expect(c.bands.map((b) => b.hist.n)).toEqual([63588, 45847, 48085, 68366, 59710, 25579]);
  });

  it("knows A1 from the cell positions, as the notes stated before any value was computed", () => {
    expect(c.a1Known.known).toBe(true);
    expect(c.a1Known.sGLower).toBe(9.5);
    expect(c.error.sdRef).toBeLessThanOrEqual(c.a1Known.sdRefUpper);
    expect(c.pooled.reliability.robustSd).toBeGreaterThanOrEqual(c.a1Known.sGLower);
  });

  it("compares A2 over scores strictly between the pooled ends, below 69", () => {
    expect(c.a2.at).not.toBeNull();
    expect(c.a2.at as number).toBeLessThan(69);
    expect(c.a2.scores).toBeGreaterThan(0);
  });
});

describe("A2 on hand cases", () => {
  /** A pooled table of the given z per score, floor 9 and ceiling one past the last. */
  const tableOf = (z: Record<number, number>): NormTable => {
    const xs = Object.keys(z).map(Number);
    const floor = Math.min(...xs) - 1;
    const ceiling = Math.max(...xs) + 1;
    return { floor, ceiling, zLow: -3, zHigh: 3, z: Array.from({ length: ceiling - floor - 1 }, (_, i) => z[floor + 1 + i] ?? 0) };
  };
  // v1: 10 people at each score 60..70: z_v1(x) = Φ⁻¹((x − 60 + 0.5) / 11), rounded.
  const v1 = new Histogram(Array.from({ length: 11 }, (_, i) => [60 + i, 10] as [number, number]));
  const zv1 = (x: number) => Math.round(normalQuantile((x - 60 + 0.5) / 11) * 1e4) / 1e4;
  const none = { low: null, high: null };

  it("includes x = 68 and excludes x = 69", () => {
    const at68 = tableOf({ 67: zv1(67), 68: zv1(68) + 0.3, 69: zv1(69) + 0.1 });
    expect(a2Value(at68, v1, none)).toMatchObject({ at: 68, scores: 2 });
    expect(a2Value(at68, v1, none).value).toBeCloseTo(0.3, 10);
    const at69 = tableOf({ 67: zv1(67), 68: zv1(68) + 0.05, 69: zv1(69) + 0.5 });
    expect(a2Value(at69, v1, none).at).toBe(68);
    expect(a2Value(at69, v1, none).value).toBeCloseTo(0.05, 10);
  });

  it("includes |z_v2| = 2.0000 and excludes 2.0001", () => {
    const t = tableOf({ 61: -2.0001, 62: 2, 63: zv1(63) });
    const r = a2Value(t, v1, none);
    expect(r.scores).toBe(2);
    expect(r.value).toBeCloseTo(Math.abs(2 - zv1(62)), 10);
  });

  it("uses the mid-rank value at a zero count in v1 and in v2", () => {
    const gap = new Histogram([[60, 10], [61, 0], [62, 10]]);
    // z_v1(61) = Φ⁻¹(10 / 20) = 0.
    expect(a2Value(tableOf({ 61: 0.25 }), gap, none).value).toBeCloseTo(0.25, 10);
    // A v2 table built from counts with a zero count has the share below at that score.
    const v2 = buildTable(new Histogram([[59, 10], [60, 0], [61, 10], [62, 10]]), { floor: 59, ceiling: 62 });
    const z60 = Math.round(normalQuantile(10 / 30) * 1e4) / 1e4;
    expect(v2.z[0]).toBe(z60);
    const r = a2Value(v2, v1, none);
    expect(r.scores).toBe(2);
    expect(r.value).toBeCloseTo(Math.max(Math.abs(z60 - zv1(60)), Math.abs((v2.z[1] as number) - zv1(61))), 10);
  });

  it("excludes a score in a pooled v1 tail and the v2 ends", () => {
    const t = tableOf({ 62: zv1(62) + 0.4, 63: zv1(63) + 0.1, 64: zv1(64) + 0.4 });
    expect(a2Value(t, v1, none).value).toBeCloseTo(0.4, 10);
    expect(a2Value(t, v1, { low: 62, high: 64 })).toMatchObject({ at: 63, scores: 1 });
    // The ends (61 and 65 here) are never compared.
    expect(a2Value(t, v1, none).scores).toBe(3);
  });

  it("keeps the first, smaller score on a tie for the largest difference", () => {
    // v1 is symmetric about 65, so z_v1(68) = −z_v1(62); negating z_v2 makes the two differences equal to the bit.
    expect(zv1(68)).toBe(-zv1(62));
    const a = zv1(62) + 0.25;
    const t = tableOf({ 62: a, 63: zv1(63), 64: zv1(64), 65: zv1(65) + 0.1, 66: zv1(66), 67: zv1(67), 68: -a });
    expect(Math.abs(a - zv1(62))).toBe(Math.abs(-a - zv1(68)));
    expect(a2Value(t, v1, none)).toMatchObject({ at: 62, scores: 7 });
  });

  it("stops with H2 when every score is excluded", () => {
    const t = tableOf({ 62: zv1(62), 63: zv1(63), 64: zv1(64) });
    expect(() => a2Value(t, v1, { low: 63, high: 64 })).toThrow(/^H2: A2 has no score to compare$/);
    expect(() => a2Value(tableOf({ 69: 0, 70: 0 }), v1, none)).toThrow(/^H2: /);
  });
});

describe("hard stops write nothing", () => {
  const expectStop = (r: ReturnType<typeof run>, id: string) => {
    expect(r.code).toBe(1);
    expect(r.errors[0]).toMatch(new RegExp(`^hard stop ${id}: `));
    expect(r.errors.at(-1)).toBe("nothing was written");
    expect(readdirSync(r.dir)).toEqual([]);
  };

  it("H1: a planted fault in a committed file", () => {
    const read = (name: string) => (name === "sc-scores.csv" ? Buffer.from(readCommitted(name).toString("utf8").replace("score,ageBand\n", "score,ageBand\n17,1\n")) : readCommitted(name));
    expectStop(run({ read, review: ACCEPT_FIRST }), "H1");
  });

  it("H2: a decreasing table, a value beyond an end bound, a missing open end", () => {
    const decreasing = run({ review: ACCEPT_FIRST, mutateTable: (name, t, s) => ({ table: name === "band 3" ? { ...t, z: [...t.z].reverse() } : t, shares: s }) });
    expectStop(decreasing, "H2");
    expect(decreasing.errors[0]).toMatch(/band 3: .*decreases/);
    expectStop(run({ review: ACCEPT_FIRST, mutateTable: (name, t, s) => ({ table: name === "pooled" ? { ...t, z: [t.zLow - 0.001, ...t.z.slice(1)] } : t, shares: s }) }), "H2");
    expectStop(run({ review: ACCEPT_FIRST, mutateTable: (name, t, s) => ({ table: t, shares: name === "band 6" ? { ...s, high: 0 } : s }) }), "H2");
  });

  it("H3: SD_ref not positive", () => {
    expectStop(run({ review: ACCEPT_FIRST, mutateError: (e) => ({ ...e, sdRef: 0 }) }), "H3");
  });

  it("H4: a half-width too narrow for the coverage", () => {
    expectStop(run({ review: ACCEPT_FIRST, mutateError: (e) => ({ ...e, halfWidth: e.halfWidth - 1 }) }), "H4");
  });

  it("H5: a review file that accepts nothing stops the normal run and --check", () => {
    for (const check of [false, true]) expectStop(run({ check, review: { rejected: [], accepted: null, extra: [] } }), "H5");
    expectStop(run({ review: { rejected: [entry("glyphs")], accepted: "glyphs", extra: [] } }), "H5");
  });

  it("a stop leaves the committed files under public/data/symbol-coding/ untouched", () => {
    const before = snapshot();
    const errors: string[] = [];
    expect(runGenerate({ skipLock: true, review: { rejected: [], accepted: null, extra: [] }, log: () => {}, error: (l) => errors.push(l) })).toBe(1);
    expect(errors[0]).toMatch(/^hard stop H5/);
    expect(snapshot()).toEqual(before);
  });
});

describe("the committed review file and data files", () => {
  it("accept the first draw, and --check reproduces the committed files and record", () => {
    const logs: string[] = [];
    expect(runGenerate({ skipLock: true, check: true, log: (l) => logs.push(l), error: (l) => logs.push(l) })).toBe(0);
    expect(logs).toEqual(["the symbol coding data files and generation record match a regeneration"]);
  });
});

describe("a complete data set", () => {
  it("with the draw accepted after two rejections, written and reproduced by --check", () => {
    const review = { rejected: [entry(saltAt(0)), entry(saltAt(1))], accepted: "glyphs:2", extra: [] };
    const first = run({ review });
    expect(first.code).toBe(0);
    expect(readdirSync(first.dir).sort()).toEqual(["generation-record.json", "glyphs.v1.json", "manifest.json", "model.v1.json", "scale.v1.json", "status.v1.json"]);
    const glyphs = JSON.parse(readFileSync(join(first.dir, "glyphs.v1.json"), "utf8")) as { generator: { salt: string }; glyphs: unknown };
    expect(glyphs.generator.salt).toBe("glyphs:2");
    expect(glyphs.glyphs).toEqual(glyphEntries(drawGlyphs("glyphs:2")));
    const record = JSON.parse(readFileSync(join(first.dir, "generation-record.json"), "utf8")) as { review: unknown; glyphs: { salt: string } };
    expect(record.review).toEqual(review);
    // --check against the same folder reproduces every file.
    const again = runGenerate({ skipLock: true, check: true, review, outDir: pathToFileURL(`${first.dir}/`), recordUrl: pathToFileURL(join(first.dir, "generation-record.json")), log: () => {}, error: () => {} });
    expect(again).toBe(0);
    // A changed byte is found.
    const other = runGenerate({ skipLock: true, check: true, review: { rejected: [entry(saltAt(0))], accepted: "glyphs:1", extra: [] }, outDir: pathToFileURL(`${first.dir}/`), recordUrl: pathToFileURL(join(first.dir, "generation-record.json")), log: () => {}, error: () => {} });
    expect(other).toBe(1);
  });

  it("reported by --check as missing when the folder is empty, and reproduced from files with CRLF", () => {
    const empty = run({ check: true, review: ACCEPT_FIRST });
    expect(empty.code).toBe(1);
    expect(empty.errors.slice(0, -1)).toHaveLength(6);
    for (const line of empty.errors.slice(0, -1)) expect(line).toMatch(/ does not exist$/);
    expect(empty.errors.at(-1)).toBe("the symbol coding data files do not match a regeneration");
    expect(readdirSync(empty.dir)).toEqual([]);

    const first = run({ review: ACCEPT_FIRST });
    expect(first.code).toBe(0);
    for (const name of readdirSync(first.dir)) {
      const path = join(first.dir, name);
      writeFileSync(path, readFileSync(path, "utf8").replace(/\n/g, "\r\n"));
    }
    const errors: string[] = [];
    const again = runGenerate({ skipLock: true, check: true, review: ACCEPT_FIRST, outDir: pathToFileURL(`${first.dir}/`), recordUrl: pathToFileURL(join(first.dir, "generation-record.json")), log: () => {}, error: (l) => errors.push(l) });
    expect(errors).toEqual([]);
    expect(again).toBe(0);
  });

  it("records the SHA-256 of the review file's bytes, with CRLF read as LF", () => {
    const dir = tempDir();
    const reviewPath = join(dir, "glyph-review.json");
    // The committed review, formatted otherwise than JSON.stringify(…, null, 2) would.
    const text = `${JSON.stringify(JSON.parse(readFileSync(REVIEW_URL, "utf8")))}\n`;
    writeFileSync(reviewPath, text.replace(/\n/g, "\r\n"));
    const r = run({ reviewUrl: pathToFileURL(reviewPath) });
    expect(r.code).toBe(0);
    const record = JSON.parse(readFileSync(join(r.dir, "generation-record.json"), "utf8")) as { inputs: Record<string, string> };
    expect(record.inputs["tools/symbol-coding/glyph-review.json"]).toBe(sha256(text));
    // The committed record holds the hash of the committed file.
    const committed = JSON.parse(readFileSync(RECORD_URL, "utf8")) as { inputs: Record<string, string> };
    expect(committed.inputs["tools/symbol-coding/glyph-review.json"]).toBe(sha256(readFileSync(REVIEW_URL, "utf8").replace(/\r\n/g, "\n")));
  });

  it("whose glyphs and norm content do not depend on DATA_VERSION", () => {
    const built = generate({ review: ACCEPT_FIRST });
    const raised = { glyphs: { ...built.files.glyphs, dataVersion: `${DATA_VERSION}-next` }, scale: { ...built.files.scale, dataVersion: `${DATA_VERSION}-next` } };
    expect(goldenHashes(raised)).toEqual(goldenHashes(built.files));
    expect(built.files.model).toEqual({
      schemaVersion: 1,
      dataVersion: DATA_VERSION,
      blockSeconds: 90,
      practiceTrials: 9,
      maxResponses: 900,
      estimatedMinutes: ESTIMATED_MINUTES,
      minStepMs: 300,
      clockToleranceMs: 2000,
      conditions: { accuracy: { min: 0.8 } },
    });
  });

  it("with a synthetic miss of each condition, and all three, loads with the misses stated", () => {
    const cases: [Record<string, number>, string[]][] = [
      [{ A1: 0.6999, A2: 0.05, A3: 0.75 }, ["A1"]],
      [{ A1: 0.8, A2: 0.1001, A3: 0.75 }, ["A2"]],
      [{ A1: 0.8, A2: 0.05, A3: 0.65 }, ["A3"]],
      [{ A1: 0.5, A2: 0.5, A3: 0.5 }, ["A1", "A2", "A3"]],
      [{ A1: 0.7, A2: 0.1, A3: 0.7 }, []],
    ];
    for (const [override, missed] of cases) {
      const built = generate({ review: ACCEPT_FIRST, override });
      const data = checkSymbolCodingFiles(built.files);
      expect(missedConditions(data.status), JSON.stringify(override)).toEqual(missed);
      expect(built.record.missed).toEqual(missed);
      expect(built.record.experimental).toBe(missed.length > 0);
    }
  });

  it("writes a band with ρ_b ≤ 0 as not offered, and A3 takes it as the minimum", () => {
    // A larger error: the pooled ρ stays above 0, the older bands fall to or below 0.
    const built = generate({ review: ACCEPT_FIRST, mutateError: () => {
      const sdRef = 7 / Math.sqrt(1 - MODEL.PUBLISHED);
      const semRaw = semRawOf(sdRef);
      return { sdRef, semRaw, halfWidth: halfWidthOf(semRaw) };
    } });
    const bands = built.files.scale.norms?.ageBands ?? [];
    expect(bands.map((b) => b.offered)).toEqual(bands.map((b) => b.reliability.value > 0));
    expect(bands.some((b) => !b.offered)).toBe(true);
    const a3 = built.files.status.conditions[2];
    expect(a3?.value).toBe(Math.round(Math.min(...bands.map((b) => b.reliability.value)) * 1e4) / 1e4);
    expect(a3?.met).toBe(false);
  });

  it("records A1 as known from the cell positions", () => {
    const r = generate({ review: ACCEPT_FIRST }).record;
    expect(r.a1KnownBeforehand.known).toBe(true);
    expect(r.conditions[0]).toMatchObject({ id: "A1", met: true });
    expect(r.error.sdRef.value).toBeLessThanOrEqual(r.a1KnownBeforehand.sdRefUpper.value);
  });
});

describe("--preview", () => {
  it("writes the review sheet outside the repository and nothing else, and prints the values", () => {
    const dir = tempDir();
    const sheet = join(dir, "nested", "draw-glyphs.html");
    const before = snapshot();
    const r = run({ preview: sheet, review: { rejected: [], accepted: null, extra: [] } });
    expect(r.code).toBe(0);
    expect(readdirSync(r.dir)).toEqual([]);
    expect(snapshot()).toEqual(before);
    expect(readFileSync(sheet, "utf8")).toContain("salt: <code>glyphs</code>");
    expect(r.logs.join("\n")).toMatch(/SD_ref .*SEM_raw .*h /);
    expect(r.logs.join("\n")).toMatch(/^A3: /m);
    expect(r.logs.at(-1)).toMatch(/^H5: the draw with salt glyphs is not accepted yet/);
  });

  it("stops on a hard stop and writes no sheet", () => {
    const dir = tempDir();
    const sheet = join(dir, "draw-glyphs.html");
    const read = (name: string) => (name === "sc-scores.csv" ? Buffer.from(readCommitted(name).toString("utf8").replace("score,ageBand\n", "score,ageBand\n17,1\n")) : readCommitted(name));
    const r = run({ preview: sheet, read, review: { rejected: [], accepted: null, extra: [] } });
    expect(r.code).toBe(1);
    expect(r.errors[0]).toMatch(/^hard stop H1: /);
    expect(r.errors.at(-1)).toBe("nothing was written");
    expect(existsSync(sheet)).toBe(false);
    expect(readdirSync(r.dir)).toEqual([]);
  });

  describe("a file outside the repository that links into it", () => {
    // A scratch file inside the repository (node_modules/ is ignored by git) stands for a shipped file.
    const target = fileURLToPath(new URL(`../../node_modules/.scode-preview-target-${process.pid}.txt`, import.meta.url));
    afterEach(() => rmSync(target, { force: true }));
    const refuses = (link: string) => {
      const r = run({ preview: link, review: { rejected: [], accepted: null, extra: [] } });
      expect(r.code).toBe(2);
      expect(r.errors[0]).toMatch(/links to another file|inside the repository/);
      expect(readFileSync(target, "utf8")).toBe("keep");
    };

    it("refuses a hard link", (ctx) => {
      writeFileSync(target, "keep");
      const link = join(tempDir(), "sheet.html");
      try {
        linkSync(target, link);
      } catch {
        ctx.skip(); // A hard link cannot cross devices (the temporary folder may lie on another drive).
      }
      refuses(link);
    });

    it("refuses an existing entry that is not a plain file", () => {
      const dir = join(tempDir(), "sheet.html");
      mkdirSync(dir);
      const r = run({ preview: dir, review: { rejected: [], accepted: null, extra: [] } });
      expect(r.code).toBe(2);
      expect(r.errors[0]).toMatch(/not a plain file/);
    });

    it("refuses a symbolic link, existing or dangling", (ctx) => {
      const link = join(tempDir(), "sheet.html");
      try {
        symlinkSync(target, link, "file");
      } catch {
        ctx.skip(); // Creating symbolic links needs a privilege on Windows.
      }
      // Dangling: the target does not exist yet, so writing would create it.
      expect(() => readlinkSync(link)).not.toThrow();
      const r = run({ preview: link, review: { rejected: [], accepted: null, extra: [] } });
      expect(r.code).toBe(2);
      expect(existsSync(target)).toBe(false);
      writeFileSync(target, "keep");
      refuses(link);
    });
  });

  it("refuses a file inside the repository", () => {
    const inside = fileURLToPath(new URL("../../public/data/symbol-coding/sheet.html", import.meta.url));
    const before = snapshot();
    const r = run({ preview: inside });
    expect(r.code).toBe(2);
    expect(r.errors[0]).toMatch(/inside the repository/);
    expect(existsSync(new URL("sheet.html", OUT_DIR))).toBe(false);
    expect(snapshot()).toEqual(before);
  });
});

describe("the command's arguments", () => {
  const CLI = fileURLToPath(new URL("./cli.ts", import.meta.url));
  const cli = (args: string[]) => spawnSync(process.execPath, [CLI, ...args], { encoding: "utf8", timeout: 60_000 });

  it("exits with 2 and writes nothing for --check with --preview, a missing file, or an unknown flag", () => {
    const dir = tempDir();
    const sheet = join(dir, "sheet.html");
    const before = snapshot();
    for (const args of [["--check", "--preview", sheet], ["--preview", sheet, "--check"], ["--preview"], ["--preview", "--check"], ["--write"], ["--check", "extra"]]) {
      const r = cli(args);
      expect(r.status, args.join(" ")).toBe(2);
      expect(r.stderr).toMatch(/^usage: node tools\/symbol-coding\/cli\.ts /);
    }
    expect(readdirSync(dir)).toEqual([]);
    expect(snapshot()).toEqual(before);
  });
});
