import { useId, useMemo, useState } from "react";
import { Page } from "../../components/layout/Page.tsx";
import { ShareImage } from "../../components/share/ShareImage.tsx";
import { Checkbox } from "../../components/ui/Checkbox.tsx";
import { isOutsideClaim, mrotNotes } from "../../core/mental-rotation/conditions.ts";
import { MENTAL_ROTATION_CORE } from "../../core/mental-rotation/definition.ts";
import { computeMrotResult } from "../../core/mental-rotation/engine.ts";
import { experimental, formBlocks } from "../../core/mental-rotation/schemas.ts";
import { MAX_WEIGHTED_LENGTH, buildIntentUrl, weightedLength } from "../../core/share/share.ts";
import { useT, type MessageKey } from "../../i18n/index.ts";
import { Link } from "../../router/router.tsx";
import { useTestState } from "../AppState.tsx";
import { formatThetaBound } from "../format.ts";
import { NormScore } from "../NormScores.tsx";
import styles from "../ResultScreen.module.css";
import shared from "../screen.module.css";
import { mrotPaths } from "./paths.ts";
import { cardFor, conditionText, iqOf, shareFor } from "./result.ts";

const NOTE_KEYS = {
  accuracy: "mrot.result.note.accuracy",
  interrupted: "mrot.result.note.interrupted",
  retake: "result.interval.note.retake",
} as const satisfies Record<string, MessageKey>;

export function MrotResultScreen() {
  const t = useT();
  const { data, session } = useTestState(MENTAL_ROTATION_CORE);
  const result = useMemo(() => (session ? computeMrotResult(session, data) : null), [session, data]);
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
  const count = result.reached.total;
  const score = Object.values(result.scores).reduce((s, x) => s + x, 0);
  const max = formBlocks(data.items, session.form).reduce((s, b) => s + b.trials * b.creditPerTrial, 0);

  const shareOptions = { count, includeTheta, includeEstimate, outside, experimental: isExperimental };
  const share = shareFor(t, data, corrected, shareOptions);
  const card = cardFor(t, data, corrected, shareOptions);
  const text = edited ?? share.text;
  const length = weightedLength(text);
  const tooLong = length > MAX_WEIGHTED_LENGTH;

  return (
    <Page title={t("result.titleNamed", { name: t("test.mentalRotation.name") })}>
      {isExperimental && (
        <section className={shared.notice} aria-labelledby="mrot-experimental" data-experimental>
          <h2 id="mrot-experimental" className={shared.sectionTitle}>
            {t("mrot.result.experimental.heading")}
          </h2>
          <p>{t("mrot.result.experimental.body")}</p>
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

      <section className={styles.score} aria-labelledby="mrot-score">
        <h2 id="mrot-score" className={styles.scoreLabel}>
          {t("mrot.result.scoreLabel")}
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
        {mrotNotes(result).map((note) => (
          <p key={note} className={shared.muted} data-interval-note={note}>
            {t(NOTE_KEYS[note])}
          </p>
        ))}
        <p className={shared.muted} data-selections>
          {t("mrot.result.selections", { score, max, reached: result.reached.trials, count })}
        </p>
        <p className={shared.muted} data-form={session.form}>
          {t("task.form.taken", { version: t(`form.${session.form}.name`) })}
        </p>
        <p className={shared.muted}>{t("mrot.result.referenceNote")}</p>
        <p className={shared.muted} data-self-timed>
          {t("mrot.result.selfTimed")}
        </p>
        <p className={shared.muted} data-device>
          {t("mrot.result.device")}
        </p>
      </section>

      {norms && iq && (
        <section className={styles.score} aria-labelledby="mrot-norms" data-norms>
          <h2 id="mrot-norms" className={styles.scoreLabel}>
            {t("mrot.result.norm.heading", { ageMin: norms.reference.ageMin, ageMax: norms.reference.ageMax })}
          </h2>
          <NormScore label={t("mrot.result.iq")} score={iq} kind="iq" outside={outside} />
          <p data-norm-limits>
            {t("mrot.result.norm.limits", { n: norms.reference.n, ageMin: norms.reference.ageMin, ageMax: norms.reference.ageMax })}
          </p>
          <p className={shared.muted}>{t("mrot.result.norm.note")}</p>
        </section>
      )}

      <p>
        <Link to={mrotPaths.details} className={shared.textLink}>
          {t("result.details")}
        </Link>
      </p>

      <section className={shared.section} aria-labelledby="mrot-share">
        <h2 id="mrot-share" className={shared.sectionTitle}>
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
            label={t("mrot.share.include")}
            checked={includeEstimate}
            onChange={(value) => {
              setIncludeEstimate(value);
              setEdited(null);
            }}
          />
        )}
        {includeTheta && !share.theta && edited === null && (
          <p className={shared.muted} data-theta-dropped>
            {t("mrot.share.thetaDropped")}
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
