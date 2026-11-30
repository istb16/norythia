import { useId, useMemo, useState } from "react";
import { Page } from "../components/layout/Page.tsx";
import { Checkbox } from "../components/ui/Checkbox.tsx";
import { DeleteDataButton } from "../components/ui/DeleteDataButton.tsx";
import { computeResult } from "../core/session/engine.ts";
import { MAX_WEIGHTED_LENGTH, buildIntentUrl, buildShareText, weightedLength } from "../core/share/share.ts";
import { useLocale, useT } from "../i18n/index.ts";
import { Link, navigate } from "../router/router.tsx";
import { useAppState } from "./AppState.tsx";
import { formatBound, formatTheta } from "./format.ts";
import styles from "./ResultScreen.module.css";
import shared from "./screen.module.css";

export function ResultScreen() {
  const t = useT();
  const [locale] = useLocale();
  const { data, session, deleteAll } = useAppState();
  const result = useMemo(() => (session ? computeResult(session, data) : null), [session, data]);
  const [includeTheta, setIncludeTheta] = useState(false);
  const [edited, setEdited] = useState<string | null>(null);
  const textId = useId();
  const counterId = useId();

  if (!result) return null;

  const theta = formatTheta(result.theta);
  const generated = buildShareText(
    includeTheta ? t("result.share.lineWithTheta", { theta }) : t("result.share.line"),
  );
  const text = edited ?? generated;
  const length = weightedLength(text);
  const tooLong = length > MAX_WEIGHTED_LENGTH;
  const bandText = data.resultTexts.bands.find((b) => b.band === result.band);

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
        <p>
          {result.bandLo === result.bandHi
            ? t("result.band", { band: result.band })
            : t("result.bandSpan", { from: result.bandLo, to: result.bandHi })}
        </p>
        <p className={shared.muted}>{t("result.bandNote")}</p>
        <p className={shared.muted}>{t("result.itemCount", { count: result.itemCount })}</p>
      </section>

      {bandText && (
        <section className={shared.section} aria-labelledby="result-band">
          <h2 id="result-band" className={shared.sectionTitle}>
            {bandText.heading[locale]}
          </h2>
          <p>{bandText.body[locale]}</p>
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
