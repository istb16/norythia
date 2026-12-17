import { useVisibleTests } from "../battery/context.ts";
import { Page } from "../components/layout/Page.tsx";
import { useT } from "../i18n/index.ts";
import { Link } from "../router/router.tsx";
import { useTestStates } from "./AppState.tsx";
import shared from "./screen.module.css";
import { entriesOf, RunEntry, SeveralTests, SingleTest } from "./TopScreen.tsx";

/**
 * Each task on its own (#18, owner's decision 2026-12-17): every visible
 * task's card with its Standard and Short forms, and taking every task in a
 * row. The detailed wording of each task stays here.
 */
export function TasksScreen() {
  const t = useT();
  const tests = useVisibleTests();
  const entries = entriesOf(tests, useTestStates());
  const [only] = entries;
  return (
    <Page title={t("std.tasks.title")}>
      <p className={shared.lead}>{t("std.tasks.lead")}</p>
      {entries.length === 1 && only ? (
        <SingleTest test={only.test} state={only.state} />
      ) : (
        <SeveralTests entries={entries} />
      )}
      {entries.length > 1 && <RunEntry entries={entries} />}
      <div className={shared.actions} data-tasks-links>
        <Link to="/guide" className={shared.textLink}>
          {t("std.more.guide.title")}
        </Link>
        <Link to="/about" className={shared.textLink}>
          {t("top.about")}
        </Link>
        <Link to="/sources" className={shared.textLink}>
          {t("top.end.sources")}
        </Link>
      </div>
    </Page>
  );
}
