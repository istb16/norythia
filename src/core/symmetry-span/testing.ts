import correctionJson from "../../../public/data/symmetry-span/correction.v1.json";
import itemsJson from "../../../public/data/symmetry-span/items.v1.json";
import manifestJson from "../../../public/data/symmetry-span/manifest.json";
import modelJson from "../../../public/data/symmetry-span/model.v1.json";
import scaleJson from "../../../public/data/symmetry-span/scale.v1.json";
import statusJson from "../../../public/data/symmetry-span/status.v1.json";
import { completeTrial, restartTrial, setSizesFor, startSspanSession, targetsFor, withPhase, withProcessingLimit, type SspanForm, type SspanSession } from "./engine.ts";
import { checkSymmetrySpanFiles, type SspanData } from "./schemas.ts";

/** The shipped files by their URL path, as the loader requests them. */
export const SSPAN_FILES: Readonly<Record<string, unknown>> = {
  "/data/symmetry-span/manifest.json": manifestJson,
  "/data/symmetry-span/items.v1.json": itemsJson,
  "/data/symmetry-span/model.v1.json": modelJson,
  "/data/symmetry-span/scale.v1.json": scaleJson,
  "/data/symmetry-span/correction.v1.json": correctionJson,
  "/data/symmetry-span/status.v1.json": statusJson,
};

/** The shipped symmetry span files, checked as the loader checks them. */
export function sspanShippedFiles(): SspanData {
  return checkSymmetrySpanFiles({
    manifest: structuredClone(manifestJson),
    items: structuredClone(itemsJson),
    model: structuredClone(modelJson),
    scale: structuredClone(scaleJson),
    correction: structuredClone(correctionJson),
    status: structuredClone(statusJson),
  });
}

/** How a played trial answers: the recalled cells from the targets, and the judgments. */
export type TrialPlay = (targets: readonly number[], index: number) => {
  readonly recalled: readonly number[];
  readonly correct: number;
  readonly timedOut: number;
};

/** Every target in place and every judgment right. */
export const PERFECT: TrialPlay = (targets) => ({ recalled: targets, correct: targets.length, timedOut: 0 });

/** A sitting of `form` with its limit set, played through `trials` trials (all by default) with `play`. */
export function playSspan(
  data: SspanData,
  seed: number,
  now: number,
  play: TrialPlay = PERFECT,
  trials = Infinity,
  limitMs = 3000,
  form: SspanForm = "standard",
): SspanSession {
  let session = withProcessingLimit(startSspanSession(data.manifest.dataVersion, seed, now, false, form), limitMs);
  const sizes = setSizesFor(data, seed, form);
  for (let i = 0; i < Math.min(trials, sizes.length); i++) {
    const current = session.current;
    if (current === null) break;
    const targets = targetsFor(data, seed, current.index, current.attempt, form);
    const answer = play(targets, i);
    session = completeTrial(withPhase(withPhase(session, "presenting"), "recall"), data, answer.recalled, answer);
  }
  return session;
}

/** The current trial restarted `times` times (each from `presenting`). */
export function restartTimes(session: SspanSession, data: SspanData, times: number): SspanSession {
  let s = session;
  for (let i = 0; i < times; i++) s = restartTrial(withPhase(s, "presenting"), data);
  return s;
}
