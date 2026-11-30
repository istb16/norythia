import { useT } from "../../i18n/index.ts";
import { Link } from "../../router/router.tsx";
import { DeleteDataButton } from "../ui/DeleteDataButton.tsx";
import styles from "./layout.module.css";

export type FooterProps = {
  /** Clears all saved data; called after confirmation. */
  readonly onDeleteData: () => void;
};

export function Footer({ onDeleteData }: FooterProps) {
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
        <div>
          <DeleteDataButton onDelete={onDeleteData} />
        </div>
      </div>
    </footer>
  );
}
