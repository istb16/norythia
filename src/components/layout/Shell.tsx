import type { ReactNode } from "react";
import { useT } from "../../i18n/index.ts";
import { Footer } from "./Footer.tsx";
import { Header } from "./Header.tsx";
import styles from "./layout.module.css";

export type ShellProps = {
  readonly onDeleteData: () => void;
  readonly children?: ReactNode;
};

/** Skip link, header, `<main>` and footer around every screen. */
export function Shell({ onDeleteData, children }: ShellProps) {
  const t = useT();
  return (
    <div className={styles.shell}>
      <a href="#main" className={styles.skipLink}>
        {t("app.skipToContent")}
      </a>
      <Header />
      <main id="main" className={styles.main}>
        {children}
      </main>
      <Footer onDeleteData={onDeleteData} />
    </div>
  );
}
