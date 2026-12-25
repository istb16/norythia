import { useId, useMemo, useState } from "react";
import { RETAKE_DAYS } from "../../config.ts";
import { ACCEPTANCE } from "../../core/symbol-coding/acceptance.ts";
import { isOutsideClaim, scodeNotes, type ScodeNote } from "../../core/symbol-coding/conditions.ts";
import { DIGITS } from "../../core/symbol-coding/content.ts";
import { SYMBOL_CODING_CORE } from "../../core/symbol-coding/definition.ts";
import { bandResult, computeScodeResult, type ScodeResult } from "../../core/symbol-coding/engine.ts";
import { offeredBands } from "../../core/symbol-coding/norms.ts";
import type { ScData } from "../../core/symbol-coding/schemas.ts";
import { useT, type Translate } from "../../i18n/index.ts";
import { useTestState } from "../AppState.tsx";
import { formatDecimal, formatInteger, formatPercent, formatScoreBound } from "../format.ts";
import { NormScore } from "../NormScores.tsx";
import shared from "../screen.module.css";
import { Section } from "../Section.tsx";
import { DetailsPage, ExperimentalSection, IntervalSection, NormSection } from "../task/details.tsx";
import { formatZ, conditionText, referenceVars } from "./result.ts";
import { scodePaths } from "./paths.ts";
import styles from "./symbol-coding.module.css";

/** The details text of one note. */
function noteText(t: Translate, note: ScodeNote, result: ScodeResult, data: ScData, pointer: number): string {
  const { model } = data;
  switch (note) {
    case "accuracy":
      return t("scode.details.accuracy", { total: result.accuracy.total, correct: result.accuracy.correct, threshold: formatPercent(result.accuracy.min) });
    case "interrupted":
      return t("scode.details.interrupted", {
        hidden: result.interrupted.hidden,
        clock: result.interrupted.clock,
        minStep: model.minStepMs,
        quickSteps: result.interrupted.quickSteps,
      });
    case "capped":
      return t("scode.details.capped", { maxResponses: model.maxResponses });
    case "pointer":
      return t("scode.details.pointer", { pointer });
    case "retake":
      return t("details.interval.retake", { retakeDays: RETAKE_DAYS });
  }
}

export function ScodeDetailsScreen() {
  const t = useT();
  const { data, session } = useTestState(SYMBOL_CODING_CORE);
  const result = useMemo(() => (session ? computeScodeResult(session, data) : null), [session, data]);
  // The chosen age band lives in this component's state only: never stored, never in the address or the share text.
  const [bandId, setBandId] = useState<number | null>(null);
  const selectId = useId();
  const noteId = useId();

  if (!session || !result || session.status !== "finished") return null;
  const pointer = session.block?.responses.filter((r) => r.via === "p").length ?? 0;
  const pooled = result.pooled;
  const outside = isOutsideClaim(result);
  const norms = data.scale.norms;
  const offered = norms ? offeredBands(norms) : [];
  const notOffered = norms ? norms.ageBands.filter((b) => !b.offered) : [];
  const band = norms && bandId !== null ? norms.ageBands.find((b) => b.id === bandId && b.offered) : undefined;
  const reading = band ? bandResult(result, data, band.id) : null;

  return (
    <DetailsPage resultPath={scodePaths.result}>
      {pooled && (
        <Section id="scode-details-z" heading={t("scode.details.z.heading")}>
          <p>{t("scode.details.z.body")}</p>
          <p data-z-values>
            {t(outside ? "scode.details.z.values.outside" : "scode.details.z.values", {
              z: formatZ(pooled.z, t),
              lo: formatZ(pooled.zLo, t),
              hi: formatZ(pooled.zHi, t),
              count: result.count,
            })}
          </p>
        </Section>
      )}

      <IntervalSection
        prefix="scode"
        body={norms && <p data-half-width>{t("scode.details.interval.body", { halfWidth: formatDecimal(norms.error.halfWidth) })}</p>}
        notes={scodeNotes(result)}
        noteText={(note) => noteText(t, note, result, data, pointer)}
      />

      <ExperimentalSection prefix="scode" conditions={data.status.conditions} conditionText={(c) => conditionText(t, c)} />

      <Section id="scode-details-conditions" heading={t("details.conditions.heading")}>
        <p>{t("scode.details.conditions.body")}</p>
        <p data-self-timed>{t("scode.details.selfTimed")}</p>
        <p data-device>{t("scode.details.device")}</p>
        <p data-transfer>{t("scode.details.transfer", { digits: DIGITS.length })}</p>
      </Section>

      {norms && pooled && (
        <NormSection prefix="scode">
          {t("scode.details.norm.body", referenceVars(norms))}
        </NormSection>
      )}

      {norms && pooled && offered.length > 0 && (
        <Section id="scode-details-band" heading={t("scode.details.band.heading")} data-bands>
          <p>{t("scode.details.band.body")}</p>
          <div className={styles.bandField}>
            <label htmlFor={selectId}>{t("scode.details.band.label")}</label>
            <select
              id={selectId}
              className={styles.select}
              value={band?.id ?? ""}
              aria-describedby={notOffered.length > 0 ? noteId : undefined}
              onChange={(event) => {
                const value = event.currentTarget.value;
                setBandId(value === "" ? null : Number(value));
              }}
              data-band-select
            >
              <option value="">{t("scode.details.band.none")}</option>
              {offered.map((b) => (
                <option key={b.id} value={b.id}>
                  {t("scode.details.band.option", { ageMin: b.ageMin, ageMax: b.ageMax })}
                </option>
              ))}
            </select>
            {notOffered.length > 0 && (
              <p id={noteId} className={shared.muted} data-bands-not-offered>
                {t("scode.details.band.notOffered", {
                  bands: notOffered
                    .map((b) => t("scode.details.band.option", { ageMin: b.ageMin, ageMax: b.ageMax }))
                    .join(t("scode.conditionName.separator")),
                })}
              </p>
            )}
          </div>
          <div aria-live="polite" data-band-row>
            {band && reading && (
              <div>
                <h3 className={styles.bandHeading}>{t("scode.details.band.rowHeading", { ageMin: band.ageMin, ageMax: band.ageMax })}</h3>
                {reading.bothOpen ? (
                  <p data-band-both-open>{t("scode.details.band.bothOpen", { bound: formatScoreBound(reading.iq.value, t) })}</p>
                ) : (
                  <NormScore label={t("scode.details.band.iq")} score={reading.iq} kind="iq" outside={outside} />
                )}
                <p className={shared.muted}>{t("scode.details.band.n", { ageMin: band.ageMin, ageMax: band.ageMax, n: formatInteger(band.n) })}</p>
                {band.reliability.value < ACCEPTANCE.A3.threshold && (
                  <p className={shared.muted} data-band-low-precision>
                    {t("scode.details.band.lowPrecision", {
                      value: formatDecimal(band.reliability.value),
                      threshold: formatDecimal(ACCEPTANCE.A3.threshold),
                    })}
                  </p>
                )}
              </div>
            )}
          </div>
        </Section>
      )}
    </DetailsPage>
  );
}
