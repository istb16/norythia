import { VOCAB_ID } from "../../core/vocabulary/definition.ts";
import type { VocabData } from "../../core/vocabulary/schemas.ts";
import type { FormatVars } from "../../i18n/index.ts";

const base = `/${VOCAB_ID}`;

/** The task's addresses, all under `/vocabulary`. */
export const vocabPaths = {
  start: `${base}/start`,
  practice: `${base}/practice`,
  test: `${base}/test`,
  result: `${base}/result`,
  details: `${base}/result/details`,
} as const;

/** Seconds from milliseconds, as the data gives whole seconds. */
const seconds = (ms: number) => ms / 1000;

/** Placeholder values describing the task, all from the loaded files. */
export function taskVars(data: Pick<VocabData, "items" | "model">): FormatVars {
  return {
    count: data.items.items.length,
    options: data.items.items[0]?.options.length ?? NaN,
    practice: data.items.practice.length,
    minutes: data.model.estimatedMinutes,
    deadlineSeconds: seconds(data.model.deadlineMs),
    fixationSeconds: seconds(data.model.fixationMs),
    countdownSeconds: seconds(data.model.countdownShownMs),
  };
}
