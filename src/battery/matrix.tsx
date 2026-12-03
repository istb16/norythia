import type { LoadedData } from "../core/data/load.ts";
import { MATRIX_CORE } from "../core/session/definition.ts";
import type { Session } from "../core/session/engine.ts";
import { MATRIX_ROLES } from "../router/guards.ts";
import { CompleteScreen } from "../screens/CompleteScreen.tsx";
import { PracticeScreen } from "../screens/PracticeScreen.tsx";
import { ResultDetailsScreen } from "../screens/ResultDetailsScreen.tsx";
import { ResultScreen } from "../screens/ResultScreen.tsx";
import { StartScreen } from "../screens/StartScreen.tsx";
import { TestScreen } from "../screens/TestScreen.tsx";
import { MatrixTopEntry, MatrixTopNote } from "../screens/TopScreen.tsx";
import type { TestDefinition } from "./context.ts";

function ShortStartScreen() {
  return <StartScreen mode="short" />;
}

/**
 * The figural matrix test. As the one documented exception it keeps its
 * legacy addresses (no `/matrix/` prefix), data directory (`/data/`) and keys.
 */
export const MATRIX: TestDefinition<Session, LoadedData> = {
  core: MATRIX_CORE,
  name: (t) => t("test.matrix.name"),
  routes: {
    "/start": StartScreen,
    "/start/short": ShortStartScreen,
    "/practice": PracticeScreen,
    "/test": TestScreen,
    "/complete": CompleteScreen,
    "/result": ResultScreen,
    "/result/details": ResultDetailsScreen,
  },
  roles: MATRIX_ROLES,
  TopEntry: MatrixTopEntry,
  TopNote: MatrixTopNote,
};
