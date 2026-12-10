import { useState } from "react";
import { Page } from "../../components/layout/Page.tsx";
import { Button } from "../../components/ui/Button.tsx";
import { Checkbox } from "../../components/ui/Checkbox.tsx";
import { recentCompletionOf } from "../../core/battery/store.ts";
import { newSeed } from "../../core/session/engine.ts";
import { SYMBOL_CODING_CORE } from "../../core/symbol-coding/definition.ts";
import { startScodeSession } from "../../core/symbol-coding/engine.ts";
import { experimental } from "../../core/symbol-coding/schemas.ts";
import { useT, type MessageKey } from "../../i18n/index.ts";
import { Link, navigate } from "../../router/router.tsx";
import { useTestState } from "../AppState.tsx";
import shared from "../screen.module.css";
import startStyles from "../StartScreen.module.css";
import { scodePaths, taskVars } from "./paths.ts";

const CONSENTS = [
  ["adult", "start.consent.adult"],
  ["environment", "start.consent.environment"],
  ["unaided", "scode.start.consent.unaided"],
] as const satisfies readonly (readonly [string, MessageKey])[];
type Consent = (typeof CONSENTS)[number][0];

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

export function ScodeStartScreen() {
  const t = useT();
  const { data, beginSession } = useTestState(SYMBOL_CODING_CORE);
  const [checked, setChecked] = useState<Readonly<Record<Consent, boolean>>>({ adult: false, environment: false, unaided: false });
  // Read once: this task finished in this browser within the retake period.
  const [repeat] = useState(() => recentCompletionOf(SYMBOL_CODING_CORE, Date.now()) !== null);
  const ready = CONSENTS.every(([c]) => checked[c]);
  const vars = taskVars(data);

  function begin() {
    if (!ready) return;
    beginSession(startScodeSession(data.manifest.dataVersion, newSeed(), Date.now()));
    navigate(scodePaths.practice);
  }

  return (
    <Page title={t("scode.start.title")}>
      <p>{t("start.intro")}</p>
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
          {t("scode.start.begin")}
        </Button>
      </div>
    </Page>
  );
}
