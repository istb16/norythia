import { useState } from "react";
import { Page } from "../../components/layout/Page.tsx";
import { Button } from "../../components/ui/Button.tsx";
import { recentCompletionOf } from "../../core/battery/store.ts";
import { newSeed } from "../../core/session/engine.ts";
import { VOCABULARY_CORE } from "../../core/vocabulary/definition.ts";
import { startVocabSession } from "../../core/vocabulary/engine.ts";
import { experimental, type VocabForm } from "../../core/vocabulary/schemas.ts";
import { useT, type MessageKey } from "../../i18n/index.ts";
import { Link, navigate } from "../../router/router.tsx";
import { useTestState } from "../AppState.tsx";
import shared from "../screen.module.css";
import { useStartConsent } from "../StartConsent.tsx";
import { taskVars, vocabPaths } from "./paths.ts";

const NOTICES = [
  "vocab.start.notice.what",
  "vocab.start.notice.language",
  "vocab.start.notice.time",
  "vocab.start.notice.duration",
  "vocab.start.notice.clock",
  "start.notice.repeat",
] as const satisfies readonly MessageKey[];

export type VocabStartScreenProps = { readonly form?: VocabForm };

export function VocabStartScreen({ form = "standard" }: VocabStartScreenProps) {
  const t = useT();
  const { data, beginSession } = useTestState(VOCABULARY_CORE);
  const { ready, covered, field } = useStartConsent(VOCABULARY_CORE.id, "vocab.start.consent.unaided");
  // Read once: this task finished in this browser within the retake period.
  const [repeat] = useState(() => recentCompletionOf(VOCABULARY_CORE, Date.now()) !== null);
  const vars = taskVars(data, form);

  function begin() {
    if (!ready) return;
    beginSession(startVocabSession(data.manifest.dataVersion, newSeed(), Date.now(), false, form));
    navigate(vocabPaths.practice, { replace: true });
  }

  return (
    <Page title={t(form === "short" ? "vocab.start.titleShort" : "vocab.start.title")}>
      <p>{t("start.intro")}</p>
      {form === "short" && !covered && (
        <p className={shared.notice} data-form-short>
          {t("task.start.short")}
        </p>
      )}
      {experimental(data.status) && (
        <p className={shared.notice} data-experimental>
          {t("vocab.top.experimental")}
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
          {t("vocab.start.begin")}
        </Button>
      </div>
    </Page>
  );
}

/** The start of the short form (#18). */
export function VocabStartShortScreen() {
  return <VocabStartScreen form="short" />;
}
