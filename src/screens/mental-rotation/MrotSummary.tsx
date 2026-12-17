import { useMemo } from "react";
import { isOutsideClaim } from "../../core/mental-rotation/conditions.ts";
import { MENTAL_ROTATION_CORE } from "../../core/mental-rotation/definition.ts";
import { computeMrotResult } from "../../core/mental-rotation/engine.ts";
import { experimental } from "../../core/mental-rotation/schemas.ts";
import { useT } from "../../i18n/index.ts";
import { useTestState } from "../AppState.tsx";
import { formatThetaBound } from "../format.ts";
import { RunSummaryCard } from "../run/RunSummaryCard.tsx";
import { mrotPaths } from "./paths.ts";
import { iqOf } from "./result.ts";

/** This task on the run screen (#18): its θ and its named estimate, as on its result screen. */
export function MrotSummary() {
  const t = useT();
  const { data, session } = useTestState(MENTAL_ROTATION_CORE);
  const result = useMemo(() => (session?.status === "finished" ? computeMrotResult(session, data) : null), [session, data]);
  if (!result?.corrected) return null;
  const corrected = result.corrected;
  const iq = iqOf(data, corrected);
  return (
    <RunSummaryCard
      label={t("mrot.result.scoreLabel")}
      value={formatThetaBound(corrected.theta, t)}
      lo={formatThetaBound(corrected.lo, t)}
      hi={formatThetaBound(corrected.hi, t)}
      outside={isOutsideClaim(result)}
      experimental={experimental(data.status)}
      norm={iq ? { label: t("mrot.result.iq"), score: iq } : null}
      resultPath={mrotPaths.result}
    />
  );
}
