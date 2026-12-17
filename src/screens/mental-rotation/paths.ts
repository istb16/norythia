import { MROT_ID } from "../../core/mental-rotation/definition.ts";
import { blockLimitMs } from "../../core/mental-rotation/engine.ts";
import { formBlocks, formLength, formMinutes, type MrotData, type MrotForm } from "../../core/mental-rotation/schemas.ts";
import type { FormatVars } from "../../i18n/index.ts";

const base = `/${MROT_ID}`;

/** The task's addresses, all under `/mental-rotation`. */
export const mrotPaths = {
  start: `${base}/start`,
  startShort: `${base}/start/short`,
  practice: `${base}/practice`,
  test: `${base}/test`,
  result: `${base}/result`,
  details: `${base}/result/details`,
} as const;

/** The task's addresses it no longer serves, and where each goes. */
export const mrotRetiredPaths: Readonly<Record<string, string>> = {
  [`${base}/complete`]: mrotPaths.result,
};

/** Placeholder values describing the task in `form`, all from the loaded files. */
export function taskVars(data: Pick<MrotData, "items" | "model">, form: MrotForm = "standard"): FormatVars {
  return {
    blocks: formBlocks(data.items, form).length,
    count: formLength(data.items, form),
    blockSeconds: blockLimitMs(data.model) / 1000,
    minutes: formMinutes(data.model, form),
    trials: data.model.practice.trials,
  };
}
