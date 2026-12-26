import { CONTRIBUTION_YEARS } from "../config.ts";
import { useT } from "../i18n/index.ts";
import shared from "../screens/screen.module.css";

/** What is sent and what is not, its use, where and how long it is kept, and how to delete it: the same at the offer and on the privacy page. */
export function ContributionInfo() {
  const t = useT();
  return (
    <ul className={shared.list}>
      <li>{t("contribute.info.sent")}</li>
      <li>{t("contribute.info.notSent")}</li>
      <li>{t("contribute.info.use")}</li>
      <li>{t("contribute.info.store")}</li>
      <li>{t("contribute.info.keep", { years: CONTRIBUTION_YEARS })}</li>
      <li>{t("contribute.info.delete")}</li>
    </ul>
  );
}
