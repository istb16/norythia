import { useMemo } from "react";
import { RETAKE_DAYS } from "../../config.ts";
import { isOutsideClaim, mrotNotes, type MrotNote } from "../../core/mental-rotation/conditions.ts";
import { MENTAL_ROTATION_CORE } from "../../core/mental-rotation/definition.ts";
import { computeMrotResult, type MrotResult } from "../../core/mental-rotation/engine.ts";
import { MROT_SITTING_FIGURES, type MrotData } from "../../core/mental-rotation/schemas.ts";
import { useT, type Translate } from "../../i18n/index.ts";
import { useTestState } from "../AppState.tsx";
import { formatDecimal, formatPercent } from "../format.ts";
import { Section } from "../Section.tsx";
import { DetailsPage, ExperimentalSection, IntervalSection, NormSection, ThetaSection } from "../task/details.tsx";
import { alternativeVars } from "./method.ts";
import { mrotPaths } from "./paths.ts";
import { conditionText } from "./result.ts";

/** The text of a flag's note on the details screen, with its values. */
function noteText(t: Translate, note: MrotNote, result: MrotResult, data: MrotData): string {
  switch (note) {
    case "accuracy":
      return t("mrot.details.accuracy", { total: result.accuracy.total, correct: result.accuracy.correct, threshold: formatPercent(result.accuracy.min) });
    case "interrupted":
      return t("mrot.details.interrupted", {
        hidden: result.interrupted.hidden,
        clock: result.interrupted.clock,
        minStep: data.model.minStepMs,
        quickSteps: result.interrupted.quickSteps,
      });
    case "retake":
      return t("details.interval.retake", { retakeDays: RETAKE_DAYS });
  }
}

export function MrotDetailsScreen() {
  const t = useT();
  const { data, session } = useTestState(MENTAL_ROTATION_CORE);
  const result = useMemo(() => (session ? computeMrotResult(session, data) : null), [session, data]);
  if (!session || !result?.corrected) return null;
  const norms = data.scale.norms;

  return (
    <DetailsPage resultPath={mrotPaths.result}>
      <ThetaSection prefix="mrot" corrected={result.corrected} eap={result.eap} outside={isOutsideClaim(result)} />

      <IntervalSection
        prefix="mrot"
        body={<p data-figure-margin>{t("mrot.details.interval.body", { sdTheta: formatDecimal(data.correction.method.figureMargin.sdTheta) })}</p>}
        notes={mrotNotes(result)}
        noteText={(note) => noteText(t, note, result, data)}
      />

      <ExperimentalSection prefix="mrot" conditions={data.status.conditions} conditionText={(c) => conditionText(t, c)} />

      <Section id="mrot-details-conditions" heading={t("details.conditions.heading")}>
        <p>{t("mrot.details.conditions.body")}</p>
        <p data-self-timed>{t("mrot.details.selfTimed")}</p>
        <p data-device>{t("mrot.details.device")}</p>
        <p data-figures>{t("mrot.details.figures", { figures: data.figures.figures.length, sittingFigures: MROT_SITTING_FIGURES })}</p>
        <p data-scoring>{t("mrot.details.scoring", alternativeVars(data))}</p>
      </Section>

      {norms && (
        <NormSection prefix="mrot">
          {t("mrot.details.norm.body", { n: norms.reference.n, ageMin: norms.reference.ageMin, ageMax: norms.reference.ageMax })}
        </NormSection>
      )}
    </DetailsPage>
  );
}
