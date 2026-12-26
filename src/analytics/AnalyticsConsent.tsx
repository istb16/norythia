import { useSyncExternalStore } from "react";
import { Button } from "../components/ui/Button.tsx";
import { useSendingText } from "../contribution/texts.ts";
import type { AnalyticsChoice } from "../core/battery/keys.ts";
import { useT } from "../i18n/index.ts";
import { Link } from "../router/router.tsx";
import { analyticsAvailable, analyticsChoice, chooseAnalytics, subscribeAnalytics } from "./analytics.ts";
import styles from "./analytics.module.css";

export function useAnalyticsChoice(): AnalyticsChoice | null {
  return useSyncExternalStore(subscribeAnalytics, analyticsChoice);
}

/**
 * Asks once whether visits may be measured, at the bottom of the window. Both
 * answers look the same and take one press. Not shown during a sitting
 * (`hidden`), so it never covers a task or takes its time.
 */
export function AnalyticsConsent({ hidden }: { readonly hidden: boolean }) {
  const t = useT();
  const sendingText = useSendingText();
  const choice = useAnalyticsChoice();
  if (hidden || choice !== null || !analyticsAvailable()) return null;

  function answer(next: AnalyticsChoice) {
    chooseAnalytics(next);
    // The pressed button goes away with the question.
    document.querySelector<HTMLElement>("#main h1")?.focus({ preventScroll: true });
  }

  return (
    <section className={styles.ask} aria-label={t("analytics.label")} data-analytics-ask>
      <div className={styles.inner}>
        <p>
          {sendingText("analytics.ask")} <Link to="/privacy">{t("analytics.more")}</Link>
        </p>
        <div className={styles.actions}>
          <Button variant="secondary" onClick={() => answer("granted")}>
            {t("analytics.allow")}
          </Button>
          <Button variant="secondary" onClick={() => answer("denied")}>
            {t("analytics.deny")}
          </Button>
        </div>
      </div>
    </section>
  );
}

/** The current answer and the way to change it, for the privacy page. Nothing where nothing is ever measured. */
export function AnalyticsSetting() {
  const t = useT();
  const choice = useAnalyticsChoice();
  if (!analyticsAvailable()) return null;
  const allowed = choice === "granted";
  return (
    <div className={styles.setting} data-analytics-setting>
      <p role="status">{t(allowed ? "analytics.state.on" : "analytics.state.off")}</p>
      <Button variant="secondary" onClick={() => chooseAnalytics(allowed ? "denied" : "granted")}>
        {t(allowed ? "analytics.stop" : "analytics.allow")}
      </Button>
    </div>
  );
}
