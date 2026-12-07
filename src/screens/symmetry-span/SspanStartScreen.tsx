import { useState } from "react";
import { Page } from "../../components/layout/Page.tsx";
import { Button } from "../../components/ui/Button.tsx";
import { Checkbox } from "../../components/ui/Checkbox.tsx";
import { recentCompletionOf } from "../../core/battery/store.ts";
import { newSeed } from "../../core/session/engine.ts";
import { SYMMETRY_SPAN_CORE } from "../../core/symmetry-span/definition.ts";
import { startSspanSession } from "../../core/symmetry-span/engine.ts";
import { experimental } from "../../core/symmetry-span/schemas.ts";
import { useT, type MessageKey } from "../../i18n/index.ts";
import { Link, navigate } from "../../router/router.tsx";
import { useTestState } from "../AppState.tsx";
import shared from "../screen.module.css";
import startStyles from "../StartScreen.module.css";
import { sspanPaths, taskVars } from "./paths.ts";

const CONSENTS = [
  ["adult", "start.consent.adult"],
  ["environment", "start.consent.environment"],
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

export function SspanStartScreen() {
  const t = useT();
  const { data, beginSession } = useTestState(SYMMETRY_SPAN_CORE);
  const [checked, setChecked] = useState<Readonly<Record<Consent, boolean>>>({ adult: false, environment: false, unaided: false });
  // Read once: this task finished in this browser within the retake period.
  const [repeat] = useState(() => recentCompletionOf(SYMMETRY_SPAN_CORE, Date.now()) !== null);
  const ready = CONSENTS.every(([c]) => checked[c]);
  const vars = taskVars(data);

  function begin() {
    if (!ready) return;
    beginSession(startSspanSession(data.manifest.dataVersion, newSeed(), Date.now()));
    navigate(sspanPaths.practice);
  }

  return (
    <Page title={t("sspan.start.title")}>
      <p>{t("start.intro")}</p>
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
      <div className={shared.actions}>
        <Button disabled={!ready} onClick={begin}>
          {t("sspan.start.begin")}
        </Button>
      </div>
    </Page>
  );
}
