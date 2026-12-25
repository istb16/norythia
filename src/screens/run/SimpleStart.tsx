import type { ReactNode } from "react";
import { Page } from "../../components/layout/Page.tsx";
import { Button } from "../../components/ui/Button.tsx";
import { useT, type FormatVars, type MessageKey } from "../../i18n/index.ts";
import shared from "../screen.module.css";
import { TaskArt } from "../top/TopArt.tsx";
import styles from "./SimpleStart.module.css";

export type SimpleStartProps = {
  /** The task's id, for its picture. */
  readonly id: string;
  /** The page's heading: the task's one line in plain words, not its technical name. */
  readonly title: MessageKey;
  /** What to do, in one or two short sentences. */
  readonly what: MessageKey;
  /** The few points to know before starting. */
  readonly points: readonly MessageKey[];
  readonly vars: FormatVars;
  /** An example shown under the sentence, where words are not enough. */
  readonly example?: ReactNode;
  /** Every notice of the task's own start page, folded. */
  readonly details: ReactNode;
  readonly onBegin: () => void;
};

/**
 * A task's start page within the standard mode's run (owner's decision
 * 2026-12-25): the picture, what to do, a few points and one button. The full
 * notices are folded below the button; the task's own start page, outside
 * the run and for the Detailed form, still shows them all.
 */
export function SimpleStart({ id, title, what, points, vars, example, details, onBegin }: SimpleStartProps) {
  const t = useT();
  return (
    <Page title={t(title)}>
      <div className={styles.what} data-simple-start={id}>
        <TaskArt id={id} />
        <p className={shared.lead}>{t(what, vars)}</p>
      </div>
      {example}
      <ul className={shared.list} data-simple-points>
        {points.map((key) => (
          <li key={key}>{t(key, vars)}</li>
        ))}
      </ul>
      <div className={shared.actions}>
        <Button size="large" onClick={onBegin}>
          {t("std.start.begin")}
        </Button>
      </div>
      <details className={styles.details} data-simple-details>
        <summary>{t("std.start.details")}</summary>
        {details}
      </details>
    </Page>
  );
}
