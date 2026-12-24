import { useState } from "react";
import { forgetAnalytics } from "../analytics/analytics.ts";
import { Page } from "../components/layout/Page.tsx";
import { Button } from "../components/ui/Button.tsx";
import { DeleteDataButton } from "../components/ui/DeleteDataButton.tsx";
import { clearAll } from "../core/session/storage.ts";
import { useT } from "../i18n/index.ts";
import styles from "./LoadErrorScreen.module.css";

export type LoadErrorScreenProps = {
  /** Defaults to reloading the page. */
  readonly onRetry?: () => void;
  /**
   * Defaults to removing every saved key. This screen is shown outside the app state,
   * so there is no session in memory to clear.
   */
  readonly onDelete?: () => void;
};

function deleteSaved(): void {
  clearAll();
  forgetAnalytics();
}

export function LoadErrorScreen({ onRetry = () => window.location.reload(), onDelete = deleteSaved }: LoadErrorScreenProps) {
  const t = useT();
  const [deleted, setDeleted] = useState(false);
  return (
    <Page title={t("loadError.title")}>
      <p>{t("loadError.body")}</p>
      <div className={styles.actions}>
        <Button onClick={onRetry}>{t("loadError.retry")}</Button>
        <DeleteDataButton
          onDelete={() => {
            onDelete();
            setDeleted(true);
          }}
        />
      </div>
      <p role="status">{deleted ? t("common.deleted") : ""}</p>
    </Page>
  );
}
