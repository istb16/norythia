import { Checkbox } from "../components/ui/Checkbox.tsx";
import { CONTRIBUTION_EXTRA_ITEMS, CONTRIBUTION_YEARS } from "../config.ts";
import { useT } from "../i18n/index.ts";
import { Link } from "../router/router.tsx";
import shared from "../screens/screen.module.css";
import styles from "./contribution.module.css";

/** The optional choice to contribute answers, apart from the checks a start needs and never set beforehand. */
export function ContributionOffer({ checked, onChange }: { readonly checked: boolean; readonly onChange: (value: boolean) => void }) {
  const t = useT();
  const vars = { count: CONTRIBUTION_EXTRA_ITEMS, years: CONTRIBUTION_YEARS };
  return (
    <div className={styles.offer} data-contribution-offer>
      <Checkbox name="contribute" label={t("contribute.offer.label")} checked={checked} onChange={onChange} />
      <p className={shared.muted}>{t("contribute.offer.body", vars)}</p>
      <details className={styles.details}>
        <summary>{t("contribute.offer.more")}</summary>
        <ul className={shared.list}>
          <li>{t("contribute.info.sent")}</li>
          <li>{t("contribute.info.notSent")}</li>
          <li>{t("contribute.info.use")}</li>
          <li>{t("contribute.info.store")}</li>
          <li>{t("contribute.info.keep", vars)}</li>
          <li>{t("contribute.info.delete")}</li>
        </ul>
        <Link to="/privacy" className={shared.textLink}>
          {t("start.notice.privacyLink")}
        </Link>
      </details>
    </div>
  );
}
