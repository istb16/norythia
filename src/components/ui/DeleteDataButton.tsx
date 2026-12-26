import { useState } from "react";
import { contributionAvailable, useContributionRecord } from "../../contribution/contribution.ts";
import { useT, type MessageKey } from "../../i18n/index.ts";
import { Button } from "./Button.tsx";
import { ConfirmDialog } from "./ConfirmDialog.tsx";

export type DeleteDataButtonProps = {
  /** Clears the saved data; called after the user confirms. */
  readonly onDelete: () => void;
  readonly label?: MessageKey;
  readonly variant?: "primary" | "secondary";
};

/** "Delete saved data" with a confirmation dialog. */
export function DeleteDataButton({ onDelete, label = "common.deleteData", variant = "secondary" }: DeleteDataButtonProps) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const contributed = useContributionRecord().numbers.length > 0 && contributionAvailable();
  return (
    <>
      <Button variant={variant} onClick={() => setOpen(true)}>
        {t(label)}
      </Button>
      <ConfirmDialog
        open={open}
        title={t("common.deleteConfirm.title")}
        body={t(contributed ? "common.deleteConfirm.body.contributed" : "common.deleteConfirm.body")}
        confirmLabel={t("common.deleteConfirm.confirm")}
        onCancel={() => setOpen(false)}
        onConfirm={() => {
          setOpen(false);
          onDelete();
        }}
      />
    </>
  );
}
