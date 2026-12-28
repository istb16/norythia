import { useT } from "../../i18n/index.ts";
import shared from "../screen.module.css";

/** Says that the sitting could not be saved in this browser; nothing until that happens. */
export function SaveFailed({ failed }: { readonly failed: boolean }) {
  const t = useT();
  if (!failed) return null;
  return (
    <p className={shared.notice} role="alert">
      {t("test.saveFailed")}
    </p>
  );
}
