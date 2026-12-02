// @vitest-environment jsdom
import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { en } from "../i18n/messages/en.ts";
import { ja } from "../i18n/messages/ja.ts";
import { PrivacyScreen } from "./PrivacyScreen.tsx";
import { renderScreen } from "./testing.tsx";

// Applies to every module this file loads; nothing here saves a session.
vi.mock("../config.ts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../config.ts")>()),
  SESSION_TTL_MS: 48 * 60 * 60 * 1000,
  RESULT_TTL_MS: 30 * 60 * 1000,
  RETAKE_DAYS: 45,
}));

afterEach(cleanup);

function storageParagraph(heading: string): string {
  const section = screen.getByRole("heading", { level: 2, name: heading }).closest("section");
  return section?.querySelector("p")?.textContent ?? "";
}

describe("PrivacyScreen periods", () => {
  it("follow the configured retention", () => {
    const { container } = renderScreen(<PrivacyScreen />, { path: "/privacy" });
    const storage = storageParagraph(en["privacy.storage.heading"]);
    expect(storage).toContain("48 hours");
    expect(storage).toContain("30 minutes");
    expect(container.textContent).not.toMatch(/24|60/);
    cleanup();

    const view = renderScreen(<PrivacyScreen />, { path: "/privacy", locale: "ja" });
    const jaStorage = storageParagraph(ja["privacy.storage.heading"]);
    expect(jaStorage).toContain("48 時間");
    expect(jaStorage).toContain("30 分");
    expect(view.container.textContent).not.toMatch(/24|60/);
  });

  it("take the completion date record's period from RETAKE_DAYS", () => {
    const { container } = renderScreen(<PrivacyScreen />, { path: "/privacy" });
    const record = container.querySelector("[data-retake-record]")?.textContent ?? "";
    expect(record).toContain("after 45 days have passed");
    expect(container.textContent).not.toMatch(/90/);
    cleanup();

    const view = renderScreen(<PrivacyScreen />, { path: "/privacy", locale: "ja" });
    const jaRecord = view.container.querySelector("[data-retake-record]")?.textContent ?? "";
    expect(jaRecord).toContain("45 日が過ぎたあと");
    expect(view.container.textContent).not.toMatch(/90/);
  });
});
