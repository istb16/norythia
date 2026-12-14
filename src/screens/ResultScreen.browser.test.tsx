import { cleanup, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import "../styles/tokens.css";
import "../styles/global.css";
import { referenceById } from "../core/norms/norms.ts";
import { format } from "../i18n/index.ts";
import { en } from "../i18n/messages/en.ts";
import { ja } from "../i18n/messages/ja.ts";
import { ResultDetailsScreen } from "./ResultDetailsScreen.tsx";
import { ResultScreen } from "./ResultScreen.tsx";
import { finishedSession, renderScreen, shippedData } from "./testing.tsx";

beforeEach(() => {
  localStorage.clear();
});
afterEach(() => {
  cleanup();
});

describe("ResultScreen in a real browser", () => {
  it("operates the age select with the keyboard and updates the age row", async () => {
    const data = shippedData();
    const first = data.scale.norms ? referenceById(data.scale.norms, "jp")?.ageGroups[0] : undefined;
    if (!first) throw new Error("the test data has Japanese age groups");
    // The age select belongs to the Japanese reference, the default in Japanese.
    renderScreen(<ResultScreen />, { path: "/result", data, session: finishedSession(data), locale: "ja" });

    // The age choice is folded away at first; its summary opens it from the keyboard.
    const disclosure = document.querySelector("[data-norm-age-disclosure]") as HTMLDetailsElement;
    expect(disclosure.open).toBe(false);
    const summary = disclosure.querySelector("summary") as HTMLElement;
    summary.focus();
    await userEvent.keyboard("{Enter}");
    await expect.poll(() => disclosure.open).toBe(true);

    const select = screen.getByRole("combobox", { name: ja["norm.age.label"] }) as HTMLSelectElement;
    select.focus();
    expect(document.activeElement).toBe(select);
    expect(select.value).toBe("");

    // Arrow keys on a closed select pick the next option and fire change.
    await userEvent.keyboard("{ArrowDown}");
    await expect.poll(() => select.value).toBe(first.id);
    expect(document.activeElement).toBe(select);

    const heading = format(ja["norm.result.ageRow"], {
      reference: ja["norm.ref.jp.name"],
      ageMin: first.ageMin,
      ageMax: first.ageMax,
    });
    expect(screen.getByRole("heading", { level: 3, name: heading })).toBeTruthy();
    expect(document.querySelector("[data-norm-age]")?.getAttribute("aria-live")).toBe("polite");

    await userEvent.keyboard("{ArrowUp}");
    await expect.poll(() => select.value).toBe("");
    expect(screen.queryByRole("heading", { level: 3, name: heading })).toBeNull();
  });

  it("operates the reference radios with the keyboard", async () => {
    const data = shippedData();
    renderScreen(<ResultDetailsScreen />, { path: "/result/details", data, session: finishedSession(data) });
    const group = screen.getByRole("group", { name: en["norm.switch.legend"] });
    const radios = [...group.querySelectorAll<HTMLInputElement>('input[type="radio"]')];
    const checked = radios.find((radio) => radio.checked);
    if (!checked) throw new Error("no radio is checked");
    const live = document.querySelector("[data-norm-live]");
    const label = (reference: string) => format(en["norm.result.iq"], { reference });
    expect(live?.getAttribute("aria-live")).toBe("polite");
    expect(live?.textContent).toContain(label(en["norm.ref.us.name"]));

    // Tab reaches the checked radio of the group (one tab stop for the group).
    for (let i = 0; i < 20 && document.activeElement !== checked; i += 1) {
      await userEvent.keyboard("{Tab}");
    }
    expect(document.activeElement).toBe(checked);

    // Arrow keys move the selection, and the live region follows it.
    await userEvent.keyboard("{ArrowLeft}");
    await expect.poll(() => radios.find((radio) => radio.checked)).not.toBe(checked);
    const moved = radios.find((radio) => radio.checked);
    expect(document.activeElement).toBe(moved);
    await expect.poll(() => live?.textContent ?? "").toContain(label(en["norm.ref.jp.name"]));
    expect(live?.textContent).not.toContain(label(en["norm.ref.us.name"]));

    await userEvent.keyboard("{ArrowRight}");
    await expect.poll(() => radios.find((radio) => radio.checked)).toBe(checked);
    await expect.poll(() => live?.textContent ?? "").toContain(label(en["norm.ref.us.name"]));
  });
});
