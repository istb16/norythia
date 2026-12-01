// @vitest-environment jsdom
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { format } from "../i18n/index.ts";
import { en } from "../i18n/messages/en.ts";
import { ja } from "../i18n/messages/ja.ts";
import { StartScreen } from "./StartScreen.tsx";
import { renderScreen, shippedData, storedSession } from "./testing.tsx";

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe("StartScreen", () => {
  it("consent gate", () => {
    renderScreen(<StartScreen />, { path: "/start" });
    const begin = screen.getByRole("button", { name: "Go to practice" }) as HTMLButtonElement;
    const boxes = ["I am 18 or older", "I am in a quiet place and can work without interruption"].map((name) =>
      screen.getByRole("checkbox", { name }),
    );
    expect(screen.getAllByRole("checkbox")).toHaveLength(2);
    expect(screen.queryByRole("checkbox", { name: /understand/ })).toBeNull();

    expect(begin.disabled).toBe(true);
    fireEvent.click(boxes[0]!);
    expect(begin.disabled).toBe(true);
    fireEvent.click(boxes[1]!);
    expect(begin.disabled).toBe(false);
    fireEvent.click(boxes[1]!);
    expect(begin.disabled).toBe(true);
    fireEvent.click(begin);
    expect(storedSession()).toBeNull();

    fireEvent.click(boxes[1]!);
    fireEvent.click(begin);
    const session = storedSession();
    expect(session?.consent).toBe(true);
    expect(session?.responses).toEqual([]);
    expect(window.location.pathname).toBe("/practice");
  });

  it("shows the item limit, the item count and how items are chosen", () => {
    renderScreen(<StartScreen />, { path: "/start" });
    expect(screen.getByText(/limit of 30 seconds/)).toBeTruthy();
    expect(
      screen.getByText("The 64 items are chosen one at a time from your answers so far. You cannot go back to an earlier item."),
    ).toBeTruthy();
    expect(
      screen.getByText("Answering the test takes at most 32 minutes, plus time for the practice and instructions."),
    ).toBeTruthy();
    expect(screen.queryByText(/based on your answers/)).toBeNull();
    expect(screen.getByText("You are about to begin the Standard form (64 items).")).toBeTruthy();
    expect(screen.queryByText(/The Short form is/)).toBeNull();
  });

  it("short form: its count, time and notice, and a stored short session", () => {
    renderScreen(<StartScreen mode="short" />, { path: "/start/short" });
    expect(screen.getByText("You are about to begin the Short form (24 items).")).toBeTruthy();
    expect(
      screen.getByText("The 24 items are chosen one at a time from your answers so far. You cannot go back to an earlier item."),
    ).toBeTruthy();
    expect(screen.getByText(/at most 12 minutes/)).toBeTruthy();
    const items = screen.getAllByRole("listitem").map((li) => li.textContent);
    const notice = format(en["start.notice.short"], { count: 24, standardCount: 64, remaining: 40 });
    // Right after the order notice.
    expect(items[items.indexOf(notice) - 1]).toMatch(/^The 24 items are chosen/);

    for (const name of ["I am 18 or older", "I am in a quiet place and can work without interruption"]) {
      fireEvent.click(screen.getByRole("checkbox", { name }));
    }
    fireEvent.click(screen.getByRole("button", { name: "Go to practice" }));
    expect(storedSession()).toMatchObject({ mode: "short", extended: false, status: "in-progress" });
  });

  it("states once that nothing is sent to a server, with a link to /privacy", () => {
    for (const [mode, path] of [
      ["standard", "/start"],
      ["short", "/start/short"],
    ] as const) {
      const { container } = renderScreen(<StartScreen mode={mode} />, { path });
      const items = screen.getAllByRole("listitem");
      const local = items.filter((li) => li.textContent?.includes(en["start.notice.local"]));
      expect(local, mode).toHaveLength(1);
      expect(items.filter((li) => /server/.test(li.textContent ?? "")), mode).toEqual(local);
      const link = within(local[0]!).getByRole("link", { name: en["start.notice.privacyLink"] });
      expect(link.getAttribute("href"), mode).toBe("/privacy");
      expect(en["start.notice.separator"]).toBe(" ");
      expect(local[0]!.textContent, mode).toBe(
        en["start.notice.local"] + en["start.notice.separator"] + en["start.notice.privacyLink"],
      );
      expect(container.textContent, mode).not.toMatch(/24 hours|1 hour|shared device|access logs|IP address/);
      cleanup();
    }

    renderScreen(<StartScreen />, { path: "/start", locale: "ja" });
    const items = screen.getAllByRole("listitem");
    const local = items.filter((li) => /サーバー/.test(li.textContent ?? ""));
    expect(local).toHaveLength(1);
    expect(ja["start.notice.separator"]).toBe("");
    expect(local[0]!.textContent).toBe(
      ja["start.notice.local"] + ja["start.notice.separator"] + ja["start.notice.privacyLink"],
    );
  });

  it("short form follows a modified shortItems", () => {
    const data = shippedData();
    const two = { ...data, model: { ...data.model, cat: { ...data.model.cat, shortItems: 16 } } };
    renderScreen(<StartScreen mode="short" />, { path: "/start/short", data: two, locale: "ja" });
    expect(screen.getByText("短縮版（全 16 問）で始めます。")).toBeTruthy();
    expect(screen.getByText(/最大 8 分/)).toBeTruthy();
    expect(screen.getByText(/残りの 48 問/)).toBeTruthy();
  });

  it("computes the answering time from the loaded limit and item count", () => {
    const data = shippedData();
    const slower = { ...data, model: { ...data.model, timing: { ...data.model.timing, itemSeconds: 45 } } };
    renderScreen(<StartScreen />, { path: "/start", data: slower });
    // 64 items × 45 s = 48 min.
    expect(screen.getByText(/at most 48 minutes/)).toBeTruthy();
    expect(screen.queryByText(/at most 32 minutes/)).toBeNull();
  });
});
