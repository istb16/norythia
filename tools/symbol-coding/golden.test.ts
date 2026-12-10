import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { ScGlyphs, ScScale } from "../../src/core/symbol-coding/schemas.ts";
import { buildScale, compute, FILE_NAMES, goldenHashes, OUT_DIR } from "./generate.ts";

/**
 * The two golden hashes of the symbol coding data (#13): the nine glyphs of
 * the accepted draw (salt "glyphs", accepted by the owner on 2026-12-09), and
 * the norm content of `scale.v1.json` (tables, end bounds, error,
 * reliabilities, reference and age bands; everything but `dataVersion`). The
 * app step must leave both unchanged when it adds the timing constants and
 * raises `DATA_VERSION`.
 */

const GLYPHS = "70ee8aa002324c89d61540150899b20a9b882c139ae6311bdc46f828ab6a9ecc";
const NORMS = "8d3585d04a358b8682399cb5a7660d2286a624111462cd1a6247b07b7f976afa";

const readOut = <T>(name: string) => JSON.parse(readFileSync(new URL(name, OUT_DIR), "utf8")) as T;

describe("golden hashes", () => {
  it("the norm content computed from the committed ds-011 files", () => {
    expect(goldenHashes({ glyphs: { glyphs: [] }, scale: buildScale(compute()) }).norms).toBe(NORMS);
  });

  it("the written glyphs and scale files", () => {
    const glyphs = readOut<ScGlyphs>(FILE_NAMES.glyphs);
    const scale = readOut<ScScale>(FILE_NAMES.scale);
    expect(goldenHashes({ glyphs, scale })).toEqual({ glyphs: GLYPHS, norms: NORMS });
  });
});
