import type { LoadedData } from "../core/data/load.ts";
import { MATRIX_CORE } from "../core/session/definition.ts";
import { formLength, type Session, type SessionMode } from "../core/session/engine.ts";
import { MATRIX_PATHS, MATRIX_RETIRED_PATHS, MATRIX_ROLES } from "../router/guards.ts";
import { MatrixTopEntry, MatrixTopNote } from "../screens/TopScreen.tsx";
import type { TestDefinition } from "./context.ts";

/**
 * The usual time per item, for the time shown before starting: the median
 * person's mean response time in the public calibration data (ds-004) is about
 * 16 seconds. The time limit per item is about twice that, so the longest
 * possible time says little about how long it takes.
 */
const USUAL_ITEM_SECONDS = 16;
/** Instructions and the practice items, in minutes. An estimate, not from data. */
const PRACTICE_MINUTES = 2;

/** The usual minutes of a form with its practice, as the other tasks count theirs. */
function usualMinutes(data: LoadedData, mode: SessionMode): number {
  return Math.round((formLength(data, mode) * USUAL_ITEM_SECONDS) / 60) + PRACTICE_MINUTES;
}

/**
 * The figural matrix test. As the one documented exception it keeps its
 * legacy addresses (no `/matrix/` prefix), data directory (`/data/`) and keys.
 */
export const MATRIX: TestDefinition<Session, LoadedData> = {
  core: MATRIX_CORE,
  name: (t) => t("test.matrix.name"),
  paths: Object.values(MATRIX_PATHS),
  retiredPaths: MATRIX_RETIRED_PATHS,
  loadScreens: () => import("./matrix.screens.tsx").then((module) => module.screens),
  runMinutes: (data) => [usualMinutes(data, "short"), usualMinutes(data, "standard")],
  roles: MATRIX_ROLES,
  TopEntry: MatrixTopEntry,
  TopNote: MatrixTopNote,
};
