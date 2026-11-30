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
import { en } from "./messages/en.ts";
import { ja, type MessageKey } from "./messages/ja.ts";

export type { MessageKey };

export const LOCALES = ["ja", "en"] as const;

export type Locale = (typeof LOCALES)[number];

export type FormatVars = Readonly<Record<string, string | number>>;

export const CATALOGS: Readonly<Record<Locale, Readonly<Record<MessageKey, string>>>> = { ja, en };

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

export type Translate = (key: MessageKey, vars?: FormatVars) => string;

type I18nValue = {
  readonly locale: Locale;
  readonly setLocale: (locale: Locale) => void;
  readonly t: Translate;
};

const I18nContext = createContext<I18nValue | null>(null);

export type I18nProviderProps = {
  readonly children?: ReactNode;
  /** Overrides detection (tests, or a caller that already knows the locale). */
  readonly initialLocale?: Locale;
};

/** Provides the catalog for the current locale and keeps `<html lang>` in sync. */
export function I18nProvider({ children, initialLocale }: I18nProviderProps) {
  const [locale, setLocaleState] = useState<Locale>(
    () => initialLocale ?? detectLocale(browserLanguages(), readSavedLocale()),
  );

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    saveLocale(next);
    setLocaleState(next);
  }, []);

  const value = useMemo<I18nValue>(() => {
    const catalog = CATALOGS[locale];
    return { locale, setLocale, t: (key, vars) => format(catalog[key], vars) };
  }, [locale, setLocale]);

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

/** The current locale and a setter that also saves the preference. */
export function useLocale(): readonly [Locale, (locale: Locale) => void] {
  const { locale, setLocale } = useI18n();
  return [locale, setLocale];
}
