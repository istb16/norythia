// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { AppRoutes } from "../App.tsx";
import { RESULT_TTL_MS, RETAKE_DAYS, SESSION_TTL_MS } from "../config.ts";
import { HISTORY_KEY, PREFS_KEY, recordCompletion, utcDay } from "../core/session/storage.ts";
import { en } from "../i18n/messages/en.ts";
import { ja } from "../i18n/messages/ja.ts";
import { navigate } from "../router/router.tsx";
import { PrivacyScreen } from "./PrivacyScreen.tsx";
import { finishedSession, renderScreen, savedSession, shippedData, preloadScreens } from "./testing.tsx";

// Test screens load on demand (#74); load them once so routes render at once.
beforeAll(() => preloadScreens());

beforeEach(() => localStorage.clear());
afterEach(cleanup);

function norythiaKeys(): string[] {
  return Object.keys(localStorage).filter((k) => k.startsWith("norythia."));
}

function storageParagraph(heading: string): string {
  const section = screen.getByRole("heading", { level: 2, name: heading }).closest("section");
  return section?.querySelector("p")?.textContent ?? "";
}

describe("PrivacyScreen", () => {
  it("has the six sections, filled periods and no shared-device appeal", () => {
    const { container } = renderScreen(<PrivacyScreen />, { path: "/privacy" });
    const headings = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(headings).toEqual([
      en["privacy.local.heading"],
      en["privacy.storage.heading"],
      en["privacy.logs.heading"],
      en["privacy.analytics.heading"],
      en["privacy.terms.heading"],
      en["privacy.delete.heading"],
    ]);
    expect(container.textContent).not.toMatch(/\{\w+\}/);
    expect(container.textContent).not.toMatch(/shared device/i);
    const storage = storageParagraph(en["privacy.storage.heading"]);
    expect(storage).toContain(`${SESSION_TTL_MS / 3_600_000} hours`);
    expect(storage).toContain(`${RESULT_TTL_MS / 60_000} minutes`);
    expect(storage).toMatch(/next time you open/);
    const record = container.querySelector("[data-retake-record]")?.textContent ?? "";
    expect(record).toBe(en["privacy.storage.retake"].replace("{retakeDays}", String(RETAKE_DAYS)));
    expect(storage).toContain("completion date record");
  });

  it("the configured periods are whole hours and minutes", () => {
    expect(Number.isInteger(SESSION_TTL_MS / 3_600_000)).toBe(true);
    expect(Number.isInteger(RESULT_TTL_MS / 60_000)).toBe(true);
  });

  it("ja states the periods and removal at the next visit", () => {
    const { container } = renderScreen(<PrivacyScreen />, { path: "/privacy", locale: "ja" });
    const storage = storageParagraph(ja["privacy.storage.heading"]);
    expect(storage).toContain(`${SESSION_TTL_MS / 3_600_000} 時間`);
    expect(storage).toContain(`${RESULT_TTL_MS / 60_000} 分`);
    expect(storage).toMatch(/次にこのサイトを開いたとき/);
    expect(container.textContent).not.toMatch(/\{\w+\}/);
    expect(container.textContent).not.toMatch(/共有の端末/);
  });

  it("delete removes the saved keys after confirmation and stays on the page", () => {
    const data = shippedData();
    const session = finishedSession(data);
    localStorage.setItem(PREFS_KEY, JSON.stringify({ locale: "en" }));
    recordCompletion(utcDay(Date.now()), "standard", Date.now());
    localStorage.setItem("other.app", "kept");
    renderScreen(<AppRoutes />, { path: "/privacy", data, session });
    expect(norythiaKeys()).toHaveLength(3);
    expect(localStorage.getItem(HISTORY_KEY)).not.toBeNull();

    fireEvent.click(screen.getByRole("button", { name: en["common.deleteData"] }));
    fireEvent.click(screen.getByRole("button", { name: en["common.cancel"] }));
    expect(norythiaKeys()).toHaveLength(3);
    expect(screen.getByRole("status").textContent).toBe("");

    fireEvent.click(screen.getByRole("button", { name: en["common.deleteData"] }));
    fireEvent.click(screen.getByRole("button", { name: en["common.deleteConfirm.confirm"] }));
    expect(norythiaKeys()).toEqual([]);
    expect(localStorage.getItem("other.app")).toBe("kept");
    expect(window.location.pathname).toBe("/privacy");
    expect(screen.getByRole("status").textContent).toBe(en["common.deleted"]);
  });

  it("delete clears a finished result from memory", () => {
    const data = shippedData();
    const session = finishedSession(data);
    renderScreen(<AppRoutes />, { path: "/privacy", data, session });
    fireEvent.click(screen.getByRole("button", { name: en["common.deleteData"] }));
    fireEvent.click(screen.getByRole("button", { name: en["common.deleteConfirm.confirm"] }));

    act(() => navigate("/result"));
    expect(window.location.pathname).toBe("/");
    expect(screen.getByRole("heading", { level: 1, name: en["std.hero.title"] })).toBeTruthy();
    expect(screen.queryByText(en["top.result.heading"])).toBeNull();
    expect(screen.queryByText(en["top.resume.heading"])).toBeNull();
  });

  it("delete clears an in-progress session from memory", () => {
    const data = shippedData();
    const session = savedSession(data);
    renderScreen(<AppRoutes />, { path: "/privacy", data, session });
    fireEvent.click(screen.getByRole("button", { name: en["common.deleteData"] }));
    fireEvent.click(screen.getByRole("button", { name: en["common.deleteConfirm.confirm"] }));

    act(() => navigate("/test"));
    expect(window.location.pathname).toBe("/start");
    act(() => navigate("/"));
    expect(screen.getByRole("heading", { level: 1, name: en["std.hero.title"] })).toBeTruthy();
    expect(screen.queryByText(en["top.resume.heading"])).toBeNull();
  });
});
