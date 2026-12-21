import { useState, type ReactNode } from "react";
import { Checkbox } from "../components/ui/Checkbox.tsx";
import { consentCovers } from "../core/battery/run.ts";
import { useT, type MessageKey } from "../i18n/index.ts";
import { useRun } from "./AppState.tsx";
import shared from "./screen.module.css";
import styles from "./StartScreen.module.css";

const CONSENTS = ["adult", "unaided"] as const;
type Consent = (typeof CONSENTS)[number];

export type StartConsent = {
  /** True when the start may proceed: both checks given here, or given once for the run. */
  readonly ready: boolean;
  /** True when the run's checks, given before its first task, cover this start while the run is open (owner's decision 2026-12-21). */
  readonly covered: boolean;
  /** The two checks, or the line that recalls the run's. */
  readonly field: ReactNode;
};

/**
 * A start page's two checks: 18 or older, and working unaided in the test's
 * own words. Within the standard mode's run they were given once before its
 * first task, so the page recalls them instead of asking again.
 */
export function useStartConsent(id: string, unaided: MessageKey): StartConsent {
  const t = useT();
  const { run } = useRun();
  const [checked, setChecked] = useState<Readonly<Record<Consent, boolean>>>({ adult: false, unaided: false });
  // The time the page opened: the run is open or not for the whole visit to this start page.
  const [openedAt] = useState(() => Date.now());
  const covered = consentCovers(run, id, openedAt);
  const ready = covered || CONSENTS.every((c) => checked[c]);
  const labels: Readonly<Record<Consent, MessageKey>> = { adult: "start.consent.adult", unaided };
  const field = covered ? (
    <p className={shared.notice} data-consent-covered>
      {t("std.consent.covered")}
    </p>
  ) : (
    <fieldset className={styles.consent}>
      <legend className={styles.legend}>{t("start.consent.legend")}</legend>
      {CONSENTS.map((c) => (
        <Checkbox
          key={c}
          name={c}
          label={t(labels[c])}
          checked={checked[c]}
          onChange={(value) => setChecked((prev) => ({ ...prev, [c]: value }))}
        />
      ))}
    </fieldset>
  );
  return { ready, covered, field };
}
