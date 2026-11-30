import { Page } from "../components/layout/Page.tsx";
import { useT } from "../i18n/index.ts";
import { Link } from "../router/router.tsx";
import styles from "./NotFoundScreen.module.css";

export function NotFoundScreen() {
  const t = useT();
  return (
    <Page title={t("notFound.title")}>
      <p>{t("notFound.body")}</p>
      <p>
        <Link to="/" className={styles.back}>
          {t("common.backToTop")}
        </Link>
      </p>
    </Page>
  );
}
