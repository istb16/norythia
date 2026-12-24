import { ANALYTICS_CONTAINER_ID, ANALYTICS_MEASUREMENT_ID, SITE_URL } from "../config.ts";
import { ANALYTICS_KEY, parseAnalyticsChoice, type AnalyticsChoice } from "../core/battery/keys.ts";

/**
 * Google Analytics through Google Tag Manager, only for people who allowed it
 * (owner's decision 2026-12-24). Until then nothing is requested from Google
 * and no cookie is set. It runs on the public site only, never on a
 * development host.
 *
 * What may be measured: pages opened, clicks, scrolling, and the browser and
 * device. Answers and results must never reach it, so no address, link or
 * title may carry them (`PostLink`, `ShareImage`).
 */

declare global {
  interface Window {
    dataLayer?: unknown[];
  }
}

const SCRIPT_URL = `https://www.googletagmanager.com/gtm.js?id=${ANALYTICS_CONTAINER_ID}`;
/** Google's own switch: while it is true, the tag of this id sends nothing. */
const DISABLE_FLAG = `ga-disable-${ANALYTICS_MEASUREMENT_ID}`;

const listeners = new Set<() => void>();
let choice: AnalyticsChoice | null = null;
let loaded = false;

/** True on the public site, the only place where the question is asked and anything is measured. */
export function analyticsAvailable(): boolean {
  return window.location.hostname === new URL(SITE_URL).hostname;
}

/** Tag Manager reads commands only as `arguments` objects, not as arrays. */
const gtag: (...command: unknown[]) => void = function () {
  window.dataLayer ??= [];
  // eslint-disable-next-line prefer-rest-params
  window.dataLayer.push(arguments);
};

function setDisabled(disabled: boolean): void {
  (window as unknown as Record<string, unknown>)[DISABLE_FLAG] = disabled;
}

/** Expires the `_ga` cookies on this host and every parent domain. */
function removeCookies(): void {
  const names = document.cookie
    .split(";")
    .map((pair) => pair.split("=")[0]?.trim() ?? "")
    .filter((name) => name === "_ga" || name.startsWith("_ga_"));
  const labels = window.location.hostname.split(".");
  const domains = labels.map((_, i) => labels.slice(i).join("."));
  for (const name of names) {
    const expired = `${name}=; path=/; max-age=0`;
    document.cookie = expired;
    for (const domain of domains) document.cookie = `${expired}; domain=${domain}`;
  }
}

function apply(): void {
  if (!analyticsAvailable()) return;
  if (choice === "granted") {
    setDisabled(false);
    if (loaded) {
      gtag("consent", "update", { analytics_storage: "granted" });
      return;
    }
    loaded = true;
    gtag("consent", "default", {
      analytics_storage: "granted",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
    });
    gtag("js", new Date());
    const script = document.createElement("script");
    script.async = true;
    script.src = SCRIPT_URL;
    document.head.append(script);
    return;
  }
  setDisabled(true);
  if (loaded) gtag("consent", "update", { analytics_storage: "denied" });
  removeCookies();
}

function readChoice(): AnalyticsChoice | null {
  try {
    return parseAnalyticsChoice(localStorage.getItem(ANALYTICS_KEY));
  } catch {
    return null;
  }
}

function set(next: AnalyticsChoice | null): void {
  choice = next;
  apply();
  for (const listener of listeners) listener();
}

/** Reads the saved choice at startup, follows it in other tabs, and measures only if it allows. Returns the undo. */
export function startAnalytics(): () => void {
  set(readChoice());
  function onStorage(event: StorageEvent) {
    if (event.key === null || event.key === ANALYTICS_KEY) set(readChoice());
  }
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}

/** Saves the choice and applies it at once. Without storage it lasts for this page only. */
export function chooseAnalytics(next: AnalyticsChoice): void {
  try {
    localStorage.setItem(ANALYTICS_KEY, JSON.stringify({ choice: next }));
  } catch {
    // Storage may be unavailable; the choice then lasts for this page only.
  }
  set(next);
}

/** After the saved data was deleted: stops measuring, and the question is asked again. */
export function forgetAnalytics(): void {
  set(null);
}

export function analyticsChoice(): AnalyticsChoice | null {
  return choice;
}

export function subscribeAnalytics(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
