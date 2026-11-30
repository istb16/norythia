import { LOCALES, useLocale, useT } from "../../i18n/index.ts";
import { Link } from "../../router/router.tsx";
import styles from "./layout.module.css";

export function Header() {
  const t = useT();
  const [locale, setLocale] = useLocale();
  return (
    <header className={styles.header}>
      <div className={styles.bar}>
        <Link to="/" className={styles.home} aria-label={t("header.home")}>
          {t("app.name")}
        </Link>
        <div role="group" aria-label={t("header.locale.label")} className={styles.locale}>
          {LOCALES.map((option) => (
            <button
              key={option}
              type="button"
              className={styles.localeButton}
              aria-pressed={locale === option}
              lang={option}
              onClick={() => setLocale(option)}
            >
              {t(`header.locale.${option}`)}
            </button>
          ))}
        </div>
      </div>
    </header>
  );
}
