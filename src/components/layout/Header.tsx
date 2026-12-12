import { LOCALES, useLocale, useLocaleSwitch, useT } from "../../i18n/index.ts";
import { Link } from "../../router/router.tsx";
import styles from "./layout.module.css";

export type HeaderProps = {
  /** During practice or the test: the wordmark only, so the sitting is not left by accident. */
  readonly sitting?: boolean;
};

export function Header({ sitting = false }: HeaderProps) {
  const t = useT();
  const [locale, setLocale] = useLocale();
  const { pendingLocale, switchFailed } = useLocaleSwitch();
  return (
    <header className={styles.header}>
      <div className={styles.bar}>
        {sitting ? (
          <span className={styles.home}>{t("app.name")}</span>
        ) : (
          <>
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
                  aria-busy={pendingLocale === option ? true : undefined}
                  lang={option}
                  onClick={() => setLocale(option)}
                >
                  {t(`header.locale.${option}`)}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
      {/* Mounted empty when a switch starts loading, so the failure text that may follow is announced. */}
      {(pendingLocale !== null || switchFailed) && (
        <p role="status" className={styles.localeStatus}>
          {switchFailed ? t("header.locale.failed") : ""}
        </p>
      )}
    </header>
  );
}
