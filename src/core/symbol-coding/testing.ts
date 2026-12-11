import glyphsJson from "../../../public/data/symbol-coding/glyphs.v1.json";
import manifestJson from "../../../public/data/symbol-coding/manifest.json";
import modelJson from "../../../public/data/symbol-coding/model.v1.json";
import scaleJson from "../../../public/data/symbol-coding/scale.v1.json";
import statusJson from "../../../public/data/symbol-coding/status.v1.json";
import { digitAt } from "./content.ts";
import { endBlock, finishPractice, respond, startBlock, startScodeSession, type ScodeSession, type ScodeSource } from "./engine.ts";
import { checkSymbolCodingFiles, type ScData } from "./schemas.ts";

/** The shipped files by their URL path, as the loader requests them. */
export const SCODE_FILES: Readonly<Record<string, unknown>> = {
  "/data/symbol-coding/manifest.json": manifestJson,
  "/data/symbol-coding/glyphs.v1.json": glyphsJson,
  "/data/symbol-coding/model.v1.json": modelJson,
  "/data/symbol-coding/scale.v1.json": scaleJson,
  "/data/symbol-coding/status.v1.json": statusJson,
};

/** The shipped symbol coding files, checked as the loader checks them. */
export function scodeShippedFiles(): ScData {
  return checkSymbolCodingFiles({
    manifest: structuredClone(manifestJson),
    glyphs: structuredClone(glyphsJson),
    model: structuredClone(modelJson),
    scale: structuredClone(scaleJson),
    status: structuredClone(statusJson),
  });
}

/** Which digit response `index` gives, from the digit the sequence asks for. */
export type ResponsePlay = (asked: number, index: number) => number;

/** Always the asked digit. */
export const CORRECT: ResponsePlay = (asked) => asked;

/** Always a wrong digit (the next one, 9 wrapping to 1). */
export const WRONG: ResponsePlay = (asked) => (asked % 9) + 1;

/**
 * A sitting played to the end: practice done, the timed part started at
 * `now`, `responses` responses given with `play` `stepMs` apart from `firstMs`
 * (stopping before the limit), then ended at its deadline. `via` gives each
 * response's input.
 */
export function playScode(
  data: Pick<ScData, "manifest" | "model">,
  seed: number,
  now: number,
  options: {
    readonly responses?: number;
    readonly stepMs?: number;
    readonly firstMs?: number;
    readonly play?: ResponsePlay;
    readonly via?: (index: number) => ScodeSource;
    readonly end?: boolean;
  } = {},
): ScodeSession {
  const { responses = 40, stepMs = 1000, firstMs = stepMs, play = CORRECT, via = () => "k", end = true } = options;
  const limit = data.model.blockSeconds * 1000;
  let session = startBlock(finishPractice(startScodeSession(data.manifest.dataVersion, seed, now)), data.model, now);
  for (let i = 0; i < responses; i++) {
    const at = firstMs + i * stepMs;
    if (at >= limit) break;
    session = respond(session, data.model, play(digitAt(seed, i), i), via(i), at);
  }
  return end ? { ...endBlock(session), updatedAt: now + limit } : session;
}
