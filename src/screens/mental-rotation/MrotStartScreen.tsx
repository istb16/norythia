import { useState } from "react";
import { Page } from "../../components/layout/Page.tsx";
import { Button } from "../../components/ui/Button.tsx";
import { recentCompletionOf } from "../../core/battery/store.ts";
import { MENTAL_ROTATION_CORE } from "../../core/mental-rotation/definition.ts";
import { startMrotSession } from "../../core/mental-rotation/engine.ts";
import { experimental, type MrotForm } from "../../core/mental-rotation/schemas.ts";
import { newSeed } from "../../core/session/engine.ts";
import { useT, type MessageKey } from "../../i18n/index.ts";
import { Link, navigate } from "../../router/router.tsx";
import { useTestState } from "../AppState.tsx";
import shared from "../screen.module.css";
import { useStartConsent } from "../StartConsent.tsx";
import { mrotPaths, taskVars } from "./paths.ts";

const NOTICES = [
  "mrot.start.notice.what",
  "mrot.start.notice.vision",
  "mrot.start.notice.blocks",
  "mrot.start.notice.duration",
  "mrot.start.notice.device",
  "mrot.start.notice.clock",
  "start.notice.repeat",
] as const satisfies readonly MessageKey[];

export type MrotStartScreenProps = { readonly form?: MrotForm };

export function MrotStartScreen({ form = "standard" }: MrotStartScreenProps) {
  const t = useT();
  const { data, beginSession } = useTestState(MENTAL_ROTATION_CORE);
  const { ready, covered, field } = useStartConsent(MENTAL_ROTATION_CORE.id, "mrot.start.consent.unaided");
  // Read once: this task finished in this browser within the retake period.
  const [repeat] = useState(() => recentCompletionOf(MENTAL_ROTATION_CORE, Date.now()) !== null);
  const vars = taskVars(data, form);

  function begin() {
    if (!ready) return;
    beginSession(startMrotSession(data.manifest.dataVersion, newSeed(), Date.now(), false, form));
    navigate(mrotPaths.practice, { replace: true });
  }

  return (
    <Page title={t(form === "short" ? "mrot.start.titleShort" : "mrot.start.title")}>
      <p>{t("start.intro")}</p>
      {form === "short" && !covered && (
        <p className={shared.notice} data-form-short>
          {t("task.start.short")}
        </p>
      )}
      {experimental(data.status) && (
        <p className={shared.notice} data-experimental>
          {t("mrot.top.experimental")}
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
      {field}
      <p data-environment>{t("start.environment")}</p>
      <div className={shared.actions}>
        <Button size="large" disabled={!ready} onClick={begin}>
          {t("mrot.start.begin")}
        </Button>
      </div>
    </Page>
  );
}

/** The start of the short form (#18). */
export function MrotStartShortScreen() {
  return <MrotStartScreen form="short" />;
}
