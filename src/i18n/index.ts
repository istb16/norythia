import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { STORAGE_PREFIX } from "../config.ts";
import { catalogOf, loadCatalog, LOCALES, type CatalogLoader, type Locale } from "./catalogs.ts";
import type { MessageKey } from "./messages/ja.ts";

export type { MessageKey };
export { LOCALES, type Locale };

export type FormatVars = Readonly<Record<string, string | number>>;

/** localStorage key holding `{locale}`. */
export const PREFS_KEY = `${STORAGE_PREFIX}prefs.v1`;

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

/**
 * Saved preference first; otherwise the first browser language decides
 * (`ja*` gives ja, anything else gives en).
 */
export function detectLocale(
  languages: readonly string[],
  savedPref: Locale | null | undefined,
): Locale {
  if (isLocale(savedPref)) {
    return savedPref;
  }
  const first = languages[0];
  return first !== undefined && first.toLowerCase().startsWith("ja") ? "ja" : "en";
}

/** Replaces `{name}` with `vars.name`; unknown names are left unchanged. */
export function format(template: string, vars: FormatVars = {}): string {
  return template.replace(/\{(\w+)\}/g, (whole, name: string) =>
    Object.hasOwn(vars, name) ? String(vars[name]) : whole,
  );
}

function readSavedLocale(): Locale | null {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw === null) {
      return null;
    }
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === "object" && parsed !== null && "locale" in parsed) {
      return isLocale(parsed.locale) ? parsed.locale : null;
    }
    return null;
  } catch {
    return null;
  }
}

function saveLocale(locale: Locale): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ locale }));
  } catch {
    // Storage may be unavailable; the choice then lasts for this page only.
  }
}

function browserLanguages(): readonly string[] {
  return typeof navigator === "undefined" ? [] : navigator.languages;
}

/** The language to start in: the saved preference, else the browser's first language. */
export function initialLocale(): Locale {
  return detectLocale(browserLanguages(), readSavedLocale());
}

export type Translate = (key: MessageKey, vars?: FormatVars) => string;

type I18nValue = {
  readonly locale: Locale;
  readonly setLocale: (locale: Locale) => void;
  readonly t: Translate;
  /** True when `key` is in the active catalog. */
  readonly hasKey: (key: string) => key is MessageKey;
  /** The language whose catalog is being fetched for a switch, if any. */
  readonly pendingLocale: Locale | null;
  /** True after a switch failed, until the next attempt. */
  readonly switchFailed: boolean;
};

const I18nContext = createContext<I18nValue | null>(null);

export type I18nProviderProps = {
  readonly children?: ReactNode;
  /** Overrides detection (tests, or a caller that already knows the locale). */
  readonly initialLocale?: Locale;
  /** Fetches a catalog for a switch; defaults to the catalogs' own chunks. */
  readonly loader?: CatalogLoader;
};

/**
 * Provides the catalog for the current locale and keeps `<html lang>` in sync.
 * The starting locale's catalog must already be loaded (`loadCatalog`); a
 * switch loads the other one first and keeps the current language until it
 * has arrived, saving the preference only then.
 */
export function I18nProvider({ children, initialLocale: given, loader }: I18nProviderProps) {
  const [locale, setLocaleState] = useState<Locale>(() => given ?? initialLocale());
  // The language whose catalog a switch is waiting for. A newer switch replaces
  // it, and the effect's cleanup then ignores the older load when it resolves.
  const [pendingLocale, setPendingLocale] = useState<Locale | null>(null);
  const [switchFailed, setSwitchFailed] = useState(false);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    if (pendingLocale === null) return;
    let current = true;
    loadCatalog(pendingLocale, loader).then(
      () => {
        if (!current) return;
        saveLocale(pendingLocale);
        setLocaleState(pendingLocale);
        setPendingLocale(null);
      },
      () => {
        if (!current) return;
        setPendingLocale(null);
        setSwitchFailed(true);
      },
    );
    return () => {
      current = false;
    };
  }, [pendingLocale, loader]);

  const setLocale = useCallback((next: Locale) => {
    setSwitchFailed(false);
    if (catalogOf(next)) {
      setPendingLocale(null);
      saveLocale(next);
      setLocaleState(next);
      return;
    }
    setPendingLocale(next);
  }, []);

  const catalog = catalogOf(locale);
  const value = useMemo<I18nValue | null>(
    () =>
      catalog
        ? {
            locale,
            setLocale,
            t: (key, vars) => format(catalog[key], vars),
            hasKey: (key): key is MessageKey => Object.hasOwn(catalog, key),
            pendingLocale,
            switchFailed,
          }
        : null,
    [catalog, locale, setLocale, pendingLocale, switchFailed],
  );
  if (value === null) {
    throw new Error(`the ${locale} catalog is not loaded`);
  }

  return createElement(I18nContext.Provider, { value }, children);
}

function useI18n(): I18nValue {
  const value = useContext(I18nContext);
  if (value === null) {
    throw new Error("useT and useLocale must be used inside <I18nProvider>");
  }
  return value;
}

/** The translate function for the current locale. */
export function useT(): Translate {
  return useI18n().t;
}

/** The current locale and a setter that loads the catalog, then saves the preference. */
export function useLocale(): readonly [Locale, (locale: Locale) => void] {
  const { locale, setLocale } = useI18n();
  return [locale, setLocale];
}

/** The state of a language switch: the language being fetched, and whether the last switch failed. */
export function useLocaleSwitch(): { readonly pendingLocale: Locale | null; readonly switchFailed: boolean } {
  const { pendingLocale, switchFailed } = useI18n();
  return { pendingLocale, switchFailed };
}

/** Narrows a data-file string to a key of the active catalog. */
export function useIsMessageKey(): (key: string) => key is MessageKey {
  return useI18n().hasKey;
}
