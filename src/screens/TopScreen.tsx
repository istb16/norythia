import { Page } from "../components/layout/Page.tsx";
import { Button, buttonClass } from "../components/ui/Button.tsx";
import { useT } from "../i18n/index.ts";
import { Link, navigate } from "../router/router.tsx";
import { useAppState } from "./AppState.tsx";
import shared from "./screen.module.css";
import styles from "./TopScreen.module.css";

export function TopScreen() {
  const t = useT();
  const { data, session, discardSession, sessionDiscarded } = useAppState();
  const inProgress = session?.status === "in-progress";
  const finished = session?.status === "finished";

  return (
    <Page title={t("top.title")} documentTitle={t("app.tagline")}>
      <p className={styles.catch}>{t("top.catch")}</p>
      <p>{t("top.intro")}</p>
      {data.scale.norms && (
        <p data-norm-note>
          {t("norm.top.note")}{" "}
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
        <div className={shared.actions}>
          <Link to="/start" className={buttonClass()}>
            {t("top.start")}
          </Link>
          <Link to="/about" className={shared.textLink}>
            {t("top.about")}
          </Link>
        </div>
      )}
    </Page>
  );
}
