import { useMemo } from "react";
import { RETAKE_DAYS } from "../../config.ts";
import { isOutsideClaim, vocabNotes, type VocabNote } from "../../core/vocabulary/conditions.ts";
import { VOCABULARY_CORE } from "../../core/vocabulary/definition.ts";
import { computeVocabResult, type VocabResult } from "../../core/vocabulary/engine.ts";
import { useT, type Translate } from "../../i18n/index.ts";
import { useTestState } from "../AppState.tsx";
import { formatPercent } from "../format.ts";
import { Section } from "../Section.tsx";
import { DetailsPage, ExperimentalSection, IntervalSection, NormSection, ThetaSection } from "../task/details.tsx";
import { taskVars, vocabPaths } from "./paths.ts";
import { conditionText } from "./result.ts";

/** The text of a flag's note on the details screen, with its values. */
function noteText(t: Translate, note: VocabNote, result: VocabResult): string {
  switch (note) {
    case "timeouts":
      return t("vocab.details.timeouts", { timeouts: result.timeouts.timeouts, count: result.timeouts.total, maxShare: formatPercent(result.timeouts.maxShare) });
    case "fast":
      return t("vocab.details.fast", { meanMs: Math.round(result.fast.meanMs ?? 0), minMs: result.fast.minMs });
    case "interrupted":
      return t("vocab.details.interrupted", { hidden: result.interrupted.hidden, clock: result.interrupted.clock });
    case "retake":
      return t("details.interval.retake", { retakeDays: RETAKE_DAYS });
  }
}

export function VocabDetailsScreen() {
  const t = useT();
  const { data, session } = useTestState(VOCABULARY_CORE);
  const result = useMemo(() => (session ? computeVocabResult(session, data) : null), [session, data]);
  if (!session || !result?.corrected) return null;
  const norms = data.scale.norms;

  return (
    <DetailsPage resultPath={vocabPaths.result}>
      <ThetaSection prefix="vocab" corrected={result.corrected} eap={result.eap} outside={isOutsideClaim(result)} />

      <IntervalSection
        prefix="vocab"
        body={<p>{t("vocab.details.interval.body")}</p>}
        notes={vocabNotes(result)}
        noteText={(note) => noteText(t, note, result)}
      />

      <ExperimentalSection prefix="vocab" conditions={data.status.conditions} conditionText={(c) => conditionText(t, c)} />

      <Section id="vocab-details-conditions" heading={t("details.conditions.heading")}>
        <p>{t("vocab.details.conditions.body")}</p>
        <p data-language>{t("vocab.details.language")}</p>
        <p data-self-timed>{t("vocab.details.selfTimed", taskVars(data))}</p>
      </Section>

      {norms && (
        <NormSection prefix="vocab">
          {t("vocab.details.norm.body", { n: norms.reference.n, ageMin: norms.reference.ageMin, ageMax: norms.reference.ageMax })}
        </NormSection>
      )}
    </DetailsPage>
  );
}
