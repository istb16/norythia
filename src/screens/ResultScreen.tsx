import { useId, useMemo, useState } from "react";
import { Page } from "../components/layout/Page.tsx";
import { Checkbox } from "../components/ui/Checkbox.tsx";
import { DeleteDataButton } from "../components/ui/DeleteDataButton.tsx";
import type { Norms } from "../core/data/schemas.ts";
import { estimateNormed, groupFor, type NormedEstimate, type NormedScore } from "../core/norms/norms.ts";
import { computeResult } from "../core/session/engine.ts";
import { MAX_WEIGHTED_LENGTH, buildIntentUrl, buildShareText, weightedLength } from "../core/share/share.ts";
import { useT, type Translate } from "../i18n/index.ts";
import { Link, navigate } from "../router/router.tsx";
import { useAppState } from "./AppState.tsx";
import { formatBound, formatScoreBound, formatTheta } from "./format.ts";
import styles from "./ResultScreen.module.css";
import shared from "./screen.module.css";

/** The share line for the whole population; never an age group's value. */
function normShareLine(t: Translate, norms: Norms, estimate: NormedEstimate): string {
  return t("norm.share.line", {
    ageMin: norms.population.ageMin,
    ageMax: norms.population.ageMax,
    iq: formatScoreBound(estimate.iq.value, t),
    lo: formatScoreBound(estimate.iq.lo, t),
    hi: formatScoreBound(estimate.iq.hi, t),
  });
}

function NormScore({ label, score, kind }: { label: string; score: NormedScore; kind: "iq" | "deviation" }) {
  const t = useT();
  return (
    <div className={styles.normRow} data-norm={kind}>
      <p className={styles.normLabel}>{label}</p>
      <p className={styles.normValue}>{formatScoreBound(score.value, t)}</p>
      <p>
        {t("norm.result.interval", { lo: formatScoreBound(score.lo, t), hi: formatScoreBound(score.hi, t) })}
      </p>
    </div>
  );
}

function NormScores({ estimate }: { estimate: NormedEstimate }) {
  const t = useT();
  return (
    <div className={styles.normScores}>
      <NormScore label={t("norm.result.iq")} score={estimate.iq} kind="iq" />
      <NormScore label={t("norm.result.deviation")} score={estimate.deviation} kind="deviation" />
    </div>
  );
}

export function ResultScreen() {
  const t = useT();
  const { data, session, deleteAll } = useAppState();
  const result = useMemo(() => (session ? computeResult(session, data) : null), [session, data]);
  const [includeTheta, setIncludeTheta] = useState(false);
  const [includeEstimate, setIncludeEstimate] = useState(false);
  // The chosen age group lives only in this state: never stored, sent or put in the URL.
  const [ageGroupId, setAgeGroupId] = useState<string | null>(null);
  const [edited, setEdited] = useState<string | null>(null);
  const textId = useId();
  const counterId = useId();
  const selectId = useId();
  const hintId = useId();

  if (!result) return null;

  const norms = data.scale.norms;
  const overall = norms ? estimateNormed(result, groupFor(norms, null), norms) : null;
  const ageGroup = norms && ageGroupId !== null ? (norms.ageGroups.find((g) => g.id === ageGroupId) ?? null) : null;
  const ageEstimate = norms && ageGroup ? estimateNormed(result, ageGroup, norms) : null;

  const theta = formatTheta(result.theta);
  const generated = buildShareText(
    includeTheta ? t("result.share.lineWithTheta", { theta }) : t("result.share.line"),
    includeEstimate && norms && overall ? normShareLine(t, norms, overall) : null,
  );
  const text = edited ?? generated;
  const length = weightedLength(text);
  const tooLong = length > MAX_WEIGHTED_LENGTH;

  return (
    <Page title={t("result.title")}>
      <section className={styles.score} aria-labelledby="result-score">
        <h2 id="result-score" className={styles.scoreLabel}>
          {t("result.scoreLabel")}
        </h2>
        <p className={styles.scoreValue} data-theta>
          {theta}
        </p>
        <p>{t("result.interval", { lo: formatBound(result.lo), hi: formatBound(result.hi) })}</p>
        <p className={shared.muted}>{t("result.itemCount", { count: result.itemCount })}</p>
        <p className={shared.muted} data-reference-note>
          {t("result.referenceNote")}
        </p>
      </section>

      {norms && overall && (
        <section className={styles.score} aria-labelledby="result-norms" data-norms>
          <h2 id="result-norms" className={styles.scoreLabel}>
            {t("norm.result.heading", { ageMin: norms.population.ageMin, ageMax: norms.population.ageMax })}
          </h2>
          <NormScores estimate={overall} />
          <p className={shared.muted}>{t("norm.result.note")}</p>

          <div className={styles.ageField}>
            <label htmlFor={selectId} className={styles.fieldLabel}>
              {t("norm.age.label")}
            </label>
            <select
              id={selectId}
              className={styles.select}
              value={ageGroupId ?? ""}
              aria-describedby={hintId}
              onChange={(event) => {
                const value = event.currentTarget.value;
                setAgeGroupId(value === "" ? null : value);
              }}
            >
              <option value="">{t("norm.age.none")}</option>
              {norms.ageGroups.map((group) => (
                <option key={group.id} value={group.id}>
                  {t("norm.age.option", { ageMin: group.ageMin, ageMax: group.ageMax })}
                </option>
              ))}
            </select>
            <p id={hintId} className={shared.muted}>
              {t("norm.age.hint", { ageMax: norms.population.ageMax })}
            </p>
          </div>

          <div aria-live="polite" data-norm-age>
            {ageGroup && ageEstimate && (
              <div className={styles.ageRow}>
                <h3 className={styles.ageHeading}>
                  {t("norm.result.ageRow", { ageMin: ageGroup.ageMin, ageMax: ageGroup.ageMax })}
                </h3>
                <NormScores estimate={ageEstimate} />
              </div>
            )}
          </div>
        </section>
      )}

      <p className={shared.notice}>{t("result.retention")}</p>

      <p>
        <Link to="/result/details" className={shared.textLink}>
          {t("result.details")}
        </Link>
      </p>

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
        {norms && (
          <>
            <Checkbox
              label={t("norm.share.include")}
              checked={includeEstimate}
              onChange={(value) => {
                setIncludeEstimate(value);
                setEdited(null);
              }}
            />
            <p className={shared.muted}>{t("norm.share.scope")}</p>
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
      </section>

      <div className={shared.actions}>
        <DeleteDataButton
          onDelete={() => {
            deleteAll();
            navigate("/");
          }}
        />
      </div>
    </Page>
  );
}
