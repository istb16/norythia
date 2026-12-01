import { useT } from "../../i18n/index.ts";
import { Link } from "../../router/router.tsx";
import styles from "./layout.module.css";

export function Footer() {
  const t = useT();
  return (
    <footer className={styles.footer}>
      <div className={styles.footerInner}>
        <p>{t("disclaimer.main")}</p>
        <nav aria-label={t("footer.label")}>
          <ul className={styles.footerLinks}>
            <li>
              <Link to="/about">{t("footer.about")}</Link>
            </li>
            <li>
              <Link to="/sources">{t("footer.sources")}</Link>
            </li>
            <li>
              <Link to="/privacy">{t("footer.privacy")}</Link>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
