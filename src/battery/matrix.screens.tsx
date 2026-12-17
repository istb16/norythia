/**
 * The matrix test's screens by path: its own chunk (#74), loaded through
 * `MATRIX.loadScreens`. Only that loader may import this file.
 */
import type { ComponentType } from "react";
import { MatrixSummary } from "../screens/MatrixSummary.tsx";
import { MATRIX_PATHS } from "../router/guards.ts";
import { PracticeScreen } from "../screens/PracticeScreen.tsx";
import { ResultDetailsScreen } from "../screens/ResultDetailsScreen.tsx";
import { ResultScreen } from "../screens/ResultScreen.tsx";
import { StartScreen } from "../screens/StartScreen.tsx";
import { TestScreen } from "../screens/TestScreen.tsx";

function ShortStartScreen() {
  return <StartScreen mode="short" />;
}

export const screens: Readonly<Record<(typeof MATRIX_PATHS)[keyof typeof MATRIX_PATHS], ComponentType>> = {
  [MATRIX_PATHS.start]: StartScreen,
  [MATRIX_PATHS.startShort]: ShortStartScreen,
  [MATRIX_PATHS.practice]: PracticeScreen,
  [MATRIX_PATHS.test]: TestScreen,
  [MATRIX_PATHS.result]: ResultScreen,
  [MATRIX_PATHS.details]: ResultDetailsScreen,
};

/** The test's values on the run screen (#18), loaded with its screens. */
export const Summary: ComponentType = MatrixSummary;
