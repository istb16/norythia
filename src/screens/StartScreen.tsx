import { useState } from "react";
import { Page } from "../components/layout/Page.tsx";
import { Button } from "../components/ui/Button.tsx";
import { useSendingText } from "../contribution/texts.ts";
import { formLength, maxFormMinutes, newSeed, startSession, type SessionMode } from "../core/session/engine.ts";
import { recentCompletion } from "../core/session/storage.ts";
import { useT, type MessageKey } from "../i18n/index.ts";
import { Link, navigate } from "../router/router.tsx";
import { useAppState } from "./AppState.tsx";
import { SimpleStart } from "./run/SimpleStart.tsx";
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

/** The points of the short page within the standard mode's run. */
const POINTS = ["std.start.matrix.time", "std.start.matrix.back"] as const satisfies readonly MessageKey[];

/** The notices of the version, in order: the short form adds its own after the order, outside the run's short page. */
function noticesFor(mode: SessionMode, inRun: boolean): readonly MessageKey[] {
  if (mode === "standard" || inRun) return NOTICES;
  const at = NOTICES.indexOf("start.notice.order") + 1;
  return [...NOTICES.slice(0, at), "start.notice.short", ...NOTICES.slice(at)];
}

export function StartScreen({ mode = "standard" }: { readonly mode?: SessionMode }) {
  const t = useT();
  const sendingText = useSendingText();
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

  const notices = (
    <>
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
  if (covered && mode === "short") {
    return (
      <SimpleStart
        id={MATRIX_CORE.id}
        title="std.task.matrix"
        what="std.start.matrix.what"
        points={POINTS}
        vars={noticeVars}
        details={notices}
        onBegin={begin}
      />
    );
  }

  return (
    <Page title={t("start.title")}>
      <p>{t("start.intro")}</p>
      <p>{t("start.version", { version: t(`form.${mode}.name`), count })}</p>
      {notices}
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
