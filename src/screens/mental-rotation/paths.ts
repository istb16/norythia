import { MROT_ID } from "../../core/mental-rotation/definition.ts";
import { blockLimitMs } from "../../core/mental-rotation/engine.ts";
import { formLength, type MrotData } from "../../core/mental-rotation/schemas.ts";
import type { FormatVars } from "../../i18n/index.ts";

const base = `/${MROT_ID}`;

/** The task's addresses, all under `/mental-rotation`. */
export const mrotPaths = {
  start: `${base}/start`,
  practice: `${base}/practice`,
  test: `${base}/test`,
  result: `${base}/result`,
  details: `${base}/result/details`,
} as const;

/** The task's addresses it no longer serves, and where each goes. */
export const mrotRetiredPaths: Readonly<Record<string, string>> = {
  [`${base}/complete`]: mrotPaths.result,
};

/** Placeholder values describing the task, all from the loaded files. */
export function taskVars(data: Pick<MrotData, "items" | "model">): FormatVars {
  return {
    blocks: data.items.blocks.length,
    count: formLength(data.items),
    blockSeconds: blockLimitMs(data.model) / 1000,
    minutes: data.model.estimatedMinutes,
    trials: data.model.practice.trials,
  };
}
