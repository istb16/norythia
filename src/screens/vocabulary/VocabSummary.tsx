import { useMemo } from "react";
import { isOutsideClaim } from "../../core/vocabulary/conditions.ts";
import { VOCABULARY_CORE } from "../../core/vocabulary/definition.ts";
import { computeVocabResult } from "../../core/vocabulary/engine.ts";
import { experimental } from "../../core/vocabulary/schemas.ts";
import { useT } from "../../i18n/index.ts";
import { useTestState } from "../AppState.tsx";
import { formatThetaBound } from "../format.ts";
import { RunSummaryCard } from "../run/RunSummaryCard.tsx";
import { vocabPaths } from "./paths.ts";
import { iqOf } from "./result.ts";

/** This task on the run screen (#18): its θ and its named estimate, as on its result screen. */
export function VocabSummary() {
  const t = useT();
  const { data, session } = useTestState(VOCABULARY_CORE);
  const result = useMemo(() => (session?.status === "finished" ? computeVocabResult(session, data) : null), [session, data]);
  if (!result?.corrected) return null;
  const corrected = result.corrected;
  const iq = iqOf(data, corrected);
  return (
    <RunSummaryCard
      label={t("vocab.result.scoreLabel")}
      value={formatThetaBound(corrected.theta, t)}
      lo={formatThetaBound(corrected.lo, t)}
      hi={formatThetaBound(corrected.hi, t)}
      outside={isOutsideClaim(result)}
      experimental={experimental(data.status)}
      norm={iq ? { label: t("vocab.result.iq"), score: iq } : null}
      resultPath={vocabPaths.result}
    />
  );
}
