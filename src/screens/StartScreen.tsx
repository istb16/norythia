import { useState } from "react";
import { Page } from "../components/layout/Page.tsx";
import { Button } from "../components/ui/Button.tsx";
import { formLength, maxFormMinutes, newSeed, startSession, type SessionMode } from "../core/session/engine.ts";
import { recentCompletion } from "../core/session/storage.ts";
import { useT, type MessageKey } from "../i18n/index.ts";
import { Link, navigate } from "../router/router.tsx";
import { useAppState } from "./AppState.tsx";
import shared from "./screen.module.css";
import { useStartConsent } from "./StartConsent.tsx";
import { MATRIX_CORE } from "../core/session/definition.ts";

const NOTICES = [
  "start.notice.vision",
  "start.notice.screenReader",
  "start.notice.screen",
  "start.notice.duration",
  "start.notice.timing",
  "start.notice.order",
  "start.notice.repeat",
] as const satisfies readonly MessageKey[];

/** The notices of the version, in order: the short form adds its own after the order, outside the run. */
function noticesFor(mode: SessionMode, inRun: boolean): readonly MessageKey[] {
  if (mode === "standard" || inRun) return NOTICES;
  const at = NOTICES.indexOf("start.notice.order") + 1;
  return [...NOTICES.slice(0, at), "start.notice.short", ...NOTICES.slice(at)];
}

export function StartScreen({ mode = "standard" }: { readonly mode?: SessionMode }) {
  const t = useT();
  const { data, beginSession } = useAppState();
  const { ready, covered, field } = useStartConsent(MATRIX_CORE.id, "start.consent.unaided");
  // Read once: a test finished in this browser within the retake period.
  const [repeat] = useState(() => recentCompletion(Date.now()) !== null);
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
    navigate("/practice", { replace: true });
  }

  return (
    <Page title={t("start.title")}>
      <p>{t("start.intro")}</p>
      {/* The run's own step is the short form; a Detailed form taken from the composite still names itself. */}
      {!(covered && mode === "short") && <p>{t("start.version", { version: t(`form.${mode}.name`), count })}</p>}
      {repeat && (
        <p className={shared.notice} data-retake-notice>
          {t("start.notice.retake")}
        </p>
      )}
      <ul className={shared.list}>
        {noticesFor(mode, covered).map((key) => (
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
      {field}
      <p data-environment>{t("start.environment")}</p>
      <div className={shared.actions}>
        <Button size="large" disabled={!ready} onClick={begin}>
          {t("start.begin")}
        </Button>
      </div>
    </Page>
  );
}
