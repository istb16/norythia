import { Page } from "../components/layout/Page.tsx";
import { buttonClass } from "../components/ui/Button.tsx";
import { DeleteDataButton } from "../components/ui/DeleteDataButton.tsx";
import { useT } from "../i18n/index.ts";
import { Link, navigate } from "../router/router.tsx";
import { useAppState } from "./AppState.tsx";
import styles from "./CompleteScreen.module.css";
import shared from "./screen.module.css";

export function CompleteScreen() {
  const t = useT();
  const { deleteAll } = useAppState();
  return (
    <Page title={t("complete.title")}>
      <p>{t("complete.body")}</p>
      <div className={shared.actions}>
        <Link to="/result" className={buttonClass()}>
          {t("complete.viewResult")}
        </Link>
      </div>
      <section className={styles.shared} aria-labelledby="complete-shared">
        <h2 id="complete-shared" className={shared.sectionTitle}>
          {t("complete.shared.heading")}
        </h2>
        <p>{t("complete.shared.body")}</p>
        <div className={shared.actions}>
          <DeleteDataButton
            label="complete.shared.delete"
            onDelete={() => {
              deleteAll();
              navigate("/");
            }}
          />
        </div>
      </section>
    </Page>
  );
}
