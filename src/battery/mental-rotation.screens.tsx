/**
 * The mental rotation task's screens by path: its own chunk (#74), loaded
 * through `MENTAL_ROTATION.loadScreens`. Only that loader may import this file.
 */
import type { ComponentType } from "react";
import { MrotSummary } from "../screens/mental-rotation/MrotSummary.tsx";
import { MrotDetailsScreen } from "../screens/mental-rotation/MrotDetailsScreen.tsx";
import { MrotPracticeScreen } from "../screens/mental-rotation/MrotPracticeScreen.tsx";
import { MrotResultScreen } from "../screens/mental-rotation/MrotResultScreen.tsx";
import { MrotStartScreen, MrotStartShortScreen } from "../screens/mental-rotation/MrotStartScreen.tsx";
import { MrotTestScreen } from "../screens/mental-rotation/MrotTestScreen.tsx";
import { mrotPaths } from "../screens/mental-rotation/paths.ts";

export const screens: Readonly<Record<(typeof mrotPaths)[keyof typeof mrotPaths], ComponentType>> = {
  [mrotPaths.start]: MrotStartScreen,
  [mrotPaths.startShort]: MrotStartShortScreen,
  [mrotPaths.practice]: MrotPracticeScreen,
  [mrotPaths.test]: MrotTestScreen,
  [mrotPaths.result]: MrotResultScreen,
  [mrotPaths.details]: MrotDetailsScreen,
};

/** The test's values on the run screen (#18), loaded with its screens. */
export const Summary: ComponentType = MrotSummary;
