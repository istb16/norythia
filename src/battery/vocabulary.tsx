import { buttonClass } from "../components/ui/Button.tsx";
import { VOCABULARY_CORE } from "../core/vocabulary/definition.ts";
import type { VocabSession } from "../core/vocabulary/engine.ts";
import { experimental, VOCAB_FORMS, type VocabData } from "../core/vocabulary/schemas.ts";
import { useT } from "../i18n/index.ts";
import { Link } from "../router/router.tsx";
import { useTestState } from "../screens/AppState.tsx";
import shared from "../screens/screen.module.css";
import { taskVars, vocabPaths } from "../screens/vocabulary/paths.ts";
import type { TestDefinition } from "./context.ts";

/** The start entry: what the task is, who it is for, its length, and the start link. */
function VocabTopEntry({ idPrefix }: { readonly idPrefix: string }) {
  const t = useT();
  const { data } = useTestState(VOCABULARY_CORE);
  return (
    <>
      <p>{t("vocab.top.what")}</p>
      <p data-vocab-language>{t("vocab.top.language")}</p>
      <div className={shared.actions}>
        <Link to={vocabPaths.start} className={buttonClass()} aria-describedby={`${idPrefix}-form-standard`}>
          {t("vocab.top.begin")}
        </Link>
        <Link to={vocabPaths.startShort} className={buttonClass("secondary")} aria-describedby={`${idPrefix}-form-short`}>
          {t("top.startShort")}
        </Link>
      </div>
      {VOCAB_FORMS.map((form) => (
        <p key={form} id={`${idPrefix}-form-${form}`} className={shared.muted}>
          {t("vocab.top.length", { ...taskVars(data, form), version: t(`form.${form}.name`) })}
        </p>
      ))}
    </>
  );
}

/** The experimental notice and the note on the named estimate. */
function VocabTopNote() {
  const t = useT();
  const { data } = useTestState(VOCABULARY_CORE);
  return (
    <>
      {experimental(data.status) && (
        <p className={shared.notice} data-experimental>
          {t("vocab.top.experimental")}
        </p>
      )}
      {data.scale.norms && <p data-vocab-norm-note>{t("vocab.top.estimate")}</p>}
    </>
  );
}

/** The English vocabulary task (#13): every address under `/vocabulary`, shown in the English display only. */
export const VOCABULARY: TestDefinition<VocabSession, VocabData> = {
  core: VOCABULARY_CORE,
  name: (t) => t("test.vocabulary.name"),
  paths: Object.values(vocabPaths),
  loadScreens: () => import("./vocabulary.screens.tsx").then((module) => module.screens),
  loadSummary: () => import("./vocabulary.screens.tsx").then((module) => module.Summary),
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
