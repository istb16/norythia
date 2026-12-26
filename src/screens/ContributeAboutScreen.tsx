import { useId, useState } from "react";
import { Page } from "../components/layout/Page.tsx";
import { Button } from "../components/ui/Button.tsx";
import { updateContribution, useContribution } from "../contribution/contribution.ts";
import styles from "../contribution/contribution.module.css";
import { RUN_NEXT_PATH } from "../core/battery/run.ts";
import { AGE_BANDS, EDUCATIONS, SEXES, type About } from "../core/contribution/record.ts";
import { useT, type MessageKey, type Translate } from "../i18n/index.ts";
import { navigate, Redirect } from "../router/router.tsx";
import { useRun } from "./AppState.tsx";
import shared from "./screen.module.css";

type Question = { readonly name: keyof About; readonly label: MessageKey; readonly options: readonly (readonly [string, MessageKey | null])[] };

const NO_ANSWER = "contribute.about.none";

/** Each question with its values; an age band is shown as it is. */
const QUESTIONS: readonly Question[] = [
  { name: "age", label: "contribute.about.age", options: AGE_BANDS.map((value) => [value, value === "na" ? NO_ANSWER : value === "70+" ? "contribute.about.age.last" : null]) },
  { name: "sex", label: "contribute.about.sex", options: SEXES.map((value) => [value, value === "na" ? NO_ANSWER : `contribute.about.sex.${value}`]) },
  {
    name: "education",
    label: "contribute.about.education",
    options: EDUCATIONS.map((value) => [value, value === "na" ? NO_ANSWER : `contribute.about.education.${value}`]),
  },
];

function ageBand(t: Translate, band: string): string {
  const [lo = "", hi = ""] = band.split("-");
  return t("contribute.about.age.option", { lo, hi });
}

/** For a contributor, once before the first task: three questions, each with "prefer not to say". */
export function ContributeAboutScreen() {
  const t = useT();
  const { run } = useRun();
  const contribution = useContribution(run);
  const [answers, setAnswers] = useState<Partial<About>>({});
  const id = useId();
  if (contribution === null || contribution.about !== null) return <Redirect to={run === null ? "/" : RUN_NEXT_PATH} />;
  const { number } = contribution;
  const { age, sex, education } = answers;

  function go() {
    if (!age || !sex || !education) return;
    updateContribution(number, { about: { age, sex, education } });
    navigate(RUN_NEXT_PATH, { replace: true });
  }

  return (
    <Page title={t("contribute.about.title")}>
      <p>{t("contribute.about.body")}</p>
      <div className={styles.fields}>
        {QUESTIONS.map(({ name, label, options }) => (
          <div key={name} className={styles.field}>
            <label htmlFor={`${id}-${name}`}>{t(label)}</label>
            <select
              id={`${id}-${name}`}
              name={name}
              className={styles.control}
              value={answers[name] ?? ""}
              onChange={(event) => {
                const { value } = event.currentTarget;
                setAnswers((prev) => ({ ...prev, [name]: value }));
              }}
            >
              <option value="" disabled>
                {t("contribute.about.choose")}
              </option>
              {options.map(([value, text]) => (
                <option key={value} value={value}>
                  {text === null ? ageBand(t, value) : t(text)}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>
      <div className={shared.actions}>
        <Button size="large" disabled={!age || !sex || !education} onClick={go}>
          {t("common.continue")}
        </Button>
      </div>
    </Page>
  );
}
