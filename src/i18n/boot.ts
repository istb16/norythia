import type { Locale } from "./catalogs.ts";

/** The texts of the boot error screen. */
export type BootStrings = {
  readonly title: string;
  readonly body: string;
  readonly reload: string;
};

/**
 * The only texts outside the catalogs (#74): shown when the active
 * language's catalog itself could not be loaded, so they ship with the entry.
 * They pass the same wording check as the catalogs (`catalog.test.ts`).
 */
export const BOOT_STRINGS: Readonly<Record<Locale, BootStrings>> = {
  ja: {
    title: "ページを読み込めませんでした",
    body: "表示に必要なファイルを読み込めませんでした。通信状況を確認して、再読み込みしてください。保存済みの進行状況と結果は削除されません。",
    reload: "再読み込み",
  },
  en: {
    title: "The page could not be loaded",
    body: "A file needed to show this page could not be loaded. Please check your connection and reload the page. Your saved progress and results are not deleted.",
    reload: "Reload",
  },
};
