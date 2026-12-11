import { SCODE_ID } from "../../core/symbol-coding/definition.ts";
import { blockLimitMs } from "../../core/symbol-coding/engine.ts";
import type { ScData } from "../../core/symbol-coding/schemas.ts";
import type { FormatVars } from "../../i18n/index.ts";

const base = `/${SCODE_ID}`;

/** The task's addresses, all under `/symbol-coding`. */
export const scodePaths = {
  start: `${base}/start`,
  practice: `${base}/practice`,
  test: `${base}/test`,
  complete: `${base}/complete`,
  result: `${base}/result`,
  details: `${base}/result/details`,
} as const;

/** Placeholder values describing the task, all from the loaded files. */
export function taskVars(data: Pick<ScData, "model">): FormatVars {
  return {
    limitSeconds: blockLimitMs(data.model) / 1000,
    minutes: data.model.estimatedMinutes,
    trials: data.model.practiceTrials,
  };
}
