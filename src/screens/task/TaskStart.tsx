import { useState, type ReactNode } from "react";
import { Page } from "../../components/layout/Page.tsx";
import { Button } from "../../components/ui/Button.tsx";
import { useSendingText } from "../../contribution/texts.ts";
import { recentCompletionOf } from "../../core/battery/store.ts";
import type { AnyTestCore } from "../../core/battery/types.ts";
import { useT, type FormatVars, type MessageKey } from "../../i18n/index.ts";
import { Link } from "../../router/router.tsx";
import { SimpleStart, type SimpleStartProps } from "../run/SimpleStart.tsx";
import shared from "../screen.module.css";
import { useStartConsent } from "../StartConsent.tsx";

export type TaskStartProps = {
  readonly core: AnyTestCore;
  readonly prefix: "sspan" | "mrot" | "scode" | "vocab";
  /** The page's heading, which names the form. */
  readonly title: MessageKey;
  /** Every notice of the task, in order. */
  readonly notices: readonly MessageKey[];
  /** The short page within the standard mode's run; the Detailed form has none. */
  readonly simple: Pick<SimpleStartProps, "title" | "what" | "points"> | null;
  /** True for the short form of a task that has two: the page says so. */
  readonly shortForm?: boolean;
  readonly vars: FormatVars;
  readonly experimental: boolean;
  /** An example shown before the notices. */
  readonly example?: ReactNode;
  /** Creates the session and goes to the practice; called only once the checks are given. */
  readonly onBegin: () => void;
};

/** The start page of a later task: its notices, the two checks and the start button, or the short page within the run. */
export function TaskStart({ core, prefix, title, notices, simple, shortForm = false, vars, experimental, example, onBegin }: TaskStartProps) {
  const t = useT();
  const sendingText = useSendingText();
  const { ready, covered, field } = useStartConsent(core.id, `${prefix}.start.consent.unaided`);
  // Read once: this task finished in this browser within the retake period.
  const [repeat] = useState(() => recentCompletionOf(core, Date.now()) !== null);

  function begin() {
    if (ready) onBegin();
  }

  const details = (
    <>
      {experimental && (
        <p className={shared.notice} data-experimental>
          {t(`${prefix}.top.experimental`)}
        </p>
      )}
      {repeat && (
        <p className={shared.notice} data-retake-notice>
          {t("start.notice.retake")}
        </p>
      )}
      <ul className={shared.list}>
        {notices.map((key) => (
          <li key={key} data-notice={key}>
            {t(key, vars)}
          </li>
        ))}
        <li>
          {sendingText("start.notice.local")}
          {t("start.notice.separator")}
          <Link to="/privacy" className={shared.textLink}>
            {t("start.notice.privacyLink")}
          </Link>
        </li>
      </ul>
    </>
  );

  // Within the run, the short page: the notices are one press away.
  if (covered && simple) {
    return <SimpleStart id={core.id} {...simple} vars={vars} example={example} details={details} onBegin={begin} />;
  }

  return (
    <Page title={t(title)}>
      <p>{t("start.intro")}</p>
      {shortForm && (
        <p className={shared.notice} data-form-short>
          {t("task.start.short")}
        </p>
      )}
      {example}
      {details}
      {field}
      <p data-environment>{t("start.environment")}</p>
      <div className={shared.actions}>
        <Button size="large" disabled={!ready} onClick={begin}>
          {t(`${prefix}.start.begin`)}
        </Button>
      </div>
    </Page>
  );
}
