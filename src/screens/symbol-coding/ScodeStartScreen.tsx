import { useState } from "react";
import { Page } from "../../components/layout/Page.tsx";
import { Button } from "../../components/ui/Button.tsx";
import { recentCompletionOf } from "../../core/battery/store.ts";
import { newSeed } from "../../core/session/engine.ts";
import { SYMBOL_CODING_CORE } from "../../core/symbol-coding/definition.ts";
import { startScodeSession } from "../../core/symbol-coding/engine.ts";
import { experimental } from "../../core/symbol-coding/schemas.ts";
import { useT, type MessageKey } from "../../i18n/index.ts";
import { Link, navigate } from "../../router/router.tsx";
import { useTestState } from "../AppState.tsx";
import { SimpleStart } from "../run/SimpleStart.tsx";
import shared from "../screen.module.css";
import { useStartConsent } from "../StartConsent.tsx";
import { scodePaths, taskVars } from "./paths.ts";

const NOTICES = [
  "scode.start.notice.what",
  "scode.start.notice.time",
  "scode.start.notice.duration",
  "scode.start.notice.device",
  "scode.start.notice.halfWidth",
  "scode.start.notice.vision",
  "scode.start.notice.clock",
  "start.notice.repeat",
] as const satisfies readonly MessageKey[];

/** The points of the short page within the standard mode's run. */
const POINTS = ["std.start.scode.time", "std.start.scode.keyboard", "std.start.clock"] as const satisfies readonly MessageKey[];

export function ScodeStartScreen() {
  const t = useT();
  const { data, beginSession } = useTestState(SYMBOL_CODING_CORE);
  const { ready, covered, field } = useStartConsent(SYMBOL_CODING_CORE.id, "scode.start.consent.unaided");
  // Read once: this task finished in this browser within the retake period.
  const [repeat] = useState(() => recentCompletionOf(SYMBOL_CODING_CORE, Date.now()) !== null);
  const vars = taskVars(data);

  function begin() {
    if (!ready) return;
    beginSession(startScodeSession(data.manifest.dataVersion, newSeed(), Date.now()));
    navigate(scodePaths.practice, { replace: true });
  }

  const notices = (
    <>
      {experimental(data.status) && (
        <p className={shared.notice} data-experimental>
          {t("scode.top.experimental")}
        </p>
      )}
      {repeat && (
        <p className={shared.notice} data-retake-notice>
          {t("start.notice.retake")}
        </p>
      )}
      <ul className={shared.list}>
        {NOTICES.map((key) => (
          <li key={key} data-notice={key}>
            {t(key, vars)}
          </li>
        ))}
        <li>
          {t("start.notice.local")}
          {t("start.notice.separator")}
          <Link to="/privacy" className={shared.textLink}>
            {t("start.notice.privacyLink")}
          </Link>
        </li>
      </ul>
    </>
  );

  // Within the run, the short page: the notices are one press away.
  if (covered) {
    return (
      <SimpleStart
        id={SYMBOL_CODING_CORE.id}
        title="std.task.symbolCoding"
        what="std.start.scode.what"
        points={POINTS}
        vars={vars}
        details={notices}
        onBegin={begin}
      />
    );
  }

  return (
    <Page title={t("scode.start.title")}>
      <p>{t("start.intro")}</p>
      {notices}
      {field}
      <p data-environment>{t("start.environment")}</p>
      <div className={shared.actions}>
        <Button size="large" disabled={!ready} onClick={begin}>
          {t("scode.start.begin")}
        </Button>
      </div>
    </Page>
  );
}
