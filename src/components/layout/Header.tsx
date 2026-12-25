import { LOCALES, useLocale, useLocaleSwitch, useT } from "../../i18n/index.ts";
import { Link, useRoute } from "../../router/router.tsx";
import { buttonClass } from "../ui/Button.tsx";
import styles from "./layout.module.css";

export type HeaderProps = {
  /** During practice or the test: the wordmark only, so the sitting is not left by accident. */
  readonly sitting?: boolean;
  /** Leaves out the start button (a task's start page within the run has its own). */
  readonly hideStart?: boolean;
};

export function Header({ sitting = false, hideStart = false }: HeaderProps) {
  const t = useT();
  const [locale, setLocale] = useLocale();
  const { pendingLocale, switchFailed } = useLocaleSwitch();
  const { path } = useRoute();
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
            <div className={styles.headerEnd}>
              {/* The estimated IQ test is the way to take it (#18): its start is on every page outside a sitting, but its own. */}
              {path !== "/combined" && !hideStart && (
                <Link to="/combined" className={`${buttonClass()} ${styles.headerStart}`} data-header-start>
                  {t("std.header.start")}
                </Link>
              )}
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
