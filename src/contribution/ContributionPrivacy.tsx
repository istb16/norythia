import { useId, useState } from "react";
import { CONTRIBUTION_EXTRA_ITEMS, CONTRIBUTION_YEARS } from "../config.ts";
import type { DeleteOutcome } from "../core/contribution/client.ts";
import { readNumber, showNumber } from "../core/contribution/record.ts";
import { useT, type MessageKey } from "../i18n/index.ts";
import shared from "../screens/screen.module.css";
import { contributionAvailable, useContributionRecord } from "./contribution.ts";
import styles from "./contribution.module.css";
import { DeleteContribution } from "./DeleteContribution.tsx";

const OUTCOMES = {
  deleted: "contribute.delete.done",
  missing: "contribute.delete.missing",
  failed: "contribute.delete.failed",
} as const satisfies Record<DeleteOutcome, MessageKey>;

/** The privacy page's part about contributed answers, with their deletion. Nothing where they cannot be contributed. */
export function ContributionPrivacy() {
  const t = useT();
  const { numbers } = useContributionRecord();
  const [text, setText] = useState("");
  const [outcome, setOutcome] = useState<DeleteOutcome | null>(null);
  const inputId = useId();
  if (!contributionAvailable()) return null;
  const vars = { count: CONTRIBUTION_EXTRA_ITEMS, years: CONTRIBUTION_YEARS };
  return (
    <section className={shared.section} aria-labelledby="privacy-contribution" data-contribution-privacy>
      <h2 id="privacy-contribution" className={shared.sectionTitle}>
        {t("contribute.privacy.heading")}
      </h2>
      <p>{t("contribute.privacy.body")}</p>
      <ul className={shared.list}>
        <li>{t("contribute.info.sent")}</li>
        <li>{t("contribute.info.notSent")}</li>
        <li>{t("contribute.info.use")}</li>
        <li>{t("contribute.info.store")}</li>
        <li>{t("contribute.info.keep", vars)}</li>
        <li>{t("contribute.info.delete")}</li>
      </ul>
      {numbers.length > 0 && (
        <ul className={styles.numbers}>
          {numbers.map(({ number, month }) => (
            <li key={number} className={shared.actions}>
              <span>
                {month} <span className={styles.number}>{showNumber(number)}</span>
              </span>
              <DeleteContribution number={number} onOutcome={setOutcome} />
            </li>
          ))}
        </ul>
      )}
      <div className={styles.field}>
        <label htmlFor={inputId}>{t("contribute.privacy.input")}</label>
        <div className={shared.actions}>
          <input
            id={inputId}
            className={styles.control}
            value={text}
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => setText(event.currentTarget.value)}
          />
          <DeleteContribution number={readNumber(text)} onOutcome={setOutcome} />
        </div>
      </div>
      <p role="status">{outcome === null ? "" : t(OUTCOMES[outcome])}</p>
    </section>
  );
}
