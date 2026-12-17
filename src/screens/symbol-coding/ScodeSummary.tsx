import { useMemo } from "react";
import { isOutsideClaim } from "../../core/symbol-coding/conditions.ts";
import { SYMBOL_CODING_CORE } from "../../core/symbol-coding/definition.ts";
import { computeScodeResult } from "../../core/symbol-coding/engine.ts";
import { experimental } from "../../core/symbol-coding/schemas.ts";
import { useT } from "../../i18n/index.ts";
import { useTestState } from "../AppState.tsx";
import { RunSummaryCard } from "../run/RunSummaryCard.tsx";
import { scodePaths } from "./paths.ts";
import { formatZ } from "./result.ts";

/** This task on the run screen (#18): its z and its named estimate, as on its result screen. */
export function ScodeSummary() {
  const t = useT();
  const { data, session } = useTestState(SYMBOL_CODING_CORE);
  const result = useMemo(() => (session?.status === "finished" ? computeScodeResult(session, data) : null), [session, data]);
  const pooled = result?.pooled;
  if (!result || !pooled) return null;
  return (
    <RunSummaryCard
      label={t("scode.result.scoreLabel")}
      value={formatZ(pooled.z, t)}
      lo={formatZ(pooled.zLo, t)}
      hi={formatZ(pooled.zHi, t)}
      outside={isOutsideClaim(result)}
      experimental={experimental(data.status)}
      norm={data.scale.norms ? { label: t("scode.result.iq"), score: pooled.iq } : null}
      resultPath={scodePaths.result}
    />
  );
}
