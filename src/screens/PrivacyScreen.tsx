import { useState } from "react";
import { AnalyticsSetting } from "../analytics/AnalyticsConsent.tsx";
import { Page } from "../components/layout/Page.tsx";
import { DeleteDataButton } from "../components/ui/DeleteDataButton.tsx";
import { RESULT_DAYS, RETAKE_DAYS, SESSION_TTL_MS } from "../config.ts";
import { ContributionPrivacy } from "../contribution/ContributionPrivacy.tsx";
import { useSendingText } from "../contribution/texts.ts";
import { useT } from "../i18n/index.ts";
import { useAppState } from "./AppState.tsx";
import styles from "./PrivacyScreen.module.css";
import shared from "./screen.module.css";

const MS_PER_HOUR = 3_600_000;

export function PrivacyScreen() {
  const t = useT();
  const sendingText = useSendingText();
  const { deleteAll } = useAppState();
  const [deleted, setDeleted] = useState(false);

  return (
    <Page title={t("privacy.title")}>
      <section className={shared.section} aria-labelledby="privacy-local">
        <h2 id="privacy-local" className={shared.sectionTitle}>
          {t("privacy.local.heading")}
        </h2>
        <p>{sendingText("privacy.local.body")}</p>
      </section>
      <section className={shared.section} aria-labelledby="privacy-storage">
        <h2 id="privacy-storage" className={shared.sectionTitle}>
          {t("privacy.storage.heading")}
        </h2>
        <p>
          {t("privacy.storage.body", {
            sessionHours: SESSION_TTL_MS / MS_PER_HOUR,
            resultDays: RESULT_DAYS,
          })}
        </p>
        <p data-retake-record>{t("privacy.storage.retake", { retakeDays: RETAKE_DAYS })}</p>
      </section>
      <ContributionPrivacy />
      <section className={shared.section} aria-labelledby="privacy-logs">
        <h2 id="privacy-logs" className={shared.sectionTitle}>
          {t("privacy.logs.heading")}
        </h2>
        <p>{t("privacy.logs.body")}</p>
      </section>
      <section className={shared.section} aria-labelledby="privacy-analytics">
        <h2 id="privacy-analytics" className={shared.sectionTitle}>
          {t("privacy.analytics.heading")}
        </h2>
        <p>{t("privacy.analytics.body")}</p>
        <p>{t("privacy.analytics.never")}</p>
        <p>{t("privacy.analytics.cookies")}</p>
        <p>
          <a href="https://policies.google.com/technologies/partner-sites">{t("privacy.analytics.google")}</a>
        </p>
        <AnalyticsSetting />
      </section>
      <section className={shared.section} aria-labelledby="privacy-terms">
        <h2 id="privacy-terms" className={shared.sectionTitle}>
          {t("privacy.terms.heading")}
        </h2>
        <p>{t("privacy.terms.body")}</p>
      </section>
      <section className={styles.delete} aria-labelledby="privacy-delete">
        <h2 id="privacy-delete" className={shared.sectionTitle}>
          {t("privacy.delete.heading")}
        </h2>
        <p>{t("privacy.delete.body")}</p>
        <div className={shared.actions}>
          <DeleteDataButton
            onDelete={() => {
              deleteAll();
              setDeleted(true);
            }}
          />
        </div>
        <p role="status">{deleted ? t("common.deleted") : ""}</p>
      </section>
    </Page>
  );
}
