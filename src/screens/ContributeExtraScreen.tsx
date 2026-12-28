import { useEffect, useRef, useState } from "react";
import { Page } from "../components/layout/Page.tsx";
import matrix from "../components/matrix/matrix.module.css";
import { Button } from "../components/ui/Button.tsx";
import { CONTRIBUTION_EXTRA_ITEMS } from "../config.ts";
import { updateContribution, useContribution } from "../contribution/contribution.ts";
import { RUN_NEXT_PATH } from "../core/battery/run.ts";
import { extrasDue } from "../core/contribution/document.ts";
import { drawExtra, loadCandidates, type CandidatesFile } from "../core/contribution/extra.ts";
import { browserFetch } from "../core/data/load.ts";
import { itemLimitMs, maxMinutes } from "../core/session/engine.ts";
import { useT } from "../i18n/index.ts";
import { navigate, Redirect } from "../router/router.tsx";
import { useAppState, useRun } from "./AppState.tsx";
import { MatrixItem } from "./MatrixItem.tsx";
import shared from "./screen.module.css";

/**
 * For a contributor, after the last task and before the result: the candidate
 * items, which are not scored. They can be left at any time; what was answered
 * so far is kept. If they cannot be loaded in time, only the result follows.
 */
export function ContributeExtraScreen() {
  const t = useT();
  const { run } = useRun();
  const { data, session } = useAppState();
  const contribution = useContribution(run);
  const [file, setFile] = useState<CandidatesFile | null>(null);
  const [begun, setBegun] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const number = contribution?.number;
  const due = extrasDue(contribution, session, data);

  useEffect(() => {
    if (!due || number === undefined) return undefined;
    let live = true;
    loadCandidates(browserFetch).then(
      (loaded) => {
        if (live) setFile(loaded);
      },
      () => {
        if (live) updateContribution(number, { extraDone: true });
      },
    );
    return () => {
      live = false;
    };
  }, [due, number]);

  if (run === null) return <Redirect to="/" />;
  if (!due || !contribution || !session) return <Redirect to={RUN_NEXT_PATH} />;
  const { seed } = session;
  const { extra } = contribution;

  function leave() {
    updateContribution(contribution?.number ?? "", { extraDone: true });
    navigate(RUN_NEXT_PATH, { replace: true });
  }

  const leaveButton = (
    <Button variant="secondary" onClick={leave}>
      {t("contribute.extra.leave")}
    </Button>
  );

  if (file === null) {
    return (
      <Page title={t("contribute.extra.title")}>
        <p role="status">{t("app.loading")}</p>
        <div className={shared.actions}>{leaveButton}</div>
      </Page>
    );
  }

  if (extra === null || (!begun && extra.answers.length === 0 && extra.elapsedMs === 0)) {
    const start = () => {
      const itemIds = drawExtra(file, seed, CONTRIBUTION_EXTRA_ITEMS);
      updateContribution(contribution.number, { extra: { candidateVersion: file.candidateVersion, itemIds, answers: [], elapsedMs: 0 } });
      setBegun(true);
    };
    return (
      <Page title={t("contribute.extra.title")}>
        <p>{t("contribute.extra.body", { count: CONTRIBUTION_EXTRA_ITEMS, minutes: maxMinutes(data, CONTRIBUTION_EXTRA_ITEMS) })}</p>
        <div className={shared.actions}>
          <Button size="large" onClick={start}>
            {t("contribute.extra.begin")}
          </Button>
          {leaveButton}
        </div>
      </Page>
    );
  }

  const index = extra.answers.length;
  const item = extra.candidateVersion === file.candidateVersion ? file.items.find(({ id }) => id === extra.itemIds[index]) : undefined;
  // The items changed since they were drawn: what was answered stays with its version.
  if (!item) return <Leave onLeave={leave} />;
  const limitMs = itemLimitMs(data);

  function answer(optionIndex: number | null, rtMs: number) {
    if (!extra) return;
    const answers = [...extra.answers, { optionIndex, rtMs }];
    const done = answers.length >= extra.itemIds.length;
    updateContribution(contribution?.number ?? "", { extra: { ...extra, answers, elapsedMs: 0 }, extraDone: done });
    if (done) navigate(RUN_NEXT_PATH, { replace: true });
  }

  return (
    <Page
      title={t("contribute.extra.progress", { current: index + 1, max: extra.itemIds.length })}
      documentTitle={t("contribute.extra.title")}
      focusKey={item.id}
      scrollTargetRef={stageRef}
      fit
      className={matrix.testLayout}
    >
      <MatrixItem
        key={item.id}
        item={item}
        stageRef={stageRef}
        seed={seed}
        startElapsedMs={extra.elapsedMs}
        current={index + 1}
        limitMs={limitMs}
        warnAfterMs={data.model.timing.warningSeconds * 1000}
        onAnswer={(optionIndex, _position, rtMs) => answer(optionIndex, rtMs)}
        onExpire={() => answer(null, limitMs)}
        onSaveElapsed={(elapsedMs) => updateContribution(contribution.number, { extra: { ...extra, elapsedMs } })}
      />
      <div className={[matrix.notes, shared.actions].join(" ")}>{leaveButton}</div>
    </Page>
  );
}

function Leave({ onLeave }: { readonly onLeave: () => void }) {
  useEffect(onLeave);
  return null;
}
