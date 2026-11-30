import { cleanup, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import "../styles/tokens.css";
import "../styles/global.css";
import { format } from "../i18n/index.ts";
import { en } from "../i18n/messages/en.ts";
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
    const first = data.scale.norms?.ageGroups[0];
    if (!first) throw new Error("the shipped scale has age groups");
    renderScreen(<ResultScreen />, { path: "/result", data, session: finishedSession(data) });

    const select = screen.getByRole("combobox", { name: en["norm.age.label"] }) as HTMLSelectElement;
    select.focus();
    expect(document.activeElement).toBe(select);
    expect(select.value).toBe("");

    // Arrow keys on a closed select pick the next option and fire change.
    await userEvent.keyboard("{ArrowDown}");
    await expect.poll(() => select.value).toBe(first.id);
    expect(document.activeElement).toBe(select);

    const heading = format(en["norm.result.ageRow"], { ageMin: first.ageMin, ageMax: first.ageMax });
    expect(screen.getByRole("heading", { level: 3, name: heading })).toBeTruthy();
    expect(document.querySelector("[data-norm-age]")?.getAttribute("aria-live")).toBe("polite");

    await userEvent.keyboard("{ArrowUp}");
    await expect.poll(() => select.value).toBe("");
    expect(screen.queryByRole("heading", { level: 3, name: heading })).toBeNull();
  });
});
