// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PREFS_KEY } from "../core/session/storage.ts";
import { I18nProvider, type Locale } from "../i18n/index.ts";
import { en } from "../i18n/messages/en.ts";
import { ja } from "../i18n/messages/ja.ts";
import { RouterProvider } from "../router/router.tsx";
import { LoadErrorScreen, type LoadErrorScreenProps } from "./LoadErrorScreen.tsx";
import { savedSession, shippedData } from "./testing.tsx";

beforeEach(() => localStorage.clear());
afterEach(cleanup);

/** Renders as the app does when loading fails: with no app state around it. */
function renderLoadError(props: LoadErrorScreenProps, locale: Locale = "en") {
  return render(
    <I18nProvider initialLocale={locale}>
      <RouterProvider>
        <LoadErrorScreen {...props} />
      </RouterProvider>
    </I18nProvider>,
  );
}

function norythiaKeys(): string[] {
  return Object.keys(localStorage).filter((k) => k.startsWith("norythia."));
}

describe("LoadErrorScreen", () => {
  it("offers reload and delete", () => {
    renderLoadError({ onRetry: vi.fn() });
    expect(screen.getAllByRole("button", { name: en["loadError.retry"] })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: en["common.deleteData"] })).toHaveLength(1);
  });

  it("deletes every saved key after confirmation, without reloading", () => {
    savedSession(shippedData());
    localStorage.setItem(PREFS_KEY, JSON.stringify({ locale: "en" }));
    localStorage.setItem("other.app", "kept");
    const before = norythiaKeys();
    expect(before).toHaveLength(2);
    const onRetry = vi.fn();
    renderLoadError({ onRetry });

    fireEvent.click(screen.getByRole("button", { name: en["common.deleteData"] }));
    fireEvent.click(screen.getByRole("button", { name: en["common.cancel"] }));
    expect(norythiaKeys()).toEqual(before);
    expect(localStorage.getItem("other.app")).toBe("kept");
    expect(screen.getByRole("status").textContent).toBe("");

    fireEvent.click(screen.getByRole("button", { name: en["common.deleteData"] }));
    fireEvent.click(screen.getByRole("button", { name: en["common.deleteConfirm.confirm"] }));
    expect(norythiaKeys()).toEqual([]);
    expect(localStorage.getItem("other.app")).toBe("kept");
    expect(screen.getByRole("status").textContent).toBe(en["common.deleted"]);
    expect(onRetry).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: en["loadError.retry"] }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("calls an injected delete only on confirmation", () => {
    const onDelete = vi.fn();
    renderLoadError({ onRetry: vi.fn(), onDelete });
    fireEvent.click(screen.getByRole("button", { name: en["common.deleteData"] }));
    fireEvent.click(screen.getByRole("button", { name: en["common.cancel"] }));
    expect(onDelete).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: en["common.deleteData"] }));
    fireEvent.click(screen.getByRole("button", { name: en["common.deleteConfirm.confirm"] }));
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it("names the button in Japanese", () => {
    renderLoadError({ onRetry: vi.fn() }, "ja");
    expect(screen.getByRole("button", { name: ja["common.deleteData"] })).toBeTruthy();
  });
});
