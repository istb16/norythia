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
  /** The footer's one control during a sitting. */
  readonly footerAction?: ReactNode;
  /** Shown under the header, outside `<main>`. */
  readonly status?: ReactNode;
  /** Shown after the footer. */
  readonly dialog?: ReactNode;
};

/** Skip link, header, `<main>` and footer around every screen. */
export function Shell({ children, sitting = false, footerAction, status, dialog }: ShellProps) {
  const t = useT();
  return (
    <div className={styles.shell}>
      <a href="#main" className={styles.skipLink}>
        {t("app.skipToContent")}
      </a>
      <Header sitting={sitting} />
      {status}
      <main id="main" className={styles.main}>
        {children}
      </main>
      <Footer sitting={sitting} action={footerAction} />
      {dialog}
    </div>
  );
}
