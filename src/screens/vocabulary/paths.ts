import { VOCAB_ID } from "../../core/vocabulary/definition.ts";
import { formWords, type VocabData, type VocabForm } from "../../core/vocabulary/schemas.ts";
import type { FormatVars } from "../../i18n/index.ts";

const base = `/${VOCAB_ID}`;

/** The task's addresses, all under `/vocabulary`. */
export const vocabPaths = {
  start: `${base}/start`,
  startShort: `${base}/start/short`,
  practice: `${base}/practice`,
  test: `${base}/test`,
  result: `${base}/result`,
  details: `${base}/result/details`,
} as const;

/** Seconds from milliseconds, as the data gives whole seconds. */
const seconds = (ms: number) => ms / 1000;

/** Placeholder values describing the task in `form`, all from the loaded files. */
export function taskVars(data: Pick<VocabData, "items" | "model">, form: VocabForm = "standard"): FormatVars {
  return {
    count: formWords(data.items, form).length,
    options: data.items.items[0]?.options.length ?? NaN,
    practice: data.items.practice.length,
    minutes: form === "short" ? data.model.short.estimatedMinutes : data.model.estimatedMinutes,
    deadlineSeconds: seconds(data.model.deadlineMs),
    fixationSeconds: seconds(data.model.fixationMs),
    countdownSeconds: seconds(data.model.countdownShownMs),
  };
}
