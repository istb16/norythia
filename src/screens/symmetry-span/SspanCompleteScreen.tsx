import { Page } from "../../components/layout/Page.tsx";
import { buttonClass } from "../../components/ui/Button.tsx";
import { useT } from "../../i18n/index.ts";
import { Link } from "../../router/router.tsx";
import shared from "../screen.module.css";
import { sspanPaths } from "./paths.ts";

export function SspanCompleteScreen() {
  const t = useT();
  return (
    <Page title={t("complete.title")}>
      <p>{t("complete.body")}</p>
      <div className={shared.actions}>
        <Link to={sspanPaths.result} className={buttonClass()}>
          {t("complete.viewResult")}
        </Link>
      </div>
    </Page>
  );
}
