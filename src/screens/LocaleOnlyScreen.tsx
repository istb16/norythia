import { Page } from "../components/layout/Page.tsx";
import { Button } from "../components/ui/Button.tsx";
import { useLocale, useT, type Locale } from "../i18n/index.ts";
import { Link } from "../router/router.tsx";
import shared from "./screen.module.css";

export type LocaleOnlyScreenProps = {
  /** The display languages the page is offered in; the first is offered as the switch. */
  readonly locales: readonly Locale[];
};

/**
 * A test's page opened in a display language it is not shown in (#18): says
 * so without naming the test, and offers the language it is shown in.
 */
export function LocaleOnlyScreen({ locales }: LocaleOnlyScreenProps) {
  const t = useT();
  const [, setLocale] = useLocale();
  const [target] = locales;
  return (
    <Page title={t("localeOnly.title")}>
      <p>{t("localeOnly.body")}</p>
      <div className={shared.actions}>
        {target !== undefined && (
          <Button variant="secondary" onClick={() => setLocale(target)} lang={target}>
            {t(`header.locale.${target}`)}
          </Button>
        )}
        <Link to="/" className={shared.textLink}>
          {t("common.backToTop")}
        </Link>
      </div>
    </Page>
  );
}
