import { useState } from "react";
import { Button } from "../components/ui/Button.tsx";
import { ConfirmDialog } from "../components/ui/ConfirmDialog.tsx";
import type { DeleteOutcome } from "../core/contribution/client.ts";
import { useT } from "../i18n/index.ts";
import { deleteContribution } from "./contribution.ts";

export type DeleteContributionProps = {
  readonly number: string | null;
  /** Told the outcome, which the caller announces: this button may go away with it. */
  readonly onOutcome: (outcome: DeleteOutcome) => void;
};

/** Deletes one person's sent answers from the store, after a confirmation. */
export function DeleteContribution({ number, onOutcome }: DeleteContributionProps) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function confirm() {
    setOpen(false);
    if (number === null || busy) return;
    setBusy(true);
    const outcome = await deleteContribution(number);
    setBusy(false);
    onOutcome(outcome);
  }

  return (
    <>
      <Button variant="secondary" disabled={number === null || busy} onClick={() => setOpen(true)}>
        {t("contribute.delete")}
      </Button>
      <ConfirmDialog
        open={open}
        title={t("contribute.delete.title")}
        body={t("contribute.delete.body")}
        confirmLabel={t("common.deleteConfirm.confirm")}
        onCancel={() => setOpen(false)}
        onConfirm={() => void confirm()}
      />
    </>
  );
}
