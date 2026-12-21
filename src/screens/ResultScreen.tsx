import { useId, useMemo, useState } from "react";
import { SESSION_TTL_MS } from "../config.ts";
import { Page } from "../components/layout/Page.tsx";
import { ShareImage } from "../components/share/ShareImage.tsx";
import { Button, buttonClass } from "../components/ui/Button.tsx";
import { Checkbox } from "../components/ui/Checkbox.tsx";
import type { NormReference } from "../core/data/schemas.ts";
import { defaultReference, estimateNormed, showsDeviation, type NormedEstimate } from "../core/norms/norms.ts";
import { claimNotes } from "../core/session/conditions.ts";
import { computeResult, extendSession, formLength, isOutsideClaim, maxMinutes } from "../core/session/engine.ts";
import { buildShareCard, iqRange } from "../core/share/card.ts";
import { MAX_WEIGHTED_LENGTH, buildIntentUrl, buildShareText, weightedLength } from "../core/share/share.ts";
import { useLocale, useT, type Translate } from "../i18n/index.ts";
import { Link, navigate } from "../router/router.tsx";
import { useAppState } from "./AppState.tsx";
import { formatScoreBound, formatThetaBound, referenceName } from "./format.ts";
import { NormScores } from "./NormScores.tsx";
import { estimateCard, thetaCard } from "./shareCard.ts";
import styles from "./ResultScreen.module.css";
import shared from "./screen.module.css";

const MS_PER_HOUR = 3_600_000;

/** The share line for the reference's whole population; never an age group's value. */
function normShareLine(t: Translate, reference: NormReference, estimate: NormedEstimate, outside: boolean): string {
  return t(outside ? "norm.share.line.outside" : "norm.share.line", {
    reference: referenceName(t, reference),
    iq: formatScoreBound(estimate.iq.value, t),
    lo: formatScoreBound(estimate.iq.lo, t),
    hi: formatScoreBound(estimate.iq.hi, t),
  });
}

export function ResultScreen() {
  const t = useT();
  const [locale] = useLocale();
  // The age group lives only in memory (app state), shared with the result details.
  const { data, session, commitSession, ageGroupId, setAgeGroupId, otherInProgress } = useAppState();
  const result = useMemo(() => (session ? computeResult(session, data) : null), [session, data]);
  const [includeTheta, setIncludeTheta] = useState(false);
  // The estimate is in the post by default (#46); the box and the text area stay visible before posting.
  const [includeEstimate, setIncludeEstimate] = useState(true);
  const [edited, setEdited] = useState<string | null>(null);
  // The age-group choice is folded away unless one of this reference's groups is already
  // chosen (it lives in app state; an id the reference lacks shows the whole population).
  const [ageOpen, setAgeOpen] = useState(() => {
    const norms = data.scale.norms;
    const initial = norms ? defaultReference(norms, locale) : null;
    return initial?.ageGroups.some((band) => band.id === ageGroupId) ?? false;
  });
  const textId = useId();
  const counterId = useId();
  const selectId = useId();
  const hintId = useId();

  // A just-continued session (standard mode, short-form answers) has no corrected value yet.
  if (!session || !result?.corrected) return null;
  const corrected = result.corrected;
  const outside = isOutsideClaim(result);

  const total = formLength(data, "standard");
  const remaining = total - session.responses.length;

  // One unfinished test at a time: continuing would leave two in progress.
  const canExtend = session.mode === "short" && remaining > 0 && !otherInProgress;

  function extend() {
    if (!session || !canExtend) return;
    const next = extendSession(session, data, Date.now());
    if (next === session) return;
    // `stale` means storage was re-read (another tab continued first, or the
    // result had expired); the guard then follows the adopted state.
    if (commitSession(next) !== "stale") navigate("/test");
  }

  const norms = data.scale.norms;
  // The default reference of the display language; the other one is only named.
  const reference = norms ? defaultReference(norms, locale) : null;
  const other = norms && reference ? (norms.references.find((r) => r.id !== reference.id) ?? null) : null;
  const deviation = reference ? showsDeviation(reference, locale) : false;
  const overall = norms && reference ? estimateNormed(corrected, reference.overall, norms) : null;
  const hasBands = reference !== null && reference.ageGroups.length > 0;
  // An id this reference lacks shows the whole population only; the id itself is kept.
  const ageGroup = reference?.ageGroups.find((band) => band.id === ageGroupId) ?? null;
  const ageEstimate = norms && ageGroup ? estimateNormed(corrected, ageGroup, norms) : null;

  const version = t(`form.${session.mode}.name`);
  const theta = formatThetaBound(corrected.theta, t);
  const shareVars = { version, count: result.itemCount };
  const generated = buildShareText(
    includeTheta ? t("result.share.lineWithTheta", { ...shareVars, theta }) : t("result.share.line", shareVars),
    includeEstimate && reference && overall ? normShareLine(t, reference, overall, outside) : null,
  );
  const text = edited ?? generated;
  // The image follows the same boxes as the text (#47); an edit of the text does not change it.
  const range = norms ? iqRange(norms) : null;
  const card = buildShareCard({
    title: t("result.share.image.title", shareVars),
    estimate:
      includeEstimate && reference && overall && range
        ? estimateCard(t, t("norm.result.iq", { reference: referenceName(t, reference) }), overall.iq, outside, range)
        : null,
    theta: includeTheta
      ? thetaCard(
          t,
          t("result.scoreLabel"),
          { value: theta, lo: formatThetaBound(corrected.lo, t), hi: formatThetaBound(corrected.hi, t) },
          outside,
        )
      : null,
    notes: [],
  });
  const length = weightedLength(text);
  const tooLong = length > MAX_WEIGHTED_LENGTH;

  return (
    <Page title={t("result.titleNamed", { name: t("test.matrix.name") })}>
      <section className={styles.score} aria-labelledby="result-score">
        <h2 id="result-score" className={styles.scoreLabel}>
          {t("result.scoreLabel")}
        </h2>
        <p className={styles.scoreValue} data-theta>
          {theta}
        </p>
        <p data-theta-interval>
          {t(outside ? "result.interval.outside" : "result.interval", {
            lo: formatThetaBound(corrected.lo, t),
            hi: formatThetaBound(corrected.hi, t),
          })}
        </p>
        {claimNotes(result.outsideClaim).map((note) => (
          <p key={note} className={shared.muted} data-interval-note={note}>
            {t(`result.interval.note.${note}`)}
          </p>
        ))}
        <p className={shared.muted} data-item-count>
          {t("result.itemCount", { version, count: result.itemCount })}
        </p>
        <p className={shared.muted} data-reference-note>
          {t("result.referenceNote")}
        </p>
      </section>

      {reference && overall && (
        <section className={styles.score} aria-labelledby="result-norms" data-norms>
          <h2 id="result-norms" className={styles.scoreLabel}>
            {t("norm.result.heading", {
              reference: referenceName(t, reference),
              ageMin: reference.population.ageMin,
              ageMax: reference.population.ageMax,
            })}
          </h2>
          <NormScores estimate={overall} reference={reference} showDeviation={deviation} outside={outside} />
          <p className={shared.muted}>{t("norm.result.note")}</p>
          {other && (
            <p className={shared.muted} data-norm-other>
              {t("norm.result.other", { reference: referenceName(t, other) })}
            </p>
          )}

          {hasBands && (
            <details
              className={styles.ageDisclosure}
              open={ageOpen}
              onToggle={(event) => setAgeOpen(event.currentTarget.open)}
              data-norm-age-disclosure
            >
              <summary className={styles.ageSummary}>{t("norm.age.label")}</summary>
              <div className={styles.ageField}>
                <label htmlFor={selectId} className={styles.visuallyHidden}>
                  {t("norm.age.label")}
                </label>
                <select
                  id={selectId}
                  className={styles.select}
                  value={ageGroup?.id ?? ""}
                  aria-describedby={hintId}
                  onChange={(event) => {
                    const value = event.currentTarget.value;
                    setAgeGroupId(value === "" ? null : value);
                  }}
                >
                  <option value="">{t("norm.age.none")}</option>
                  {reference.ageGroups.map((band) => (
                    <option key={band.id} value={band.id}>
                      {t("norm.age.option", { ageMin: band.ageMin, ageMax: band.ageMax })}
                    </option>
                  ))}
                </select>
                <p id={hintId} className={shared.muted}>
                  {t("norm.age.hint", { ageMax: reference.population.ageMax })}
                </p>
              </div>

              <div aria-live="polite" data-norm-age>
                {ageGroup && ageEstimate && (
                  <div className={styles.ageRow}>
                    <h3 className={styles.ageHeading}>
                      {t("norm.result.ageRow", {
                        reference: referenceName(t, reference),
                        ageMin: ageGroup.ageMin,
                        ageMax: ageGroup.ageMax,
                      })}
                    </h3>
                    <NormScores estimate={ageEstimate} reference={reference} showDeviation={deviation} outside={outside} />
                  </div>
                )}
              </div>
            </details>
          )}

        </section>
      )}

      <div className={shared.actions}>
        <Link to="/result/details" className={buttonClass("secondary")} data-details-link>
          {t("result.details")}
        </Link>
      </div>

      {canExtend && (
        <section className={shared.section} aria-labelledby="result-extend" data-extend>
          <h2 id="result-extend" className={shared.sectionTitle}>
            {t("result.extend.heading")}
          </h2>
          <p>
            {t("result.extend.body", { count: remaining, total, maxMinutes: maxMinutes(data, remaining), sessionHours: SESSION_TTL_MS / MS_PER_HOUR })}
          </p>
          <div className={shared.actions}>
            <Button onClick={extend}>{t("result.extend.begin", { count: remaining })}</Button>
          </div>
        </section>
      )}

      <section className={shared.section} aria-labelledby="result-share">
        <h2 id="result-share" className={shared.sectionTitle}>
          {t("result.share.heading")}
        </h2>
        <Checkbox
          label={t("result.share.includeTheta")}
          checked={includeTheta}
          onChange={(value) => {
            setIncludeTheta(value);
            setEdited(null);
          }}
        />
        {reference && (
          <>
            <Checkbox
              label={t("norm.share.include", { reference: referenceName(t, reference) })}
              checked={includeEstimate}
              onChange={(value) => {
                setIncludeEstimate(value);
                setEdited(null);
              }}
            />
            {hasBands && <p className={shared.muted}>{t("norm.share.scope")}</p>}
          </>
        )}
        <label htmlFor={textId} className={styles.fieldLabel}>
          {t("result.share.textLabel")}
        </label>
        <textarea
          id={textId}
          className={styles.textarea}
          rows={4}
          value={text}
          aria-describedby={counterId}
          onChange={(event) => setEdited(event.currentTarget.value)}
        />
        <p id={counterId} className={tooLong ? styles.counterOver : styles.counter} aria-live="polite">
          {t("result.share.counter", { count: length, max: MAX_WEIGHTED_LENGTH })}
          {tooLong && ` ${t("result.share.tooLong")}`}
        </p>
        <div className={shared.actions}>
          {tooLong ? (
            <button type="button" className={styles.shareLink} disabled>
              {t("result.share.open")}
            </button>
          ) : (
            <a
              className={styles.shareLink}
              href={buildIntentUrl(text)}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t("result.share.open")}
              <span className={styles.visuallyHidden}> {t("common.newTab")}</span>
            </a>
          )}
        </div>
        <ShareImage card={card} text={text} disabled={tooLong} />
      </section>
    </Page>
  );
}
