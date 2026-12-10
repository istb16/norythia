import layout from "../components/layout/layout.module.css";
import { buttonClass } from "../components/ui/Button.tsx";
import { BOOT_STRINGS } from "../i18n/boot.ts";
import type { Locale } from "../i18n/catalogs.ts";

export type BootErrorScreenProps = {
  readonly locale: Locale;
  /** Reloads the page. */
  readonly onReload: () => void;
};

/**
 * Shown when the active language's catalog could not be loaded at startup
 * (#74). It renders outside the catalog, the router and the app state, from
 * the eager strings in `i18n/boot.ts`, and never touches storage.
 */
export function BootErrorScreen({ locale, onReload }: BootErrorScreenProps) {
  const text = BOOT_STRINGS[locale];
  return (
    <div className={layout.shell}>
      <main id="main" className={layout.main}>
        <div className={layout.page}>
          <h1 className={layout.title}>{text.title}</h1>
          <p>{text.body}</p>
          <div>
            <button type="button" className={buttonClass()} onClick={onReload}>
              {text.reload}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
