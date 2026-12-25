import { VOCABULARY_CORE } from "../core/vocabulary/definition.ts";
import type { VocabSession } from "../core/vocabulary/engine.ts";
import { experimental, VOCAB_FORMS, type VocabData } from "../core/vocabulary/schemas.ts";
import { useT } from "../i18n/index.ts";
import { useTestState } from "../screens/AppState.tsx";
import { taskVars, vocabPaths } from "../screens/vocabulary/paths.ts";
import type { TestDefinition } from "./context.ts";
import { TaskTopEntry, TaskTopNote } from "./TaskTop.tsx";

/** The start entry: what the task is, who it is for, its length, and the start link. */
function VocabTopEntry({ idPrefix }: { readonly idPrefix: string }) {
  const t = useT();
  const { data } = useTestState(VOCABULARY_CORE);
  return (
    <TaskTopEntry idPrefix={idPrefix} prefix="vocab" paths={vocabPaths} forms={VOCAB_FORMS} vars={(form) => taskVars(data, form)}>
      <p>{t("vocab.top.what")}</p>
      <p data-vocab-language>{t("vocab.top.language")}</p>
    </TaskTopEntry>
  );
}

/** The experimental notice and the note on the named estimate. */
function VocabTopNote() {
  const { data } = useTestState(VOCABULARY_CORE);
  return <TaskTopNote prefix="vocab" experimental={experimental(data.status)} estimated={data.scale.norms !== null} />;
}

/** The English vocabulary task (#13): every address under `/vocabulary`, shown in the English display only. */
export const VOCABULARY: TestDefinition<VocabSession, VocabData> = {
  core: VOCABULARY_CORE,
  name: (t) => t("test.vocabulary.name"),
  paths: Object.values(vocabPaths),
  loadScreens: () => import("./vocabulary.screens.tsx").then((module) => module.screens),
  runMinutes: (data) => [data.model.short.estimatedMinutes, data.model.estimatedMinutes],
  roles: {
    startPaths: [vocabPaths.start, vocabPaths.startShort],
    shortStartPath: vocabPaths.startShort,
    testPath: vocabPaths.test,
    resultPath: vocabPaths.result,
    consentPaths: [vocabPaths.practice, vocabPaths.test],
    finishedPaths: [vocabPaths.result, vocabPaths.details],
  },
  TopEntry: VocabTopEntry,
  TopNote: VocabTopNote,
  // An English task for native speakers of English: shown in the English display only (owner's decision, 2026-12-17).
  locales: ["en"],
};
