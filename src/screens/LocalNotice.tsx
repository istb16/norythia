import { useSendingText } from "../contribution/texts.ts";
import { useT } from "../i18n/index.ts";
import { Link } from "../router/router.tsx";
import shared from "./screen.module.css";

/** On a start page: where the answers stay, with the way to the privacy page. */
export function LocalNotice() {
  const t = useT();
  const sendingText = useSendingText();
  return (
    <>
      {sendingText("start.notice.local")}
      {t("start.notice.separator")}
      <Link to="/privacy" className={shared.textLink}>
        {t("start.notice.privacyLink")}
      </Link>
    </>
  );
}
