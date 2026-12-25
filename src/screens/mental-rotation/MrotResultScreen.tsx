import { useMemo } from "react";
import { isOutsideClaim, mrotNotes } from "../../core/mental-rotation/conditions.ts";
import { MENTAL_ROTATION_CORE } from "../../core/mental-rotation/definition.ts";
import { computeMrotResult } from "../../core/mental-rotation/engine.ts";
import { experimental, formBlocks } from "../../core/mental-rotation/schemas.ts";
import { useT, type MessageKey } from "../../i18n/index.ts";
import { useTestState } from "../AppState.tsx";
import shared from "../screen.module.css";
import { ResultMarks } from "../task/ResultMarks.tsx";
import { ThetaResult } from "../task/ThetaResult.tsx";
import { mrotPaths } from "./paths.ts";

const NOTE_KEYS = {
  accuracy: "mrot.result.note.accuracy",
  interrupted: "mrot.result.note.interrupted",
  retake: "result.interval.note.retake",
} as const satisfies Record<string, MessageKey>;

export function MrotResultScreen() {
  const t = useT();
  const { data, session } = useTestState(MENTAL_ROTATION_CORE);
  const result = useMemo(() => (session ? computeMrotResult(session, data) : null), [session, data]);
  if (!session || !result?.corrected) return null;
  const isExperimental = experimental(data.status);
  const count = result.reached.total;
  const score = Object.values(result.scores).reduce((s, x) => s + x, 0);
  const max = formBlocks(data.items, session.form).reduce((s, b) => s + b.trials * b.creditPerTrial, 0);

  return (
    <ThetaResult
      prefix="mrot"
      name="test.mentalRotation.name"
      detailsPath={mrotPaths.details}
      data={data}
      corrected={result.corrected}
      outside={isOutsideClaim(result)}
      experimental={isExperimental}
      marks={<ResultMarks notes={mrotNotes(result)} keys={NOTE_KEYS} experimental={isExperimental} />}
      form={session.form}
      count={count}
      answered={
        <p className={shared.muted} data-selections>
          {t("mrot.result.selections", { score, max, reached: result.reached.trials, count })}
        </p>
      }
      remarks={
        <>
          <p className={shared.muted} data-self-timed>
            {t("mrot.result.selfTimed")}
          </p>
          <p className={shared.muted} data-device>
            {t("mrot.result.device")}
          </p>
        </>
      }
    />
  );
}
