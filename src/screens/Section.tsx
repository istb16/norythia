import type { ReactNode } from "react";
import shared from "./screen.module.css";

export type SectionProps = {
  /** The heading's id, which names the section. */
  readonly id: string;
  readonly heading: ReactNode;
  readonly children?: ReactNode;
  /** Markers for the tests and the styles of a page. */
  readonly [data: `data-${string}`]: string | boolean | undefined;
};

/** A titled part of a page: a section named by its level 2 heading. */
export function Section({ id, heading, children, ...data }: SectionProps) {
  return (
    <section className={shared.section} aria-labelledby={id} {...data}>
      <h2 id={id} className={shared.sectionTitle}>
        {heading}
      </h2>
      {children}
    </section>
  );
}
