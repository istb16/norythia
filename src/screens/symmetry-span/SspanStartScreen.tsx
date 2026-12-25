import { useState } from "react";
import { Page } from "../../components/layout/Page.tsx";
import { Button } from "../../components/ui/Button.tsx";
import { recentCompletionOf } from "../../core/battery/store.ts";
import { newSeed } from "../../core/session/engine.ts";
import { SYMMETRY_SPAN_CORE } from "../../core/symmetry-span/definition.ts";
import { startSspanSession } from "../../core/symmetry-span/engine.ts";
import { experimental, type SspanForm } from "../../core/symmetry-span/schemas.ts";
import { useT, type MessageKey } from "../../i18n/index.ts";
import { Link, navigate } from "../../router/router.tsx";
import { useTestState } from "../AppState.tsx";
import { SimpleStart } from "../run/SimpleStart.tsx";
import shared from "../screen.module.css";
import { useStartConsent } from "../StartConsent.tsx";
import { sspanPaths, taskVars } from "./paths.ts";

const NOTICES = [
  "sspan.start.notice.what",
  "sspan.start.notice.vision",
  "start.notice.screen",
  "sspan.start.notice.trials",
  "sspan.start.notice.duration",
  "sspan.start.notice.deadline",
  "sspan.start.notice.restart",
  "start.notice.repeat",
] as const satisfies readonly MessageKey[];

/** The points of the short page within the standard mode's run. */
const POINTS = ["std.start.sspan.practice", "std.start.sspan.leave"] as const satisfies readonly MessageKey[];

export type SspanStartScreenProps = { readonly form?: SspanForm };

export function SspanStartScreen({ form = "standard" }: SspanStartScreenProps) {
  const t = useT();
  const { data, beginSession } = useTestState(SYMMETRY_SPAN_CORE);
  const { ready, covered, field } = useStartConsent(SYMMETRY_SPAN_CORE.id, "sspan.start.consent.unaided");
  // Read once: this task finished in this browser within the retake period.
  const [repeat] = useState(() => recentCompletionOf(SYMMETRY_SPAN_CORE, Date.now()) !== null);
  const vars = taskVars(data, form);

  function begin() {
    if (!ready) return;
    beginSession(startSspanSession(data.manifest.dataVersion, newSeed(), Date.now(), false, form));
    navigate(sspanPaths.practice, { replace: true });
  }

  const notices = (
    <>
      {experimental(data.status) && (
        <p className={shared.notice} data-experimental>
          {t("sspan.top.experimental")}
        </p>
      )}
      {repeat && (
        <p className={shared.notice} data-retake-notice>
          {t("start.notice.retake")}
        </p>
      )}
      <ul className={shared.list}>
        {NOTICES.map((key) => (
          <li key={key}>{t(key, vars)}</li>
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
  if (covered && form === "short") {
    return (
      <SimpleStart
        id={SYMMETRY_SPAN_CORE.id}
        title="std.task.symmetrySpan"
        what="std.start.sspan.what"
        points={POINTS}
        vars={vars}
        details={notices}
        onBegin={begin}
      />
    );
  }

  return (
    <Page title={t(form === "short" ? "sspan.start.titleShort" : "sspan.start.title")}>
      <p>{t("start.intro")}</p>
      {form === "short" && (
        <p className={shared.notice} data-form-short>
          {t("task.start.short")}
        </p>
      )}
      {notices}
      {field}
      <p data-environment>{t("start.environment")}</p>
      <div className={shared.actions}>
        <Button size="large" disabled={!ready} onClick={begin}>
          {t("sspan.start.begin")}
        </Button>
      </div>
    </Page>
  );
}

/** The start of the short form (#18). */
export function SspanStartShortScreen() {
  return <SspanStartScreen form="short" />;
}
