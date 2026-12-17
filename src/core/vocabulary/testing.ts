import correctionJson from "../../../public/data/vocabulary/correction.v1.json";
import itemsJson from "../../../public/data/vocabulary/items.v1.json";
import manifestJson from "../../../public/data/vocabulary/manifest.json";
import modelJson from "../../../public/data/vocabulary/model.v1.json";
import scaleJson from "../../../public/data/vocabulary/scale.v1.json";
import statusJson from "../../../public/data/vocabulary/status.v1.json";
import { choose, finishPractice, showWord, startTest, startVocabSession, timeOut, type VocabSession } from "./engine.ts";
import { answerIndex, checkVocabularyFiles, formWords, type VocabData, type VocabForm, type VocabQuestion } from "./schemas.ts";

/** The shipped files by their URL path, as the loader requests them. */
export const VOCAB_FILES: Readonly<Record<string, unknown>> = {
  "/data/vocabulary/manifest.json": manifestJson,
  "/data/vocabulary/items.v1.json": itemsJson,
  "/data/vocabulary/model.v1.json": modelJson,
  "/data/vocabulary/scale.v1.json": scaleJson,
  "/data/vocabulary/correction.v1.json": correctionJson,
  "/data/vocabulary/status.v1.json": statusJson,
};

/** The shipped vocabulary files, checked as the loader checks them. */
export function vocabShippedFiles(): VocabData {
  return checkVocabularyFiles({
    manifest: structuredClone(manifestJson),
    items: structuredClone(itemsJson),
    model: structuredClone(modelJson),
    scale: structuredClone(scaleJson),
    correction: structuredClone(correctionJson),
    status: structuredClone(statusJson),
  });
}

/** The option a played word chooses (its index), or null to let it time out. */
export type WordPlay = (word: VocabQuestion, index: number) => number | null;

/** Always the answer. */
export const CORRECT: WordPlay = (word) => answerIndex(word);

/** Always a wrong option (the one after the answer). */
export const WRONG: WordPlay = (word) => (answerIndex(word) + 1) % word.options.length;

/** The first `n` words right, the rest wrong. */
export const firstRight =
  (n: number): WordPlay =>
  (word, index) =>
    index < n ? CORRECT(word, index) : WRONG(word, index);

/**
 * A sitting played to the end: practice done, the test started, each word
 * shown `fixationMs` after the previous one and answered with `play` after
 * `rtMs` (a null choice times it out at its deadline). `words` limits how
 * many words are played.
 */
export function playVocab(
  data: VocabData,
  seed: number,
  now: number,
  options: { readonly play?: WordPlay; readonly rtMs?: number; readonly words?: number; readonly form?: VocabForm } = {},
): VocabSession {
  const { play = CORRECT, rtMs = 2000, words = Infinity, form = "standard" } = options;
  let session = startTest(finishPractice(startVocabSession(data.manifest.dataVersion, seed, now, false, form)));
  let at = now;
  const list = formWords(data.items, form);
  const count = Math.min(words, list.length);
  for (let i = 0; i < count; i++) {
    at += data.model.fixationMs;
    session = showWord(session, data, at);
    const choice = play(list[i] as VocabQuestion, i);
    if (choice === null) {
      session = timeOut(session, data);
      at += data.model.deadlineMs;
    } else {
      session = choose(session, data, choice, rtMs);
      at += rtMs;
    }
  }
  return { ...session, updatedAt: at };
}
