import { useId, useMemo, useState } from "react";
import { Page } from "../../components/layout/Page.tsx";
import { ShareImage } from "../../components/share/ShareImage.tsx";
import { Checkbox } from "../../components/ui/Checkbox.tsx";
import { MAX_WEIGHTED_LENGTH, buildIntentUrl, weightedLength } from "../../core/share/share.ts";
import { isOutsideClaim, sspanNotes } from "../../core/symmetry-span/conditions.ts";
import { SYMMETRY_SPAN_CORE } from "../../core/symmetry-span/definition.ts";
import { computeSspanResult } from "../../core/symmetry-span/engine.ts";
import { experimental } from "../../core/symmetry-span/schemas.ts";
import { useT, type MessageKey } from "../../i18n/index.ts";
import { Link } from "../../router/router.tsx";
import { useTestState } from "../AppState.tsx";
import { formatThetaBound } from "../format.ts";
import { NormScore } from "../NormScores.tsx";
import styles from "../ResultScreen.module.css";
import shared from "../screen.module.css";
import { sspanPaths } from "./paths.ts";
import { cardFor, conditionText, iqOf, shareFor } from "./result.ts";

const NOTE_KEYS = {
  processing: "sspan.result.note.processing",
  interrupted: "sspan.result.note.interrupted",
  retake: "result.interval.note.retake",
} as const satisfies Record<string, MessageKey>;

export function SspanResultScreen() {
  const t = useT();
  const { data, session } = useTestState(SYMMETRY_SPAN_CORE);
  const result = useMemo(() => (session ? computeSspanResult(session, data) : null), [session, data]);
  const [includeTheta, setIncludeTheta] = useState(false);
  // The estimate is in the post by default (#46); the box and the text area stay visible before posting.
  const [includeEstimate, setIncludeEstimate] = useState(true);
  const [edited, setEdited] = useState<string | null>(null);
  const textId = useId();
  const counterId = useId();

  if (!session || !result?.corrected) return null;
  const corrected = result.corrected;
  const outside = isOutsideClaim(result);
  const isExperimental = experimental(data.status);
  const norms = data.scale.norms;
  const iq = iqOf(data, corrected);
  const count = session.trials.length;

  const shareOptions = { count, includeTheta, includeEstimate, outside, experimental: isExperimental };
  const share = shareFor(t, data, corrected, shareOptions);
  const card = cardFor(t, data, corrected, shareOptions);
  const text = edited ?? share.text;
  const length = weightedLength(text);
  const tooLong = length > MAX_WEIGHTED_LENGTH;

  return (
    <Page title={t("result.titleNamed", { name: t("test.symmetrySpan.name") })}>
      {isExperimental && (
        <section className={shared.notice} aria-labelledby="sspan-experimental" data-experimental>
          <h2 id="sspan-experimental" className={shared.sectionTitle}>
            {t("sspan.result.experimental.heading")}
          </h2>
          <p>{t("sspan.result.experimental.body")}</p>
          <ul className={shared.list}>
            {data.status.conditions
              .filter((c) => !c.met)
              .map((c) => (
                <li key={c.id} data-missed={c.id}>
                  {conditionText(t, c)}
                </li>
              ))}
          </ul>
        </section>
      )}

      <section className={styles.score} aria-labelledby="sspan-score">
        <h2 id="sspan-score" className={styles.scoreLabel}>
          {t("sspan.result.scoreLabel")}
        </h2>
        <p className={styles.scoreValue} data-theta>
          {formatThetaBound(corrected.theta, t)}
        </p>
        <p data-theta-interval>
          {t(outside ? "result.interval.outside" : "result.interval", {
            lo: formatThetaBound(corrected.lo, t),
            hi: formatThetaBound(corrected.hi, t),
          })}
        </p>
        {sspanNotes(result).map((note) => (
          <p key={note} className={shared.muted} data-interval-note={note}>
            {t(NOTE_KEYS[note])}
          </p>
        ))}
        <p className={shared.muted} data-squares>
          {t("sspan.result.squares", { score: result.squares.score, total: result.squares.total, count })}
        </p>
        <p className={shared.muted} data-form={session.form}>
          {t("task.form.taken", { version: t(`form.${session.form}.name`) })}
        </p>
        <p className={shared.muted}>{t("sspan.result.referenceNote")}</p>
      </section>

      {norms && iq && (
        <section className={styles.score} aria-labelledby="sspan-norms" data-norms>
          <h2 id="sspan-norms" className={styles.scoreLabel}>
            {t("sspan.result.norm.heading", { ageMin: norms.reference.ageMin, ageMax: norms.reference.ageMax })}
          </h2>
          <NormScore label={t("sspan.result.iq")} score={iq} kind="iq" outside={outside} />
          <p data-norm-limits>
            {t("sspan.result.norm.limits", { n: norms.reference.n, ageMin: norms.reference.ageMin, ageMax: norms.reference.ageMax })}
          </p>
          <p className={shared.muted}>{t("sspan.result.norm.note")}</p>
        </section>
      )}

      <p>
        <Link to={sspanPaths.details} className={shared.textLink}>
          {t("result.details")}
        </Link>
      </p>

      <section className={shared.section} aria-labelledby="sspan-share">
        <h2 id="sspan-share" className={shared.sectionTitle}>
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
          <Checkbox
            label={t("sspan.share.include")}
            checked={includeEstimate}
            onChange={(value) => {
              setIncludeEstimate(value);
              setEdited(null);
            }}
          />
        )}
        {includeTheta && !share.theta && edited === null && (
          <p className={shared.muted} data-theta-dropped>
            {t("sspan.share.thetaDropped")}
          </p>
        )}
        <label htmlFor={textId} className={styles.fieldLabel}>
          {t("result.share.textLabel")}
        </label>
        <textarea
          id={textId}
          className={styles.textarea}
          rows={5}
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
            <a className={styles.shareLink} href={buildIntentUrl(text)} target="_blank" rel="noopener noreferrer">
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
