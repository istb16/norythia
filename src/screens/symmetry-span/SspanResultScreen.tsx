import { useMemo } from "react";
import { isOutsideClaim, sspanNotes } from "../../core/symmetry-span/conditions.ts";
import { SYMMETRY_SPAN_CORE } from "../../core/symmetry-span/definition.ts";
import { computeSspanResult } from "../../core/symmetry-span/engine.ts";
import { experimental } from "../../core/symmetry-span/schemas.ts";
import { useT, type MessageKey } from "../../i18n/index.ts";
import { useTestState } from "../AppState.tsx";
import shared from "../screen.module.css";
import { ResultMarks } from "../task/ResultMarks.tsx";
import { ThetaResult } from "../task/ThetaResult.tsx";
import { sspanPaths } from "./paths.ts";

const NOTE_KEYS = {
  processing: "sspan.result.note.processing",
  interrupted: "sspan.result.note.interrupted",
  retake: "result.interval.note.retake",
} as const satisfies Record<string, MessageKey>;

export function SspanResultScreen() {
  const t = useT();
  const { data, session } = useTestState(SYMMETRY_SPAN_CORE);
  const result = useMemo(() => (session ? computeSspanResult(session, data) : null), [session, data]);
  if (!session || !result?.corrected) return null;
  const isExperimental = experimental(data.status);
  const count = session.trials.length;

  return (
    <ThetaResult
      prefix="sspan"
      name="test.symmetrySpan.name"
      detailsPath={sspanPaths.details}
      data={data}
      corrected={result.corrected}
      outside={isOutsideClaim(result)}
      experimental={isExperimental}
      marks={<ResultMarks notes={sspanNotes(result)} keys={NOTE_KEYS} experimental={isExperimental} />}
      form={session.form}
      count={count}
      answered={
        <p className={shared.muted} data-squares>
          {t("sspan.result.squares", { score: result.squares.score, total: result.squares.total, count })}
        </p>
      }
    />
  );
}
