import { RUN_PATH, SIMPLE_PATH } from "../../core/battery/run.ts";
import { LOCALES, useLocale, useLocaleSwitch, useT } from "../../i18n/index.ts";
import { Link, useRoute } from "../../router/router.tsx";
import { buttonClass } from "../ui/Button.tsx";
import styles from "./layout.module.css";

/** The pages with their own start: the top page, where the mode is chosen, and each mode's page. */
const OWN_START: readonly string[] = ["/", RUN_PATH, SIMPLE_PATH];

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
              {/* The start leads to the top page, where the mode is chosen or the run goes on (owner's decision 2026-12-25). */}
              {!OWN_START.includes(path) && !hideStart && (
                <Link to="/" className={`${buttonClass()} ${styles.headerStart}`} data-header-start>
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
