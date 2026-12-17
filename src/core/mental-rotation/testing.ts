import correctionJson from "../../../public/data/mental-rotation/correction.v1.json";
import figuresJson from "../../../public/data/mental-rotation/figures.v1.json";
import itemsJson from "../../../public/data/mental-rotation/items.v1.json";
import manifestJson from "../../../public/data/mental-rotation/manifest.json";
import modelJson from "../../../public/data/mental-rotation/model.v1.json";
import scaleJson from "../../../public/data/mental-rotation/scale.v1.json";
import statusJson from "../../../public/data/mental-rotation/status.v1.json";
import { blockContent, type BlockContent, type TrialContent } from "./content.ts";
import { blockLimitMs, confirmTrial, endBlock, startBlock, startMrotSession, toggleAlternative, type MrotSession } from "./engine.ts";
import { checkMentalRotationFiles, type MrotData, type MrotForm } from "./schemas.ts";

/** The shipped files by their URL path, as the loader requests them. */
export const MROT_FILES: Readonly<Record<string, unknown>> = {
  "/data/mental-rotation/manifest.json": manifestJson,
  "/data/mental-rotation/items.v1.json": itemsJson,
  "/data/mental-rotation/figures.v1.json": figuresJson,
  "/data/mental-rotation/model.v1.json": modelJson,
  "/data/mental-rotation/scale.v1.json": scaleJson,
  "/data/mental-rotation/correction.v1.json": correctionJson,
  "/data/mental-rotation/status.v1.json": statusJson,
};

/** The shipped mental rotation files, checked as the loader checks them. */
export function mrotShippedFiles(): MrotData {
  return checkMentalRotationFiles({
    manifest: structuredClone(manifestJson),
    items: structuredClone(itemsJson),
    figures: structuredClone(figuresJson),
    model: structuredClone(modelJson),
    scale: structuredClone(scaleJson),
    correction: structuredClone(correctionJson),
    status: structuredClone(statusJson),
  });
}

/** Which alternatives a played trial selects (indexes), from its content. */
export type TrialPlay = (trial: TrialContent, index: number, block: BlockContent) => readonly number[];

/** Every correct alternative. */
export const PERFECT: TrialPlay = (trial) => trial.alternatives.flatMap((a, i) => (a.mirrored ? [] : [i]));

/** Every mirrored alternative (score 0). */
export const WRONG: TrialPlay = (trial) => trial.alternatives.flatMap((a, i) => (a.mirrored ? [i] : []));

/**
 * A sitting played block by block: each block starts at `now` + its position
 * × (limit + 1 s), its first `trials` trials are answered with `play`
 * `stepMs` apart, and the block then ends at its deadline. `blocks` limits
 * how many blocks are played.
 */
export function playMrot(
  data: MrotData,
  seed: number,
  now: number,
  options: { readonly play?: TrialPlay; readonly trials?: number; readonly stepMs?: number; readonly blocks?: number; readonly form?: MrotForm } = {},
): MrotSession {
  const { play = PERFECT, trials = Infinity, stepMs = 1000, blocks = 4, form = "standard" } = options;
  const limit = blockLimitMs(data.model);
  let session: MrotSession = { ...startMrotSession(data.manifest.dataVersion, seed, now, false, form), updatedAt: now + 10 * limit };
  for (let b = 0; b < blocks && session.current !== null; b++) {
    const startAt = now + b * (limit + 1000);
    session = startBlock(session, data, startAt);
    const content = blockContent(data, seed, b, form);
    for (let i = 0; i < Math.min(trials, content.trials.length); i++) {
      const elapsed = (i + 1) * stepMs;
      if (elapsed >= limit) break;
      for (const a of play(content.trials[i] as TrialContent, i, content)) session = toggleAlternative(session, data, content, a, elapsed);
      session = confirmTrial(session, data, content, elapsed);
    }
    session = endBlock(session);
  }
  return session;
}
