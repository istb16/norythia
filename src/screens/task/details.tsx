import type { ReactNode } from "react";
import { Page } from "../../components/layout/Page.tsx";
import { buttonClass } from "../../components/ui/Button.tsx";
import type { CorrectedEstimate } from "../../core/irt/correction.ts";
import { useT } from "../../i18n/index.ts";
import { Link } from "../../router/router.tsx";
import { formatTheta, formatThetaBound } from "../format.ts";
import shared from "../screen.module.css";
import { Section } from "../Section.tsx";
import type { ThetaPrefix } from "./thetaResult.ts";

/** The details page of a later task: its sections, then the links to the sources and back to the result. */
export function DetailsPage({ resultPath, children }: { readonly resultPath: string; readonly children: ReactNode }) {
  const t = useT();
  return (
    <Page title={t("details.title")}>
      {children}
      <div className={shared.actions}>
        <Link to="/sources" className={shared.textLink}>
          {t("details.sourcesLink")}
        </Link>
      </div>
      <div className={shared.actions}>
        <Link to={resultPath} className={buttonClass("secondary")}>
          {t("details.back")}
        </Link>
      </div>
    </Page>
  );
}

export type ThetaSectionProps = {
  readonly prefix: ThetaPrefix;
  readonly corrected: CorrectedEstimate;
  /** The estimate before the correction. */
  readonly eap: number;
  readonly outside: boolean;
};

/** What the θ is, with its corrected value, interval and the estimate before the correction. */
export function ThetaSection({ prefix, corrected, eap, outside }: ThetaSectionProps) {
  const t = useT();
  return (
    <Section id={`${prefix}-details-theta`} heading={t("details.theta.heading")}>
      <p>{t(`${prefix}.details.theta.body`)}</p>
      <p data-theta-values>
        {t(outside ? "details.theta.values.outside" : "details.theta.values", {
          theta: formatThetaBound(corrected.theta, t),
          lo: formatThetaBound(corrected.lo, t),
          hi: formatThetaBound(corrected.hi, t),
          eap: formatTheta(eap),
        })}
      </p>
    </Section>
  );
}

export type IntervalSectionProps<N extends string> = {
  readonly prefix: ThetaPrefix | "scode";
  /** How the interval is made. */
  readonly body: ReactNode;
  /** The flags that are set, and the text of each with its values. */
  readonly notes: readonly N[];
  readonly noteText: (note: N) => string;
};

/** How the interval is made, and why it is a guide only when a flag is set. */
export function IntervalSection<N extends string>({ prefix, body, notes, noteText }: IntervalSectionProps<N>) {
  const t = useT();
  return (
    <Section id={`${prefix}-details-interval`} heading={t("details.interval.heading")}>
      {body}
      {notes.map((note) => (
        <p key={note} data-interval-note={note}>
          {noteText(note)}
        </p>
      ))}
    </Section>
  );
}

export type ExperimentalSectionProps<C> = {
  readonly prefix: ThetaPrefix | "scode";
  readonly conditions: readonly C[];
  readonly conditionText: (condition: C) => string;
};

/** Why the task is experimental: the acceptance conditions it missed. Nothing when it met them all. */
export function ExperimentalSection<C extends { readonly id: string; readonly met: boolean }>({ prefix, conditions, conditionText }: ExperimentalSectionProps<C>) {
  const t = useT();
  const missed = conditions.filter((c) => !c.met);
  if (missed.length === 0) return null;
  return (
    <Section id={`${prefix}-details-experimental`} heading={t(`${prefix}.details.experimental.heading`)} data-experimental>
      <p>{t(`${prefix}.details.experimental.body`)}</p>
      <ul className={shared.list}>
        {missed.map((c) => (
          <li key={c.id} data-missed={c.id}>
            {conditionText(c)}
          </li>
        ))}
      </ul>
    </Section>
  );
}

/** What is known of the reference group (the children), and that the value is not comparable with the other tasks'. */
export function NormSection({ prefix, children }: { readonly prefix: ThetaPrefix | "scode"; readonly children: ReactNode }) {
  const t = useT();
  return (
    <Section id={`${prefix}-details-norm`} heading={t(`${prefix}.details.norm.heading`)} data-norms>
      <p>{children}</p>
      <p data-not-comparable>{t(`${prefix}.details.notComparable`)}</p>
    </Section>
  );
}
