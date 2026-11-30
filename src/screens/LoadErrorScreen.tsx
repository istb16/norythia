import { Page } from "../components/layout/Page.tsx";
import { Button } from "../components/ui/Button.tsx";
import { useT } from "../i18n/index.ts";
import styles from "./LoadErrorScreen.module.css";

export type LoadErrorScreenProps = {
  /** Defaults to reloading the page. */
  readonly onRetry?: () => void;
};

export function LoadErrorScreen({ onRetry = () => window.location.reload() }: LoadErrorScreenProps) {
  const t = useT();
  return (
    <Page title={t("loadError.title")}>
      <p>{t("loadError.body")}</p>
      <div className={styles.actions}>
        <Button onClick={onRetry}>{t("loadError.retry")}</Button>
      </div>
    </Page>
  );
}
