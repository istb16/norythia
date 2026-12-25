import { useMemo } from "react";
import { RETAKE_DAYS } from "../../config.ts";
import { isOutsideClaim, sspanNotes, type SspanNote } from "../../core/symmetry-span/conditions.ts";
import { SYMMETRY_SPAN_CORE } from "../../core/symmetry-span/definition.ts";
import { computeSspanResult, type SspanResult } from "../../core/symmetry-span/engine.ts";
import type { SspanData } from "../../core/symmetry-span/schemas.ts";
import { useT, type Translate } from "../../i18n/index.ts";
import { useTestState } from "../AppState.tsx";
import { formatPercent, formatSeconds } from "../format.ts";
import { Section } from "../Section.tsx";
import { DetailsPage, ExperimentalSection, IntervalSection, NormSection, ThetaSection } from "../task/details.tsx";
import { sspanPaths, taskVars } from "./paths.ts";
import { conditionText } from "./result.ts";

/** The text of a flag's note on the details screen, with its values. */
function noteText(t: Translate, note: SspanNote, result: SspanResult, data: SspanData): string {
  switch (note) {
    case "processing":
      return t("sspan.details.processing", {
        correct: result.processing.correct,
        total: result.processing.total,
        threshold: formatPercent(data.model.conditions.processing.minAccuracy),
      });
    case "interrupted":
      return t("sspan.details.interrupted", { restarts: result.interrupted.restarts, forfeited: result.interrupted.forfeited });
    case "retake":
      return t("details.interval.retake", { retakeDays: RETAKE_DAYS });
  }
}

export function SspanDetailsScreen() {
  const t = useT();
  const { data, session } = useTestState(SYMMETRY_SPAN_CORE);
  const result = useMemo(() => (session ? computeSspanResult(session, data) : null), [session, data]);
  if (!session || !result?.corrected) return null;
  const norms = data.scale.norms;
  const { model } = data;

  return (
    <DetailsPage resultPath={sspanPaths.result}>
      <ThetaSection prefix="sspan" corrected={result.corrected} eap={result.eap} outside={isOutsideClaim(result)} />

      <IntervalSection
        prefix="sspan"
        body={<p>{t("sspan.details.interval.body", taskVars(data, session.form))}</p>}
        notes={sspanNotes(result)}
        noteText={(note) => noteText(t, note, result, data)}
      />

      <ExperimentalSection prefix="sspan" conditions={data.status.conditions} conditionText={(c) => conditionText(t, c)} />

      <Section id="sspan-details-conditions" heading={t("details.conditions.heading")}>
        <p>{t("sspan.details.conditions.body")}</p>
        <p>{t("sspan.details.patterns")}</p>
        <p data-procedure>
          {t("sspan.details.procedure", {
            squareMs: model.timing.squareMs,
            gapMs: model.timing.gapMs,
            sdMultiplier: model.processingLimit.sdMultiplier,
            minSeconds: formatSeconds(model.processingLimit.minMs),
            maxSeconds: formatSeconds(model.processingLimit.maxMs),
          })}
        </p>
      </Section>

      {norms && (
        <NormSection prefix="sspan">
          {t("sspan.details.norm.body", { n: norms.reference.n, ageMin: norms.reference.ageMin, ageMax: norms.reference.ageMax, threshold: formatPercent(model.conditions.processing.minAccuracy) })}
        </NormSection>
      )}
    </DetailsPage>
  );
}
