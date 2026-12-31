import { useRef } from "react";
import { Checkbox } from "../components/ui/Checkbox.tsx";
import { CONTRIBUTION_EXTRA_ITEMS } from "../config.ts";
import { useT } from "../i18n/index.ts";
import { Link } from "../router/router.tsx";
import shared from "../screens/screen.module.css";
import styles from "./contribution.module.css";
import { ContributionInfo } from "./ContributionInfo.tsx";

/**
 * The optional choice to contribute answers, apart from the checks a start
 * needs and never set beforehand. Choosing it brings what is sent into view,
 * as a phone's start bar may cover it.
 */
export function ContributionOffer({ checked, onChange }: { readonly checked: boolean; readonly onChange: (value: boolean) => void }) {
  const t = useT();
  const offer = useRef<HTMLDivElement>(null);

  function choose(value: boolean) {
    onChange(value);
    if (value) offer.current?.scrollIntoView({ block: "nearest" });
  }

  return (
    <div ref={offer} className={styles.offer} data-contribution-offer>
      <Checkbox name="contribute" label={t("contribute.offer.label")} checked={checked} onChange={choose} />
      <p className={shared.muted}>{t("contribute.offer.body", { count: CONTRIBUTION_EXTRA_ITEMS })}</p>
      <details className={styles.details}>
        <summary>{t("contribute.offer.more")}</summary>
        <ContributionInfo />
        <Link to="/privacy" className={shared.textLink}>
          {t("start.notice.privacyLink")}
        </Link>
      </details>
    </div>
  );
}
