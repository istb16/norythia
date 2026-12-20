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
  /**
   * Content kept with the heading in one block, before the rest: the top
   * page's band holds the heading, the catch and the start (#18).
   */
  readonly lead?: ReactNode;
  /** The class of the block that holds the heading and `lead`; the block is drawn only when `lead` is given. */
  readonly leadClassName?: string;
  readonly children?: ReactNode;
};

/** A screen: the focusable `<h1>` plus content, with the document title kept in sync. */
export function Page({ title, documentTitle, focusKey, scrollTargetRef, fit = false, className, lead, leadClassName, children }: PageProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useFocusAndTitle(headingRef, documentTitle ?? title, focusKey, scrollTargetRef);
  const heading = (
    <h1 ref={headingRef} tabIndex={-1} className={styles.title}>
      {title}
    </h1>
  );
  return (
    <div className={[styles.page, fit ? styles.fitPage : undefined, className].filter(Boolean).join(" ")}>
      {lead === undefined ? (
        heading
      ) : (
        <div className={leadClassName} data-page-lead>
          {heading}
          {lead}
        </div>
      )}
      {children}
    </div>
  );
}
