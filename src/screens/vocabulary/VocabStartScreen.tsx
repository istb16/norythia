import { newSeed } from "../../core/session/engine.ts";
import { VOCABULARY_CORE } from "../../core/vocabulary/definition.ts";
import { startVocabSession } from "../../core/vocabulary/engine.ts";
import { experimental, type VocabForm } from "../../core/vocabulary/schemas.ts";
import type { MessageKey } from "../../i18n/index.ts";
import { navigate } from "../../router/router.tsx";
import { useTestState } from "../AppState.tsx";
import { TaskStart, type TaskStartProps } from "../task/TaskStart.tsx";
import { taskVars, vocabPaths } from "./paths.ts";

const NOTICES = [
  "vocab.start.notice.what",
  "vocab.start.notice.language",
  "vocab.start.notice.time",
  "vocab.start.notice.duration",
  "vocab.start.notice.clock",
  "start.notice.repeat",
] as const satisfies readonly MessageKey[];

/** The short page within the standard mode's run. */
const SIMPLE = {
  title: "std.task.vocabulary",
  what: "std.start.vocab.what",
  points: ["std.start.vocab.time", "std.start.vocab.language", "std.start.clock"],
} as const satisfies TaskStartProps["simple"];

export type VocabStartScreenProps = { readonly form?: VocabForm };

export function VocabStartScreen({ form = "standard" }: VocabStartScreenProps) {
  const { data, beginSession } = useTestState(VOCABULARY_CORE);

  function begin() {
    beginSession(startVocabSession(data.manifest.dataVersion, newSeed(), Date.now(), false, form));
    navigate(vocabPaths.practice, { replace: true });
  }

  return (
    <TaskStart
      core={VOCABULARY_CORE}
      prefix="vocab"
      title={form === "short" ? "vocab.start.titleShort" : "vocab.start.title"}
      notices={NOTICES}
      simple={form === "short" ? SIMPLE : null}
      shortForm={form === "short"}
      vars={taskVars(data, form)}
      experimental={experimental(data.status)}
      onBegin={begin}
    />
  );
}

/** The start of the short form (#18). */
export function VocabStartShortScreen() {
  return <VocabStartScreen form="short" />;
}
