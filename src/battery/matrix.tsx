import type { LoadedData } from "../core/data/load.ts";
import { MATRIX_CORE } from "../core/session/definition.ts";
import { maxFormMinutes, type Session } from "../core/session/engine.ts";
import { MATRIX_PATHS, MATRIX_RETIRED_PATHS, MATRIX_ROLES } from "../router/guards.ts";
import { MatrixTopEntry, MatrixTopNote } from "../screens/TopScreen.tsx";
import type { TestDefinition } from "./context.ts";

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
  loadSummary: () => import("./matrix.screens.tsx").then((module) => module.Summary),
  runMinutes: (data) => [maxFormMinutes(data, "short"), maxFormMinutes(data, "standard")],
  roles: MATRIX_ROLES,
  TopEntry: MatrixTopEntry,
  TopNote: MatrixTopNote,
};
