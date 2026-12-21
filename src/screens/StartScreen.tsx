import { useState } from "react";
import { Page } from "../components/layout/Page.tsx";
import { Button } from "../components/ui/Button.tsx";
import { Checkbox } from "../components/ui/Checkbox.tsx";
import { formLength, maxFormMinutes, newSeed, startSession, type SessionMode } from "../core/session/engine.ts";
import { recentCompletion } from "../core/session/storage.ts";
import { useT, type MessageKey } from "../i18n/index.ts";
import { Link, navigate } from "../router/router.tsx";
import { useAppState } from "./AppState.tsx";
import shared from "./screen.module.css";
import styles from "./StartScreen.module.css";

const NOTICES = [
  "start.notice.vision",
  "start.notice.screenReader",
  "start.notice.screen",
  "start.notice.duration",
  "start.notice.timing",
  "start.notice.order",
  "start.notice.repeat",
] as const satisfies readonly MessageKey[];

const CONSENTS = ["adult", "unaided"] as const;
type Consent = (typeof CONSENTS)[number];

/** The notices of the version, in order: the short form adds its own after the order. */
function noticesFor(mode: SessionMode): readonly MessageKey[] {
  if (mode === "standard") return NOTICES;
  const at = NOTICES.indexOf("start.notice.order") + 1;
  return [...NOTICES.slice(0, at), "start.notice.short", ...NOTICES.slice(at)];
}

export function StartScreen({ mode = "standard" }: { readonly mode?: SessionMode }) {
  const t = useT();
  const { data, beginSession } = useAppState();
  const [checked, setChecked] = useState<Readonly<Record<Consent, boolean>>>({
    adult: false,
    unaided: false,
  });
  // Read once: a test finished in this browser within the retake period.
  const [repeat] = useState(() => recentCompletion(Date.now()) !== null);
  const ready = CONSENTS.every((c) => checked[c]);
  const count = formLength(data, mode);
  const standardCount = formLength(data, "standard");
  const noticeVars = {
    itemSeconds: data.model.timing.itemSeconds,
    count,
    maxMinutes: maxFormMinutes(data, mode),
    standardCount,
    remaining: standardCount - count,
  };

  function begin() {
    if (!ready) return;
    beginSession(startSession(data, newSeed(), Date.now(), mode));
    navigate("/practice");
  }

  return (
    <Page title={t("start.title")}>
      <p>{t("start.intro")}</p>
      <p>{t("start.version", { version: t(`form.${mode}.name`), count })}</p>
      {repeat && (
        <p className={shared.notice} data-retake-notice>
          {t("start.notice.retake")}
        </p>
      )}
      <ul className={shared.list}>
        {noticesFor(mode).map((key) => (
          <li key={key}>{t(key, noticeVars)}</li>
        ))}
        <li>
          {t("start.notice.local")}
          {t("start.notice.separator")}
          <Link to="/privacy" className={shared.textLink}>
            {t("start.notice.privacyLink")}
          </Link>
        </li>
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
      <p data-environment>{t("start.environment")}</p>
      <div className={shared.actions}>
        <Button size="large" disabled={!ready} onClick={begin}>
          {t("start.begin")}
        </Button>
      </div>
    </Page>
  );
}
