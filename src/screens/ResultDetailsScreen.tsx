import { useId, useMemo, useState } from "react";
import { Page } from "../components/layout/Page.tsx";
import type { NormReference, Norms, ReferenceId } from "../core/data/schemas.ts";
import {
  defaultReference,
  estimateNormed,
  groupFor,
  referenceById,
  sensitivity,
  showsDeviation,
  type NormedScore,
} from "../core/norms/norms.ts";
import type { CorrectedEstimate } from "../core/irt/correction.ts";
import { RETAKE_DAYS } from "../config.ts";
import { claimNotes, type ClaimNote } from "../core/session/conditions.ts";
import { computeResult, isOutsideClaim, type SessionMode, type SessionResult } from "../core/session/engine.ts";
import { useLocale, useT, type FormatVars, type MessageKey, type Translate } from "../i18n/index.ts";
import { buttonClass } from "../components/ui/Button.tsx";
import { Link } from "../router/router.tsx";
import { useAppState } from "./AppState.tsx";
import { formatDecimal, formatScoreBound, formatSeconds, formatTheta, formatThetaBound, referenceName } from "./format.ts";
import { NormScores } from "./NormScores.tsx";
import styles from "./ResultDetailsScreen.module.css";
import shared from "./screen.module.css";

/**
 * One paragraph for a note of `claimNotes`. The extended and timeout
 * paragraphs keep their own attributes; the others carry the counts from
 * `result.patterns`.
 */
function ClaimNoteParagraph({
  note,
  result,
  seconds,
}: {
  readonly note: ClaimNote;
  readonly result: SessionResult;
  readonly seconds: number;
}) {
  const t = useT();
  const { patterns } = result;
  switch (note) {
    case "extended":
      return <p data-interval-extended>{t("details.interval.extended")}</p>;
    case "timeout":
      return <p data-interval-timeout>{t("details.interval.timeout")}</p>;
    case "rapid":
      return (
        <p data-interval-note="rapid">
          {t("details.interval.rapid", { count: patterns.rapid.count, threshold: patterns.rapid.threshold, seconds })}
        </p>
      );
    case "unanswered":
      return (
        <p data-interval-note="unanswered">
          {t("details.interval.unanswered", {
            count: patterns.unanswered.count,
            threshold: patterns.unanswered.threshold,
          })}
        </p>
      );
    case "samePosition":
      return (
        <p data-interval-note="samePosition">
          {t("details.interval.samePosition", {
            run: patterns.samePosition.run,
            threshold: patterns.samePosition.threshold,
          })}
        </p>
      );
    case "retake":
      return <p data-interval-note="retake">{t("details.interval.retake", { retakeDays: RETAKE_DAYS })}</p>;
  }
}

/** The per-reference sections about the estimated values, in display order (after "what"). */
const NORM_SECTIONS = ["chain", "assumptions", "limits", "population", "sensitivity"] as const;

/**
 * Placeholder values for the per-reference texts: the reference's name and
 * population, the chain, the allowances, and the sensitivity values (each with
 * its interval) for `group`, the group whose value is shown.
 */
function normVars(
  t: Translate,
  corrected: CorrectedEstimate,
  reference: NormReference,
  ageGroupId: string | null,
  norms: Norms,
): FormatVars {
  const group = groupFor(reference, ageGroupId);
  const shifted = sensitivity(corrected, group, reference.allowance, norms);
  const score = (s: NormedScore): readonly [string, string, string] => [
    formatScoreBound(s.value, t),
    formatScoreBound(s.lo, t),
    formatScoreBound(s.hi, t),
  ];
  const [ifLower, ifLowerLo, ifLowerHi] = score(shifted.meanLower.iq);
  const [ifHigher, ifHigherLo, ifHigherHi] = score(shifted.meanHigher.iq);
  const { us, bridge, allowances } = norms.chain;
  return {
    reference: referenceName(t, reference),
    ageMin: reference.population.ageMin,
    ageMax: reference.population.ageMax,
    iqMean: norms.scores.iq.mean,
    iqSd: norms.scores.iq.sd,
    devMean: norms.scores.deviation.mean,
    devSd: norms.scores.deviation.sd,
    usYear: us.year,
    usAgeMin: us.ageMin,
    usAgeMax: us.ageMax,
    year: bridge.year,
    allowance: formatDecimal(shifted.allowance),
    selectionAllowance: formatDecimal(allowances.selection),
    transferAllowance: formatDecimal(allowances.transfer),
    ifLower,
    ifLowerLo,
    ifLowerHi,
    ifHigher,
    ifHigherLo,
    ifHigherHi,
  };
}

export function ResultDetailsScreen() {
  const t = useT();
  const [locale] = useLocale();
  const { data, session, ageGroupId } = useAppState();
  const result = useMemo(() => (session ? computeResult(session, data) : null), [session, data]);
  // An explicit choice, kept while mounted (also across a language change);
  // memory only. Unselected follows the display language's default.
  const [selected, setSelected] = useState<ReferenceId | null>(null);
  const radioName = useId();
  // A just-continued session (standard mode, short-form answers) has no corrected value yet.
  if (!session || !result?.corrected) return null;
  const corrected = result.corrected;
  const outside = isOutsideClaim(result);
  const timedOutCount = session.responses.filter((r) => r.timedOut).length;

  const norms = data.scale.norms;
  const reference = norms
    ? ((selected !== null ? referenceById(norms, selected) : undefined) ?? defaultReference(norms, locale))
    : null;

  return (
    <Page title={t("details.title")}>
      <p className={shared.muted} data-item-count>
        {t("result.itemCount", { version: t(`form.${session.mode}.name`), count: result.itemCount })}
      </p>
      <section className={shared.section} aria-labelledby="details-theta">
        <h2 id="details-theta" className={shared.sectionTitle}>
          {t("details.theta.heading")}
        </h2>
        <p>{t("details.theta.body")}</p>
        <p data-theta-values>
          {t(outside ? "details.theta.values.outside" : "details.theta.values", {
            theta: formatThetaBound(corrected.theta, t),
            lo: formatThetaBound(corrected.lo, t),
            hi: formatThetaBound(corrected.hi, t),
            eap: formatTheta(result.eap.theta),
          })}
        </p>
      </section>
      <section className={shared.section} aria-labelledby="details-interval">
        <h2 id="details-interval" className={shared.sectionTitle}>
          {t("details.interval.heading")}
        </h2>
        <p>{t("details.interval.body")}</p>
        <p data-interval-sets>{t("details.interval.sets")}</p>
        {session.mode === "short" && <p data-interval-short>{t("details.interval.short")}</p>}
        {claimNotes(result.outsideClaim).map((note) => (
          <ClaimNoteParagraph key={note} note={note} result={result} seconds={data.model.conditions.rapid.seconds} />
        ))}
      </section>
      <section className={shared.section} aria-labelledby="details-conditions" data-conditions>
        <h2 id="details-conditions" className={shared.sectionTitle}>
          {t("details.conditions.heading")}
        </h2>
        <p>{t("details.conditions.body")}</p>
      </section>
      <section className={shared.section} aria-labelledby="details-reference">
        <h2 id="details-reference" className={shared.sectionTitle}>
          {t("details.reference.heading")}
        </h2>
        <p>{t("details.reference.body")}</p>
      </section>
      {norms && reference && (
        <NormDetails
          norms={norms}
          reference={reference}
          corrected={corrected}
          outside={outside}
          mode={session.mode}
          ageGroupId={ageGroupId}
          onSelect={setSelected}
          radioName={radioName}
        />
      )}
      <section className={shared.section} aria-labelledby="details-rt">
        <h2 id="details-rt" className={shared.sectionTitle}>
          {t("details.rt.heading")}
        </h2>
        {result.medianRtMs !== null && (
          <p className={styles.figure}>{t("details.rt.median", { seconds: formatSeconds(result.medianRtMs) })}</p>
        )}
        <p className={styles.figure}>{t("details.timedOut", { count: timedOutCount })}</p>
        <p className={shared.muted}>{t("details.rt.note")}</p>
      </section>
      <div className={shared.actions}>
        <Link to="/sources" className={shared.textLink}>
          {t("details.sourcesLink")}
        </Link>
      </div>
      <div className={shared.actions}>
        <Link to="/result" className={buttonClass("secondary")}>
          {t("details.back")}
        </Link>
      </div>
    </Page>
  );
}

type NormDetailsProps = {
  readonly norms: Norms;
  readonly reference: NormReference;
  readonly corrected: CorrectedEstimate;
  /** The result is outside the claim; its intervals are labelled as indicative. */
  readonly outside: boolean;
  readonly mode: SessionMode;
  readonly ageGroupId: string | null;
  readonly onSelect: (id: ReferenceId) => void;
  readonly radioName: string;
};

/** The switch, the value for the effective reference and that reference's explanation. */
function NormDetails({ norms, reference, corrected, outside, mode, ageGroupId, onSelect, radioName }: NormDetailsProps) {
  const t = useT();
  const [locale] = useLocale();
  const deviation = showsDeviation(reference, locale);
  const name = referenceName(t, reference);
  const overall = estimateNormed(corrected, reference.overall, norms);
  // The carried age group: its row for a reference with that band, a note for a reference without bands.
  // The band `groupFor` picks for the sensitivity too; null means the whole population.
  const ageGroup = reference.ageGroups.find((band) => band.id === ageGroupId) ?? null;
  const ageEstimate = ageGroup ? estimateNormed(corrected, ageGroup, norms) : null;
  const showAgeNote = ageGroupId !== null && reference.ageGroups.length === 0;
  const vars = normVars(t, corrected, reference, ageGroupId, norms);
  const scope = ageGroup ?? reference.population;

  return (
    <>
      <p className={shared.notice}>{t("disclaimer.estimate")}</p>
      <section className={shared.section} aria-labelledby="details-norm-value" data-norm-value>
        <h2 id="details-norm-value" className={shared.sectionTitle}>
          {t("norm.details.what.heading")}
        </h2>
        {norms.references.length > 1 && (
          <fieldset className={styles.switch} data-norm-switch>
            <legend className={styles.legend}>{t("norm.switch.legend")}</legend>
            <div className={styles.options}>
              {norms.references.map((option) => (
                <label key={option.id} className={styles.option}>
                  <input
                    type="radio"
                    className={styles.radio}
                    name={radioName}
                    value={option.id}
                    checked={option.id === reference.id}
                    onChange={() => onSelect(option.id)}
                  />
                  <span>
                    {t("norm.switch.option", {
                      reference: referenceName(t, option),
                      ageMin: option.population.ageMin,
                      ageMax: option.population.ageMax,
                    })}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <div aria-live="polite" className={styles.live} data-norm-live>
          <h3 className={styles.valueHeading}>
            {t("norm.result.heading", {
              reference: name,
              ageMin: reference.population.ageMin,
              ageMax: reference.population.ageMax,
            })}
          </h3>
          <NormScores estimate={overall} reference={reference} showDeviation={deviation} outside={outside} />
          {ageGroup && ageEstimate && (
            <div className={styles.ageRow} data-norm-age>
              <h4 className={styles.valueHeading}>
                {t("norm.result.ageRow", { reference: name, ageMin: ageGroup.ageMin, ageMax: ageGroup.ageMax })}
              </h4>
              <NormScores estimate={ageEstimate} reference={reference} showDeviation={deviation} outside={outside} />
            </div>
          )}
          {showAgeNote && (
            <p className={shared.muted} data-norm-age-note>
              {t("norm.details.ageNote")}
            </p>
          )}
        </div>
        <div data-norm-details="what">
          <p>{t("norm.details.what.body", { reference: name })}</p>
          <p>{t("norm.details.what.scale", { iqMean: norms.scores.iq.mean, iqSd: norms.scores.iq.sd })}</p>
          {deviation && (
            <>
              <p>{t("norm.details.what.deviation", { reference: name })}</p>
              <p>
                {t("norm.details.what.deviationScale", {
                  devMean: norms.scores.deviation.mean,
                  devSd: norms.scores.deviation.sd,
                })}
              </p>
            </>
          )}
        </div>
      </section>
      {NORM_SECTIONS.map((section) => {
        const heading: MessageKey = `norm.details.${section}.heading`;
        const body: MessageKey =
          section === "sensitivity" && outside
            ? `norm.details.sensitivity.${reference.id}.body.outside`
            : `norm.details.${section}.${reference.id}.body`;
        return (
          <section
            key={section}
            className={shared.section}
            aria-labelledby={`details-norm-${section}`}
            data-norm-details={section}
          >
            <h2 id={`details-norm-${section}`} className={shared.sectionTitle}>
              {t(heading)}
            </h2>
            {section === "sensitivity" && (
              <p data-norm-scope>
                {t(ageGroup ? "norm.details.sensitivity.scope.age" : "norm.details.sensitivity.scope.all", {
                  ageMin: scope.ageMin,
                  ageMax: scope.ageMax,
                })}
              </p>
            )}
            <p>{t(body, vars)}</p>
            {section === "limits" && <p data-norm-limits-sets>{t("norm.details.limits.sets")}</p>}
            {section === "limits" && mode === "short" && (
              <p data-norm-limits-short>{t("norm.details.limits.short")}</p>
            )}
          </section>
        );
      })}
    </>
  );
}
