import { useMemo } from "react";
import { defaultReference, estimateNormed } from "../core/norms/norms.ts";
import { computeResult, isOutsideClaim } from "../core/session/engine.ts";
import { useLocale, useT } from "../i18n/index.ts";
import { MATRIX_PATHS } from "../router/guards.ts";
import { useAppState } from "./AppState.tsx";
import { formatThetaBound, referenceName } from "./format.ts";
import { RunSummaryCard } from "./run/RunSummaryCard.tsx";

/** The matrix test on the run screen: θ, and the estimate for the display language's default reference. */
export function MatrixSummary() {
  const t = useT();
  const [locale] = useLocale();
  const { data, session } = useAppState();
  const result = useMemo(() => (session?.status === "finished" ? computeResult(session, data) : null), [session, data]);
  if (!result?.corrected) return null;
  const corrected = result.corrected;
  const norms = data.scale.norms;
  const reference = norms ? defaultReference(norms, locale) : null;
  const overall = norms && reference ? estimateNormed(corrected, reference.overall, norms) : null;
  return (
    <RunSummaryCard
      label={t("result.scoreLabel")}
      value={formatThetaBound(corrected.theta, t)}
      lo={formatThetaBound(corrected.lo, t)}
      hi={formatThetaBound(corrected.hi, t)}
      outside={isOutsideClaim(result)}
      experimental={false}
      norm={reference && overall ? { label: t("norm.result.iq", { reference: referenceName(t, reference) }), score: overall.iq } : null}
      resultPath={MATRIX_PATHS.result}
    />
  );
}
