import { SSPAN_ID } from "../../core/symmetry-span/definition.ts";
import type { SspanData } from "../../core/symmetry-span/schemas.ts";
import { formLength } from "../../core/symmetry-span/schemas.ts";
import type { FormatVars } from "../../i18n/index.ts";

const base = `/${SSPAN_ID}`;

/** The task's addresses, all under `/symmetry-span`. */
export const sspanPaths = {
  start: `${base}/start`,
  practice: `${base}/practice`,
  test: `${base}/test`,
  result: `${base}/result`,
  details: `${base}/result/details`,
} as const;

/** The task's addresses it no longer serves, and where each goes. */
export const sspanRetiredPaths: Readonly<Record<string, string>> = {
  [`${base}/complete`]: sspanPaths.result,
};

/** Placeholder values describing the task, all from the loaded files. */
export function taskVars(data: Pick<SspanData, "items" | "model">): FormatVars {
  const sizes = data.items.setSizes.map((s) => s.k);
  return {
    rows: data.model.grid.rows,
    cols: data.model.grid.cols,
    size: data.model.pattern.size,
    count: formLength(data.items, data.model),
    minSize: Math.min(...sizes),
    maxSize: Math.max(...sizes),
    occurrences: data.model.occurrencesPerSetSize,
    minutes: data.model.estimatedMinutes,
  };
}
