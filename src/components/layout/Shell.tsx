import type { ReactNode } from "react";
import { useT } from "../../i18n/index.ts";
import { Footer } from "./Footer.tsx";
import { Header } from "./Header.tsx";
import styles from "./layout.module.css";

export type ShellProps = {
  readonly children?: ReactNode;
  /**
   * During practice or the test: the header shows the wordmark without a link
   * and no language switch, and the footer `footerAction` in place of its links.
   */
  readonly sitting?: boolean;
  /** On a page of the standard mode's own way through, whose own button starts the next step: no start in the header. */
  readonly hideStart?: boolean;
  /** The footer's one control during a sitting. */
  readonly footerAction?: ReactNode;
  /** Shown under the header, outside `<main>`. */
  readonly status?: ReactNode;
  /** Shown after the footer. */
  readonly dialog?: ReactNode;
};

/**
 * Skip link, header, `<main>` and footer around every screen. During a
 * sitting the header and `<main>` share a wrapper, which takes the viewport's
 * height when the page fits itself to it (`Page`'s `fit`); the footer follows
 * below the fold. Outside a sitting the markup has no wrapper.
 */
export function Shell({ children, sitting = false, hideStart = false, footerAction, status, dialog }: ShellProps) {
  const t = useT();
  const body = (
    <>
      <Header sitting={sitting} hideStart={hideStart} />
      {status}
      <main id="main" className={styles.main}>
        {children}
      </main>
    </>
  );
  return (
    <div className={styles.shell}>
      <a href="#main" className={styles.skipLink}>
        {t("app.skipToContent")}
      </a>
      {sitting ? <div className={styles.sitting}>{body}</div> : body}
      <Footer sitting={sitting} action={footerAction} />
      {dialog}
    </div>
  );
}
