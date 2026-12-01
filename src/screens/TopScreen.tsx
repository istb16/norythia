import { Page } from "../components/layout/Page.tsx";
import { Button, buttonClass } from "../components/ui/Button.tsx";
import { defaultReference, showsDeviation } from "../core/norms/norms.ts";
import { formLength, maxFormMinutes, type SessionMode } from "../core/session/engine.ts";
import { useLocale, useT, type MessageKey } from "../i18n/index.ts";
import { Link, navigate } from "../router/router.tsx";
import { useAppState } from "./AppState.tsx";
import { referenceName } from "./NormScores.tsx";
import shared from "./screen.module.css";
import styles from "./TopScreen.module.css";

/** The two entries: the standard form first and as the primary action. */
const FORM_ENTRIES: readonly {
  readonly mode: SessionMode;
  readonly to: string;
  readonly label: MessageKey;
  readonly variant: "primary" | "secondary";
}[] = [
  { mode: "standard", to: "/start", label: "top.start", variant: "primary" },
  { mode: "short", to: "/start/short", label: "top.startShort", variant: "secondary" },
];

export function TopScreen() {
  const t = useT();
  const [locale] = useLocale();
  const { data, session, discardSession, sessionDiscarded, resultExpired } = useAppState();
  const norms = data.scale.norms;
  const reference = norms ? defaultReference(norms, locale) : null;
  const inProgress = session?.status === "in-progress";
  const finished = session?.status === "finished";

  return (
    <Page title={t("top.title")} documentTitle={t("app.tagline")}>
      <p className={styles.catch}>{t("top.catch")}</p>
      <p>{t("top.intro")}</p>
      {norms && reference && (
        <p data-norm-note>
          {[
            t("norm.top.note"),
            t("norm.top.default", { reference: referenceName(t, reference) }),
            norms.references.length > 1 ? t("norm.top.switch") : null,
            showsDeviation(reference, locale) ? t("norm.top.deviation", { reference: referenceName(t, reference) }) : null,
          ]
            .filter((sentence) => sentence !== null)
            .join(t("norm.top.separator"))}
          {t("norm.top.separator")}
          <Link to="/sources" className={shared.textLink}>
            {t("norm.top.link")}
          </Link>
        </p>
      )}

      {sessionDiscarded && (
        <p className={shared.notice} role="status">
          {t("notice.sessionDiscarded")}
        </p>
      )}

      {resultExpired && (
        <p className={shared.notice} role="status">
          {t("notice.resultExpired")}
        </p>
      )}

      {inProgress && (
        <section className={shared.section} aria-labelledby="top-resume">
          <h2 id="top-resume" className={shared.sectionTitle}>
            {t("top.resume.heading")}
          </h2>
          <p>{t("top.resume.body")}</p>
          <div className={shared.actions}>
            <Button onClick={() => navigate("/test")}>{t("top.resume.continue")}</Button>
            <Button variant="secondary" onClick={discardSession}>
              {t("top.resume.discard")}
            </Button>
          </div>
        </section>
      )}

      {finished && (
        <section className={shared.section} aria-labelledby="top-result">
          <h2 id="top-result" className={shared.sectionTitle}>
            {t("top.result.heading")}
          </h2>
          <div className={shared.actions}>
            <Link to="/result" className={buttonClass("secondary")}>
              {t("top.result.view")}
            </Link>
          </div>
        </section>
      )}

      {!inProgress && (
        <>
          <div className={styles.forms}>
            {FORM_ENTRIES.map(({ mode, to, label, variant }) => (
              <div key={mode} className={styles.form}>
                <Link to={to} className={buttonClass(variant)} aria-describedby={`top-form-${mode}`}>
                  {t(label)}
                </Link>
                <p id={`top-form-${mode}`} className={shared.muted}>
                  {t("top.form.note", {
                    version: t(`form.${mode}.name`),
                    count: formLength(data, mode),
                    maxMinutes: maxFormMinutes(data, mode),
                  })}
                </p>
              </div>
            ))}
          </div>
          <p>{t("top.form.compare")}</p>
          <div className={shared.actions}>
            <Link to="/about" className={shared.textLink}>
              {t("top.about")}
            </Link>
          </div>
        </>
      )}
    </Page>
  );
}
