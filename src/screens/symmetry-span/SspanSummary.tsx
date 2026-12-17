import { useMemo } from "react";
import { isOutsideClaim } from "../../core/symmetry-span/conditions.ts";
import { SYMMETRY_SPAN_CORE } from "../../core/symmetry-span/definition.ts";
import { computeSspanResult } from "../../core/symmetry-span/engine.ts";
import { experimental } from "../../core/symmetry-span/schemas.ts";
import { useT } from "../../i18n/index.ts";
import { useTestState } from "../AppState.tsx";
import { formatThetaBound } from "../format.ts";
import { RunSummaryCard } from "../run/RunSummaryCard.tsx";
import { sspanPaths } from "./paths.ts";
import { iqOf } from "./result.ts";

/** This task on the run screen (#18): its θ and its named estimate, as on its result screen. */
export function SspanSummary() {
  const t = useT();
  const { data, session } = useTestState(SYMMETRY_SPAN_CORE);
  const result = useMemo(() => (session?.status === "finished" ? computeSspanResult(session, data) : null), [session, data]);
  if (!result?.corrected) return null;
  const corrected = result.corrected;
  const iq = iqOf(data, corrected);
  return (
    <RunSummaryCard
      label={t("sspan.result.scoreLabel")}
      value={formatThetaBound(corrected.theta, t)}
      lo={formatThetaBound(corrected.lo, t)}
      hi={formatThetaBound(corrected.hi, t)}
      outside={isOutsideClaim(result)}
      experimental={experimental(data.status)}
      norm={iq ? { label: t("sspan.result.iq"), score: iq } : null}
      resultPath={sspanPaths.result}
    />
  );
}
