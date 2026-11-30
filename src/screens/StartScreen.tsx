import { useState } from "react";
import { Page } from "../components/layout/Page.tsx";
import { Button } from "../components/ui/Button.tsx";
import { Checkbox } from "../components/ui/Checkbox.tsx";
import { formLength, maxFormMinutes, newSeed, startSession } from "../core/session/engine.ts";
import { useT, type MessageKey } from "../i18n/index.ts";
import { navigate } from "../router/router.tsx";
import { useAppState } from "./AppState.tsx";
import shared from "./screen.module.css";
import styles from "./StartScreen.module.css";

const NOTICES = [
  "start.notice.vision",
  "start.notice.screenReader",
  "start.notice.duration",
  "start.notice.timing",
  "start.notice.order",
  "start.notice.retention",
  "start.notice.logs",
] as const satisfies readonly MessageKey[];

const CONSENTS = ["adult", "environment", "local"] as const;
type Consent = (typeof CONSENTS)[number];

export function StartScreen() {
  const t = useT();
  const { data, beginSession } = useAppState();
  const [checked, setChecked] = useState<Readonly<Record<Consent, boolean>>>({
    adult: false,
    environment: false,
    local: false,
  });
  const ready = CONSENTS.every((c) => checked[c]);
  const noticeVars = {
    itemSeconds: data.model.timing.itemSeconds,
    count: formLength(data),
    maxMinutes: maxFormMinutes(data),
  };

  function begin() {
    if (!ready) return;
    beginSession(startSession(data, newSeed(), Date.now()));
    navigate("/practice");
  }

  return (
    <Page title={t("start.title")}>
      <p>{t("start.intro")}</p>
      <ul className={shared.list}>
        {NOTICES.map((key) => (
          <li key={key}>{t(key, noticeVars)}</li>
        ))}
      </ul>
      <fieldset className={styles.consent}>
        <legend className={styles.legend}>{t("start.consent.legend")}</legend>
        {CONSENTS.map((c) => {
          const label: MessageKey = `start.consent.${c}`;
          return (
            <Checkbox
              key={c}
              name={c}
              label={t(label)}
              checked={checked[c]}
              onChange={(value) => setChecked((prev) => ({ ...prev, [c]: value }))}
            />
          );
        })}
      </fieldset>
      <div className={shared.actions}>
        <Button disabled={!ready} onClick={begin}>
          {t("start.begin")}
        </Button>
      </div>
    </Page>
  );
}
