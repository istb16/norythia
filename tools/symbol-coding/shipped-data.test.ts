import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { withinBound } from "../../src/core/symbol-coding/acceptance.ts";
import { checkSymbolCodingFiles, experimental, missedConditions } from "../../src/core/symbol-coding/schemas.ts";
import { read } from "../../src/core/symbol-coding/table.ts";
import { sha256 } from "./dataset.ts";
import { FILE_NAMES, OUT_DIR, RECORD_URL } from "./generate.ts";
import { drawGlyphs, glyphEntries, readReview } from "./glyph-draw.ts";
import { MODEL, PROCEDURE } from "./rule.ts";

// The files `npm run gen:symbol-coding` wrote under public/data/symbol-coding/
// and its record, loaded as the app will load them. Their regeneration is
// checked by `npm run gen:symbol-coding -- --check` (npm run check:data).

const text = (name: string) => readFileSync(new URL(name, OUT_DIR), "utf8");
const json = (name: string) => JSON.parse(text(name)) as unknown;
const files = () => ({
  manifest: json("manifest.json"),
  glyphs: json(FILE_NAMES.glyphs),
  model: json(FILE_NAMES.model),
  scale: json(FILE_NAMES.scale),
  status: json(FILE_NAMES.status),
});
const record = JSON.parse(readFileSync(RECORD_URL, "utf8")) as {
  outputs: Record<string, string>;
  review: unknown;
  glyphs: { salt: string };
  missed: string[];
  experimental: boolean;
  error: { sdRef: { value: number }; semRaw: { value: number }; halfWidth: { value: number } };
};

describe("the shipped symbol coding data", () => {
  const data = checkSymbolCodingFiles(files());
  const norms = data.scale.norms;
  if (norms === null) throw new Error("the shipped scale has no norms");

  it("loads, with LF line ends, every file of the manifest's version", () => {
    for (const name of ["manifest.json", ...Object.values(FILE_NAMES)]) expect(text(name).includes("\r"), name).toBe(false);
    expect(data.manifest.files).toEqual(FILE_NAMES);
    expect(data.manifest.provisional).toBe(true);
  });

  it("are the files the record names", () => {
    for (const name of ["manifest.json", ...Object.values(FILE_NAMES)]) expect(sha256(text(name)), name).toBe(record.outputs[name]);
  });

  it("holds the nine glyphs of the accepted salt, and the record copies the review file", () => {
    const review = readReview();
    expect(data.glyphs.generator.salt).toBe(review.accepted);
    expect(record.glyphs.salt).toBe(review.accepted);
    expect(data.glyphs.glyphs).toEqual(glyphEntries(drawGlyphs(review.accepted as string)));
    expect(data.glyphs.extraSets).toEqual(review.extra.map((salt) => ({ salt, glyphs: glyphEntries(drawGlyphs(salt)) })));
    expect(record.review).toEqual(review);
  });

  it("holds the procedure constants and the owner's three timing and flag constants in the model file", () => {
    expect(data.model).toMatchObject({ blockSeconds: PROCEDURE.BLOCK_SECONDS, practiceTrials: PROCEDURE.PRACTICE_TRIALS, maxResponses: PROCEDURE.MAX_RESPONSES });
    expect(Object.keys(data.model).sort()).toEqual([
      "blockSeconds",
      "clockToleranceMs",
      "conditions",
      "dataVersion",
      "estimatedMinutes",
      "maxResponses",
      "minStepMs",
      "practiceTrials",
      "schemaVersion",
    ]);
    // The owner's values of 2026-12-10, inside the frozen bounds.
    expect(data.model).toMatchObject({ minStepMs: 300, clockToleranceMs: 2000, conditions: { accuracy: { min: 0.8 } } });
    expect(withinBound("minStepMs", data.model.minStepMs)).toBe(true);
    expect(withinBound("clockToleranceMs", data.model.clockToleranceMs)).toBe(true);
    expect(withinBound("accuracyMin", data.model.conditions.accuracy.min)).toBe(true);
  });

  it("states the verdict: A1 met, A2 and A3 missed, so the task is experimental", () => {
    expect(missedConditions(data.status)).toEqual(["A2", "A3"]);
    expect(experimental(data.status)).toBe(true);
    expect(record.missed).toEqual(["A2", "A3"]);
    expect(record.experimental).toBe(true);
  });

  it("holds the error of the record and offers all six age bands", () => {
    expect(norms.error).toMatchObject({ published: MODEL.PUBLISHED, sdRefSource: MODEL.SD_REF, sdRef: record.error.sdRef.value, semRaw: record.error.semRaw.value, halfWidth: record.error.halfWidth.value });
    expect(norms.ageBands.map((b) => b.offered)).toEqual([true, true, true, true, true, true]);
    expect(norms.ageBands.reduce((s, b) => s + b.n, 0)).toBe(norms.reference.n);
  });

  it("reads a count through the pooled and a band table with the same raw interval", () => {
    const h = norms.error.halfWidth;
    const pooled = read(norms.table, 44, h);
    const old = read(norms.ageBands[5]?.table ?? norms.table, 44, h);
    expect(pooled.value.kind).toBe("value");
    expect(Math.abs(pooled.value.z)).toBeLessThan(0.2);
    expect(old.value.z).toBeGreaterThan(pooled.value.z);
    // A count of 0 is the lower open end of every table, one of 150 the upper.
    for (const t of [norms.table, ...norms.ageBands.map((b) => b.table)]) {
      expect(read(t, 0, h).value.kind).toBe("low");
      expect(read(t, 150, h).bothOpen).toBe(true);
    }
  });
});
