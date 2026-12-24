// @vitest-environment jsdom
// @vitest-environment-options { "url": "https://norythia.tk3.biz/" }
import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ANALYTICS_MEASUREMENT_ID } from "../config.ts";
import { ANALYTICS_KEY } from "../core/battery/keys.ts";
import { buildIntentUrl } from "../core/share/share.ts";
import { purgeExpired } from "../core/session/storage.ts";
import { en } from "../i18n/messages/en.ts";
import { PostLink } from "../screens/PostLink.tsx";
import { PrivacyScreen } from "../screens/PrivacyScreen.tsx";
import { preloadScreens, renderScreen } from "../screens/testing.tsx";
import { AnalyticsConsent } from "./AnalyticsConsent.tsx";
import { forgetAnalytics, startAnalytics } from "./analytics.ts";

beforeAll(() => preloadScreens());

const scripts = () => [...document.querySelectorAll<HTMLScriptElement>('script[src*="googletagmanager"]')];
const disabled = () => (window as unknown as Record<string, unknown>)[`ga-disable-${ANALYTICS_MEASUREMENT_ID}`];
const stored = () => localStorage.getItem(ANALYTICS_KEY);
const press = (name: string) => act(() => void fireEvent.click(screen.getByRole("button", { name })));

let stop: () => void;
beforeEach(() => {
  localStorage.clear();
  stop = startAnalytics();
});
afterEach(() => {
  cleanup();
  act(() => forgetAnalytics());
  stop();
  vi.restoreAllMocks();
});

// In order: the script is added once per page, so nothing before "allowing" may add it.
describe("visit measurement", () => {
  it("asks, and requests nothing from Google before an answer or after a refusal", () => {
    renderScreen(<AnalyticsConsent hidden={false} />);
    expect(document.querySelector("[data-analytics-ask]")).not.toBeNull();
    expect(scripts()).toHaveLength(0);
    press(en["analytics.deny"]);
    expect(scripts()).toHaveLength(0);
    expect(stored()).toBe('{"choice":"denied"}');
    expect(document.querySelector("[data-analytics-ask]")).toBeNull();
  });

  it("does not ask during a sitting", () => {
    renderScreen(<AnalyticsConsent hidden />);
    expect(document.querySelector("[data-analytics-ask]")).toBeNull();
  });

  it("allowing loads the container once, with advertising denied; stopping on the privacy page ends it and removes the cookies", () => {
    renderScreen(<PrivacyScreen />, { path: "/privacy" });
    press(en["analytics.allow"]);
    expect(scripts()).toHaveLength(1);
    expect(disabled()).toBe(false);
    const [first] = (window.dataLayer ?? []).map((command) => Array.from(command as ArrayLike<unknown>));
    expect(first).toEqual([
      "consent",
      "default",
      { analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" },
    ]);
    document.cookie = "_ga=1; path=/; domain=tk3.biz";
    document.cookie = "_ga_X=1; path=/";
    document.cookie = "other=1; path=/";
    press(en["analytics.stop"]);
    expect(disabled()).toBe(true);
    expect(document.cookie).toBe("other=1");
    expect(stored()).toBe('{"choice":"denied"}');
    press(en["analytics.allow"]);
    expect(disabled()).toBe(false);
    expect(scripts()).toHaveLength(1);
  });

  it("deleting the saved data stops the measurement and forgets the answer", () => {
    renderScreen(<PrivacyScreen />, { path: "/privacy" });
    press(en["analytics.allow"]);
    press(en["common.deleteData"]);
    const confirm = screen.queryByRole("button", { name: en["common.deleteConfirm.confirm"] });
    if (confirm) act(() => void fireEvent.click(confirm));
    expect(disabled()).toBe(true);
    expect(stored()).toBeNull();
  });

  it("follows an answer given in another tab", () => {
    renderScreen(<PrivacyScreen />, { path: "/privacy" });
    press(en["analytics.allow"]);
    localStorage.setItem(ANALYTICS_KEY, '{"choice":"denied"}');
    act(() => void window.dispatchEvent(new StorageEvent("storage", { key: ANALYTICS_KEY })));
    expect(disabled()).toBe(true);
    expect(screen.getByText(en["analytics.state.off"])).toBeTruthy();
  });

  it("the startup purge keeps an answer and removes anything else under its key", () => {
    localStorage.setItem(ANALYTICS_KEY, '{"choice":"granted"}');
    purgeExpired(Date.now());
    expect(stored()).toBe('{"choice":"granted"}');
    for (const bad of ['{"choice":"yes"}', "null", "x", `{"choice":"granted","pad":"${"x".repeat(80)}"}`]) {
      localStorage.setItem(ANALYTICS_KEY, bad);
      purgeExpired(Date.now());
      expect(stored(), bad).toBeNull();
    }
  });

  it("while measured, the post opens from a button and no address in the page holds its text", () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    const { container } = renderScreen(
      <>
        <AnalyticsConsent hidden={false} />
        <PostLink text="Estimated IQ 100" disabled={false} />
      </>,
    );
    expect(container.querySelector("a[href*='x.com']")).not.toBeNull();
    press(en["analytics.allow"]);
    expect(container.querySelector("a[href*='x.com']")).toBeNull();
    act(() => void fireEvent.click(screen.getByRole("button", { name: new RegExp(en["result.share.open"]) })));
    expect(open).toHaveBeenCalledWith(buildIntentUrl("Estimated IQ 100"), "_blank", "noopener,noreferrer");
  });
});
