/**
 * The symmetry span task's screens by path: its own chunk (#74), loaded
 * through `SYMMETRY_SPAN.loadScreens`. Only that loader may import this file.
 */
import type { ComponentType } from "react";
import { SspanSummary } from "../screens/symmetry-span/SspanSummary.tsx";
import { SspanDetailsScreen } from "../screens/symmetry-span/SspanDetailsScreen.tsx";
import { sspanPaths } from "../screens/symmetry-span/paths.ts";
import { SspanPracticeScreen } from "../screens/symmetry-span/SspanPracticeScreen.tsx";
import { SspanResultScreen } from "../screens/symmetry-span/SspanResultScreen.tsx";
import { SspanStartScreen, SspanStartShortScreen } from "../screens/symmetry-span/SspanStartScreen.tsx";
import { SspanTestScreen } from "../screens/symmetry-span/SspanTestScreen.tsx";

export const screens: Readonly<Record<(typeof sspanPaths)[keyof typeof sspanPaths], ComponentType>> = {
  [sspanPaths.start]: SspanStartScreen,
  [sspanPaths.startShort]: SspanStartShortScreen,
  [sspanPaths.practice]: SspanPracticeScreen,
  [sspanPaths.test]: SspanTestScreen,
  [sspanPaths.result]: SspanResultScreen,
  [sspanPaths.details]: SspanDetailsScreen,
};

/** The test's values on the run screen (#18), loaded with its screens. */
export const Summary: ComponentType = SspanSummary;
