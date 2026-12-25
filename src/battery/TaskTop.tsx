import type { ReactNode } from "react";
import { buttonClass } from "../components/ui/Button.tsx";
import { useT, type FormatVars } from "../i18n/index.ts";
import { Link } from "../router/router.tsx";
import shared from "../screens/screen.module.css";

type TaskPrefix = "sspan" | "mrot" | "scode" | "vocab";

export type TaskTopEntryProps<F extends "standard" | "short"> = {
  readonly idPrefix: string;
  readonly prefix: Exclude<TaskPrefix, "scode">;
  readonly paths: { readonly start: string; readonly startShort: string };
  /** The task's forms, in the order their lengths are shown. */
  readonly forms: readonly F[];
  /** The placeholder values describing the task in a form. */
  readonly vars: (form: F) => FormatVars;
  /** What the task is. */
  readonly children: ReactNode;
};

/** The start entry of a later task with two forms: what it is, the start links, and the length of each form. */
export function TaskTopEntry<F extends "standard" | "short">({ idPrefix, prefix, paths, forms, vars, children }: TaskTopEntryProps<F>) {
  const t = useT();
  return (
    <>
      {children}
      <div className={shared.actions}>
        <Link to={paths.start} className={buttonClass()} aria-describedby={`${idPrefix}-form-standard`}>
          {t(`${prefix}.top.begin`)}
        </Link>
        <Link to={paths.startShort} className={buttonClass("secondary")} aria-describedby={`${idPrefix}-form-short`}>
          {t("top.startShort")}
        </Link>
      </div>
      {forms.map((form) => (
        <p key={form} id={`${idPrefix}-form-${form}`} className={shared.muted}>
          {t(`${prefix}.top.length`, { ...vars(form), version: t(`form.${form}.name`) })}
        </p>
      ))}
    </>
  );
}

export type TaskTopNoteProps = {
  readonly prefix: TaskPrefix;
  readonly experimental: boolean;
  /** True when the task shows an estimate of its own reference group. */
  readonly estimated: boolean;
};

/** The experimental notice and the note on the named estimate. */
export function TaskTopNote({ prefix, experimental, estimated }: TaskTopNoteProps) {
  const t = useT();
  return (
    <>
      {experimental && (
        <p className={shared.notice} data-experimental>
          {t(`${prefix}.top.experimental`)}
        </p>
      )}
      {estimated && <p {...{ [`data-${prefix}-norm-note`]: true }}>{t(`${prefix}.top.estimate`)}</p>}
    </>
  );
}
