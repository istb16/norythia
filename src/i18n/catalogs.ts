import type { MessageKey } from "./messages/ja.ts";

/** The display languages, in the order the header lists them. */
export const LOCALES = ["ja", "en"] as const;

export type Locale = (typeof LOCALES)[number];

/** A message catalog: every key's text in one language. */
export type Catalog = Readonly<Record<MessageKey, string>>;

/** Fetches one language's catalog. */
export type CatalogLoader = (locale: Locale) => Promise<Catalog>;

/**
 * The catalogs' own chunks (#74). Only the active language is fetched, so
 * nothing outside this function may import `messages/*` as a value.
 */
export const importCatalog: CatalogLoader = (locale) =>
  locale === "ja"
    ? import("./messages/ja.ts").then((module) => module.ja)
    : import("./messages/en.ts").then((module) => module.en);

const loaded = new Map<Locale, Catalog>();
const pending = new Map<Locale, Promise<Catalog>>();

/** The loaded catalog of `locale`, or undefined before it has arrived. */
export function catalogOf(locale: Locale): Catalog | undefined {
  return loaded.get(locale);
}

/**
 * Loads `locale`'s catalog once and keeps it. A request already under way is
 * shared; a failed one is forgotten, so the next call tries again.
 */
export function loadCatalog(locale: Locale, loader: CatalogLoader = importCatalog): Promise<Catalog> {
  const ready = loaded.get(locale);
  if (ready) return Promise.resolve(ready);
  const waiting = pending.get(locale);
  if (waiting) return waiting;
  const request = loader(locale).then(
    (catalog) => {
      loaded.set(locale, catalog);
      pending.delete(locale);
      return catalog;
    },
    (error: unknown) => {
      pending.delete(locale);
      throw error;
    },
  );
  pending.set(locale, request);
  return request;
}

/** Puts a catalog in the cache without loading it (tests). */
export function registerCatalog(locale: Locale, catalog: Catalog): void {
  loaded.set(locale, catalog);
}

/** Empties the cache (tests). */
export function resetCatalogs(): void {
  loaded.clear();
  pending.clear();
}
