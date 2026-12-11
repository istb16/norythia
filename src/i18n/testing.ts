/**
 * Test setup (`setupFiles` of the unit and browser configs): puts both
 * catalogs in the cache, as if they had been loaded, so a test can render a
 * provider at once. Tests of the loading itself call `resetCatalogs()`.
 */
import { registerCatalog } from "./catalogs.ts";
import { en } from "./messages/en.ts";
import { ja } from "./messages/ja.ts";

/** Puts both catalogs in the cache. */
export function primeCatalogs(): void {
  registerCatalog("ja", ja);
  registerCatalog("en", en);
}

primeCatalogs();
