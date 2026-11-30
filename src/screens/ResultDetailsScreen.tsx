import { useMemo } from "react";
import { Page } from "../components/layout/Page.tsx";
import { computeResult } from "../core/session/engine.ts";
import { useT } from "../i18n/index.ts";
import { Link } from "../router/router.tsx";
import { useAppState } from "./AppState.tsx";
import { formatSeconds } from "./format.ts";
import styles from "./ResultDetailsScreen.module.css";
import shared from "./screen.module.css";

export function ResultDetailsScreen() {
  const t = useT();
  const { data, session } = useAppState();
  const result = useMemo(() => (session ? computeResult(session, data) : null), [session, data]);
  if (!session || !result) return null;
  const timedOutCount = session.responses.filter((r) => r.timedOut).length;

  return (
    <Page title={t("details.title")}>
      <section className={shared.section} aria-labelledby="details-theta">
        <h2 id="details-theta" className={shared.sectionTitle}>
          {t("details.theta.heading")}
        </h2>
        <p>{t("details.theta.body")}</p>
      </section>
      <section className={shared.section} aria-labelledby="details-interval">
        <h2 id="details-interval" className={shared.sectionTitle}>
          {t("details.interval.heading")}
        </h2>
        <p>{t("details.interval.body")}</p>
      </section>
      <section className={shared.section} aria-labelledby="details-reference">
        <h2 id="details-reference" className={shared.sectionTitle}>
          {t("details.reference.heading")}
        </h2>
        <p>{t("details.reference.body")}</p>
      </section>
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
        <Link to="/result" className={shared.textLink}>
          {t("details.back")}
        </Link>
      </div>
    </Page>
  );
}
