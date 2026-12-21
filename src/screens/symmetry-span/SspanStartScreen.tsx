import { useState } from "react";
import { Page } from "../../components/layout/Page.tsx";
import { Button } from "../../components/ui/Button.tsx";
import { Checkbox } from "../../components/ui/Checkbox.tsx";
import { recentCompletionOf } from "../../core/battery/store.ts";
import { newSeed } from "../../core/session/engine.ts";
import { SYMMETRY_SPAN_CORE } from "../../core/symmetry-span/definition.ts";
import { startSspanSession } from "../../core/symmetry-span/engine.ts";
import { experimental, type SspanForm } from "../../core/symmetry-span/schemas.ts";
import { useT, type MessageKey } from "../../i18n/index.ts";
import { Link, navigate } from "../../router/router.tsx";
import { useTestState } from "../AppState.tsx";
import shared from "../screen.module.css";
import startStyles from "../StartScreen.module.css";
import { sspanPaths, taskVars } from "./paths.ts";

const CONSENTS = [
  ["adult", "start.consent.adult"],
  ["unaided", "sspan.start.consent.unaided"],
] as const satisfies readonly (readonly [string, MessageKey])[];
type Consent = (typeof CONSENTS)[number][0];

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

export type SspanStartScreenProps = { readonly form?: SspanForm };

export function SspanStartScreen({ form = "standard" }: SspanStartScreenProps) {
  const t = useT();
  const { data, beginSession } = useTestState(SYMMETRY_SPAN_CORE);
  const [checked, setChecked] = useState<Readonly<Record<Consent, boolean>>>({ adult: false, unaided: false });
  // Read once: this task finished in this browser within the retake period.
  const [repeat] = useState(() => recentCompletionOf(SYMMETRY_SPAN_CORE, Date.now()) !== null);
  const ready = CONSENTS.every(([c]) => checked[c]);
  const vars = taskVars(data, form);

  function begin() {
    if (!ready) return;
    beginSession(startSspanSession(data.manifest.dataVersion, newSeed(), Date.now(), false, form));
    navigate(sspanPaths.practice);
  }

  return (
    <Page title={t(form === "short" ? "sspan.start.titleShort" : "sspan.start.title")}>
      <p>{t("start.intro")}</p>
      {form === "short" && (
        <p className={shared.notice} data-form-short>
          {t("task.start.short")}
        </p>
      )}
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
      <fieldset className={startStyles.consent}>
        <legend className={startStyles.legend}>{t("start.consent.legend")}</legend>
        {CONSENTS.map(([c, label]) => (
          <Checkbox
            key={c}
            name={c}
            label={t(label)}
            checked={checked[c]}
            onChange={(value) => setChecked((prev) => ({ ...prev, [c]: value }))}
          />
        ))}
      </fieldset>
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
