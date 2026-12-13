import { useRef, type ReactNode, type RefObject } from "react";
import { useFocusAndTitle } from "../../router/router.tsx";
import styles from "./layout.module.css";

export type PageProps = {
  /** The `<h1>` text. */
  readonly title: string;
  /** The page part of `document.title`; defaults to `title`. */
  readonly documentTitle?: string;
  /** Moves focus to the heading again whenever it changes. */
  readonly focusKey?: string | number;
  /**
   * Brought into view when `focusKey` changes on the same path, after the
   * heading is focused without scrolling (see `useFocusAndTitle`).
   */
  readonly scrollTargetRef?: RefObject<HTMLElement | null>;
  /**
   * The page fills the height left under the header during a sitting, so
   * the screen can size its figure to it (the matrix test and practice).
   */
  readonly fit?: boolean;
  readonly className?: string;
  readonly children?: ReactNode;
};

/** A screen: the focusable `<h1>` plus content, with the document title kept in sync. */
export function Page({ title, documentTitle, focusKey, scrollTargetRef, fit = false, className, children }: PageProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useFocusAndTitle(headingRef, documentTitle ?? title, focusKey, scrollTargetRef);
  return (
    <div className={[styles.page, fit ? styles.fitPage : undefined, className].filter(Boolean).join(" ")}>
      <h1 ref={headingRef} tabIndex={-1} className={styles.title}>
        {title}
      </h1>
      {children}
    </div>
  );
}
