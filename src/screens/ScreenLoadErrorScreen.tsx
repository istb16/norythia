import { Page } from "../components/layout/Page.tsx";
import { Button } from "../components/ui/Button.tsx";
import { useT } from "../i18n/index.ts";
import { Link } from "../router/router.tsx";
import styles from "./ScreenLoadErrorScreen.module.css";

export type ScreenLoadErrorScreenProps = {
  /** Reloads the page. */
  readonly onReload: () => void;
};

/**
 * Shown when a test's screens could not be loaded (#74). It never touches
 * storage: the saved session and results stay as they are.
 */
export function ScreenLoadErrorScreen({ onReload }: ScreenLoadErrorScreenProps) {
  const t = useT();
  return (
    <Page title={t("screenError.title")}>
      <p>{t("screenError.body")}</p>
      <div className={styles.actions}>
        <Button onClick={onReload}>{t("loadError.retry")}</Button>
        <Link to="/" className={styles.top}>
          {t("screenError.top")}
        </Link>
      </div>
    </Page>
  );
}
