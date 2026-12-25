import { useMemo } from "react";
import { isOutsideClaim, vocabNotes, type VocabNote } from "../../core/vocabulary/conditions.ts";
import { VOCABULARY_CORE } from "../../core/vocabulary/definition.ts";
import { computeVocabResult } from "../../core/vocabulary/engine.ts";
import { experimental } from "../../core/vocabulary/schemas.ts";
import { useT, type MessageKey } from "../../i18n/index.ts";
import { useTestState } from "../AppState.tsx";
import shared from "../screen.module.css";
import { ResultMarks } from "../task/ResultMarks.tsx";
import { ThetaResult } from "../task/ThetaResult.tsx";
import { vocabPaths } from "./paths.ts";

const NOTE_KEYS = {
  timeouts: "vocab.result.note.timeouts",
  fast: "vocab.result.note.fast",
  interrupted: "vocab.result.note.interrupted",
  retake: "result.interval.note.retake",
} as const satisfies Record<VocabNote, MessageKey>;

export function VocabResultScreen() {
  const t = useT();
  const { data, session } = useTestState(VOCABULARY_CORE);
  const result = useMemo(() => (session ? computeVocabResult(session, data) : null), [session, data]);
  if (!session || !result?.corrected) return null;
  const isExperimental = experimental(data.status);

  return (
    <ThetaResult
      prefix="vocab"
      name="test.vocabulary.name"
      detailsPath={vocabPaths.details}
      data={data}
      corrected={result.corrected}
      outside={isOutsideClaim(result)}
      experimental={isExperimental}
      marks={<ResultMarks notes={vocabNotes(result)} keys={NOTE_KEYS} experimental={isExperimental} />}
      form={session.form}
      count={result.total}
      answered={
        <p className={shared.muted} data-count>
          {t("vocab.result.count", { score: result.score, count: result.total, timeouts: result.timeouts.timeouts })}
        </p>
      }
      remarks={
        <>
          <p className={shared.muted} data-language>
            {t("vocab.result.language")}
          </p>
          <p className={shared.muted} data-self-timed>
            {t("vocab.result.selfTimed")}
          </p>
        </>
      }
    />
  );
}
