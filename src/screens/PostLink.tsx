import { useAnalyticsChoice } from "../analytics/AnalyticsConsent.tsx";
import { buildIntentUrl } from "../core/share/share.ts";
import { useT } from "../i18n/index.ts";
import styles from "./ResultScreen.module.css";

/**
 * Opens X with the post text in a new tab. While visits are measured it is a
 * button, not a link: the address holds the text with the result, and the
 * measurement records the address of every outbound link that is followed.
 */
export function PostLink({ text, disabled }: { readonly text: string; readonly disabled: boolean }) {
  const t = useT();
  const measured = useAnalyticsChoice() === "granted";
  if (disabled) {
    return (
      <button type="button" className={styles.shareLink} disabled>
        {t("result.share.open")}
      </button>
    );
  }
  const label = (
    <>
      {t("result.share.open")}
      <span className={styles.visuallyHidden}> {t("common.newTab")}</span>
    </>
  );
  if (measured) {
    return (
      <button
        type="button"
        className={styles.shareLink}
        onClick={() => window.open(buildIntentUrl(text), "_blank", "noopener,noreferrer")}
      >
        {label}
      </button>
    );
  }
  return (
    <a className={styles.shareLink} href={buildIntentUrl(text)} target="_blank" rel="noopener noreferrer">
      {label}
    </a>
  );
}
