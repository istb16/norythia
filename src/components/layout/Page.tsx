import { useRef, type ReactNode } from "react";
import { useFocusAndTitle } from "../../router/router.tsx";
import styles from "./layout.module.css";

export type PageProps = {
  /** The `<h1>` text. */
  readonly title: string;
  /** The page part of `document.title`; defaults to `title`. */
  readonly documentTitle?: string;
  /** Moves focus to the heading again whenever it changes. */
  readonly focusKey?: string | number;
  readonly className?: string;
  readonly children?: ReactNode;
};

/** A screen: the focusable `<h1>` plus content, with the document title kept in sync. */
export function Page({ title, documentTitle, focusKey, className, children }: PageProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useFocusAndTitle(headingRef, documentTitle ?? title, focusKey);
  return (
    <div className={[styles.page, className].filter(Boolean).join(" ")}>
      <h1 ref={headingRef} tabIndex={-1} className={styles.title}>
        {title}
      </h1>
      {children}
    </div>
  );
}
