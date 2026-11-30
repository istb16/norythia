import { useMemo } from "react";
import { Page } from "../components/layout/Page.tsx";
import { sensitivity } from "../core/norms/norms.ts";
import { computeResult } from "../core/session/engine.ts";
import { useT, type FormatVars, type MessageKey } from "../i18n/index.ts";
import { Link } from "../router/router.tsx";
import { useAppState } from "./AppState.tsx";
import { formatDecimal, formatScoreBound, formatSeconds } from "./format.ts";
import styles from "./ResultDetailsScreen.module.css";
import shared from "./screen.module.css";

/** The sections about the estimated values, in display order. */
const NORM_SECTIONS = ["what", "chain", "assumptions", "limits", "population", "sensitivity"] as const;

export function ResultDetailsScreen() {
  const t = useT();
  const { data, session } = useAppState();
  const result = useMemo(() => (session ? computeResult(session, data) : null), [session, data]);
  if (!session || !result) return null;
  const timedOutCount = session.responses.filter((r) => r.timedOut).length;

  const norms = data.scale.norms;
  let normVars: FormatVars = {};
  if (norms) {
    const shifted = sensitivity(result, norms);
    normVars = {
      ageMin: norms.population.ageMin,
      ageMax: norms.population.ageMax,
      iqMean: norms.scores.iq.mean,
      iqSd: norms.scores.iq.sd,
      devMean: norms.scores.deviation.mean,
      devSd: norms.scores.deviation.sd,
      usAgeMin: norms.chain.us.ageMin,
      usAgeMax: norms.chain.us.ageMax,
      year: norms.chain.bridge.year,
      allowance: formatDecimal(shifted.allowance),
      ifLower: formatScoreBound(shifted.usMeanLower.iq.value, t),
      ifHigher: formatScoreBound(shifted.usMeanHigher.iq.value, t),
    };
  }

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
      {norms && <p className={shared.notice}>{t("disclaimer.estimate")}</p>}
      {norms &&
        NORM_SECTIONS.map((section) => {
          const heading: MessageKey = `norm.details.${section}.heading`;
          const body: MessageKey = `norm.details.${section}.body`;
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
              <p>{t(body, normVars)}</p>
            </section>
          );
        })}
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
