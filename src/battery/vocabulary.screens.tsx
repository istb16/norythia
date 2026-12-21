/**
 * The vocabulary task's screens by path: its own chunk (#74), loaded through
 * `VOCABULARY.loadScreens`. Only that loader may import this file.
 */
import type { ComponentType } from "react";
import { vocabPaths } from "../screens/vocabulary/paths.ts";
import { VocabDetailsScreen } from "../screens/vocabulary/VocabDetailsScreen.tsx";
import { VocabPracticeScreen } from "../screens/vocabulary/VocabPracticeScreen.tsx";
import { VocabResultScreen } from "../screens/vocabulary/VocabResultScreen.tsx";
import { VocabStartScreen, VocabStartShortScreen } from "../screens/vocabulary/VocabStartScreen.tsx";
import { VocabTestScreen } from "../screens/vocabulary/VocabTestScreen.tsx";

export const screens: Readonly<Record<(typeof vocabPaths)[keyof typeof vocabPaths], ComponentType>> = {
  [vocabPaths.start]: VocabStartScreen,
  [vocabPaths.startShort]: VocabStartShortScreen,
  [vocabPaths.practice]: VocabPracticeScreen,
  [vocabPaths.test]: VocabTestScreen,
  [vocabPaths.result]: VocabResultScreen,
  [vocabPaths.details]: VocabDetailsScreen,
};

