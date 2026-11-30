import { Page } from "../components/layout/Page.tsx";
import { useT, type MessageKey } from "../i18n/index.ts";
import { Link } from "../router/router.tsx";
import styles from "./AboutScreen.module.css";
import shared from "./screen.module.css";

const SECTIONS = ["what", "how", "limits"] as const;

export function AboutScreen() {
  const t = useT();
  return (
    <Page title={t("about.title")}>
      {SECTIONS.map((section) => {
        const heading: MessageKey = `about.${section}.heading`;
        const body: MessageKey = `about.${section}.body`;
        return (
          <section key={section} className={shared.section} aria-labelledby={`about-${section}`}>
            <h2 id={`about-${section}`} className={shared.sectionTitle}>
              {t(heading)}
            </h2>
            <p>{t(body)}</p>
          </section>
        );
      })}
      <p className={styles.more}>
        <Link to="/sources" className={shared.textLink}>
          {t("about.sourcesLink")}
        </Link>
      </p>
    </Page>
  );
}
