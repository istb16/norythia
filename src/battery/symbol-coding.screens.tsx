/**
 * The symbol coding task's screens by path: its own chunk (#74), loaded
 * through `SYMBOL_CODING.loadScreens`. Only that loader may import this file.
 */
import type { ComponentType } from "react";
import { ScodeSummary } from "../screens/symbol-coding/ScodeSummary.tsx";
import { ScodeDetailsScreen } from "../screens/symbol-coding/ScodeDetailsScreen.tsx";
import { ScodePracticeScreen } from "../screens/symbol-coding/ScodePracticeScreen.tsx";
import { ScodeResultScreen } from "../screens/symbol-coding/ScodeResultScreen.tsx";
import { ScodeStartScreen } from "../screens/symbol-coding/ScodeStartScreen.tsx";
import { ScodeTestScreen } from "../screens/symbol-coding/ScodeTestScreen.tsx";
import { scodePaths } from "../screens/symbol-coding/paths.ts";

export const screens: Readonly<Record<(typeof scodePaths)[keyof typeof scodePaths], ComponentType>> = {
  [scodePaths.start]: ScodeStartScreen,
  [scodePaths.practice]: ScodePracticeScreen,
  [scodePaths.test]: ScodeTestScreen,
  [scodePaths.result]: ScodeResultScreen,
  [scodePaths.details]: ScodeDetailsScreen,
};

/** The test's values on the run screen (#18), loaded with its screens. */
export const Summary: ComponentType = ScodeSummary;
