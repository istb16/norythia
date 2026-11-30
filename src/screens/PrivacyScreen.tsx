import { useState } from "react";
import { Page } from "../components/layout/Page.tsx";
import { DeleteDataButton } from "../components/ui/DeleteDataButton.tsx";
import { useT } from "../i18n/index.ts";
import { useAppState } from "./AppState.tsx";
import styles from "./PrivacyScreen.module.css";
import shared from "./screen.module.css";

export function PrivacyScreen() {
  const t = useT();
  const { deleteAll } = useAppState();
  const [deleted, setDeleted] = useState(false);

  return (
    <Page title={t("privacy.title")}>
      <section className={shared.section} aria-labelledby="privacy-local">
        <h2 id="privacy-local" className={shared.sectionTitle}>
          {t("privacy.local.heading")}
        </h2>
        <p>{t("privacy.local.body")}</p>
      </section>
      <section className={shared.section} aria-labelledby="privacy-storage">
        <h2 id="privacy-storage" className={shared.sectionTitle}>
          {t("privacy.storage.heading")}
        </h2>
        <p>{t("privacy.storage.body")}</p>
        <p>{t("privacy.expiry.body")}</p>
        <p>{t("privacy.shared.body")}</p>
      </section>
      <section className={shared.section} aria-labelledby="privacy-logs">
        <h2 id="privacy-logs" className={shared.sectionTitle}>
          {t("privacy.logs.heading")}
        </h2>
        <p>{t("privacy.logs.body")}</p>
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
