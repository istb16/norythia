// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { App } from "./App.tsx";
import { referenceById } from "./core/norms/norms.ts";
import { formLength, startSession, type Session } from "./core/session/engine.ts";
import { format } from "./i18n/index.ts";
import { en } from "./i18n/messages/en.ts";
import { ja } from "./i18n/messages/ja.ts";
import { PREFS_KEY, SESSION_KEY, purgeExpired } from "./core/session/storage.ts";
import { finishedSession, shippedData, storedSession } from "./screens/testing.tsx";

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem(PREFS_KEY, JSON.stringify({ locale: "en" }));
});
afterEach(cleanup);

function renderApp(path: string) {
  const data = shippedData();
  window.history.replaceState(null, "", path);
  render(<App loadData={() => Promise.resolve(data)} />);
  return data;
}

function main() {
  return within(screen.getByRole("main"));
}

function footerNav() {
  return within(screen.getByRole("navigation", { name: "Site information" }));
}

describe("app flow", () => {
  it("end to end", async () => {
    const data = renderApp("/");
    expect(await screen.findByRole("heading", { level: 1, name: "NORYTHIA" })).toBeTruthy();

    // Top → start
    fireEvent.click(main().getByRole("link", { name: "Begin" }));
    expect(window.location.pathname).toBe("/start");
    const begin = main().getByRole("button", { name: "Go to practice" }) as HTMLButtonElement;
    for (const label of [
      "I am 18 or older",
      "I am in a quiet place and can work without interruption",
      "I understand that my answers and results are processed only in this browser",
    ]) {
      expect(begin.disabled).toBe(true);
      fireEvent.click(main().getByRole("checkbox", { name: label }));
    }
    fireEvent.click(begin);

    // Practice: both items answered, nothing enters the session.
    expect(window.location.pathname).toBe("/practice");
    const started = storedSession();
    expect(started?.responses).toEqual([]);
    for (let i = 0; i < data.practice.items.length; i += 1) {
      fireEvent.click(main().getByRole("radio", { name: "Option 1" }));
      fireEvent.click(main().getByRole("button", { name: "Answer" }));
      const isLast = i === data.practice.items.length - 1;
      fireEvent.click(main().getByRole("button", { name: isLast ? "Start the test" : "Next practice item" }));
    }

    // Test: practice left no trace and the first item matches a session without practice.
    expect(window.location.pathname).toBe("/test");
    const atTest = storedSession();
    expect(atTest?.responses).toEqual([]);
    const seed = atTest?.seed ?? -1;
    expect(atTest?.currentItemId).toBe(startSession(data, seed, 0, "standard").currentItemId);

    let answered = 0;
    while (window.location.pathname === "/test") {
      expect(main().getByRole("heading", { level: 1 }).textContent).toBe(`Item ${answered + 1}`);
      fireEvent.click(main().getByRole("radio", { name: "Option 1" }));
      fireEvent.click(main().getByRole("button", { name: "Submit answer" }));
      answered += 1;
      expect(answered).toBeLessThanOrEqual(formLength(data, "standard"));
    }
    expect(answered).toBe(64);
    expect(storedSession()?.status).toBe("finished");
    expect(storedSession()?.responses).toHaveLength(formLength(data, "standard"));

    // Complete → result → delete.
    expect(window.location.pathname).toBe("/complete");
    fireEvent.click(main().getByRole("link", { name: "View result" }));
    expect(window.location.pathname).toBe("/result");
    expect(main().getByRole("heading", { level: 1, name: "Result" })).toBeTruthy();

    // In English the estimate block is relative to US adults, without the
    // deviation score or the age select.
    const norms = data.scale.norms;
    const us = norms ? referenceById(norms, "us") : undefined;
    if (!us) throw new Error("the test data has the US reference");
    expect(
      main().getByRole("heading", {
        level: 2,
        name: format(en["norm.result.heading"], {
          reference: en["norm.ref.us.name"],
          ageMin: us.population.ageMin,
          ageMax: us.population.ageMax,
        }),
      }),
    ).toBeTruthy();
    expect(main().getByText(format(en["norm.result.iq"], { reference: en["norm.ref.us.name"] }))).toBeTruthy();
    expect(screen.queryByText(/deviation score/i)).toBeNull();
    expect(main().queryByRole("combobox")).toBeNull();

    fireEvent.click(main().getByRole("button", { name: "Delete saved data" }));
    fireEvent.click(main().getByRole("button", { name: "Delete" }));
    expect(localStorage.length).toBe(0);
    expect(window.location.pathname).toBe("/");
    expect(main().getByRole("heading", { level: 1, name: "NORYTHIA" })).toBeTruthy();
  });

  it("short form, then continuing to the whole form", async () => {
    const data = renderApp("/");
    await screen.findByRole("heading", { level: 1, name: "NORYTHIA" });

    fireEvent.click(main().getByRole("link", { name: en["top.startShort"] }));
    expect(window.location.pathname).toBe("/start/short");
    for (const label of [
      "I am 18 or older",
      "I am in a quiet place and can work without interruption",
      "I understand that my answers and results are processed only in this browser",
    ]) {
      fireEvent.click(main().getByRole("checkbox", { name: label }));
    }
    fireEvent.click(main().getByRole("button", { name: "Go to practice" }));
    for (let i = 0; i < data.practice.items.length; i += 1) {
      fireEvent.click(main().getByRole("radio", { name: "Option 1" }));
      fireEvent.click(main().getByRole("button", { name: "Answer" }));
      const isLast = i === data.practice.items.length - 1;
      fireEvent.click(main().getByRole("button", { name: isLast ? "Start the test" : "Next practice item" }));
    }

    const answerAll = () => {
      let answered = 0;
      while (window.location.pathname === "/test") {
        fireEvent.click(main().getByRole("radio", { name: "Option 1" }));
        fireEvent.click(main().getByRole("button", { name: "Submit answer" }));
        answered += 1;
        expect(answered).toBeLessThanOrEqual(formLength(data, "standard"));
      }
      return answered;
    };
    expect(answerAll()).toBe(formLength(data, "short"));
    expect(storedSession()).toMatchObject({ mode: "short", status: "finished" });

    fireEvent.click(main().getByRole("link", { name: "View result" }));
    expect(window.location.pathname).toBe("/result");
    expect(main().getByText("Version: Short (24 items answered)")).toBeTruthy();

    fireEvent.click(main().getByRole("button", { name: format(en["result.extend.begin"], { count: 40 }) }));
    expect(window.location.pathname).toBe("/test");
    expect(main().getByText("Item 25 of 64")).toBeTruthy();
    expect(answerAll()).toBe(40);
    expect(storedSession()).toMatchObject({ mode: "standard", extended: true, status: "finished" });
    expect(storedSession()?.responses).toHaveLength(64);

    fireEvent.click(main().getByRole("link", { name: "View result" }));
    expect(main().getByText("Version: Standard (64 items answered)")).toBeTruthy();
    expect(main().queryByRole("button", { name: /Continue with the remaining/ })).toBeNull();
  });

  it("a session saved by the previous release is removed with the notice", async () => {
    const data = shippedData();
    // The previous release stored no version fields.
    const old: Partial<Session> = { ...finishedSession(data), dataVersion: "2026.11.30-4", updatedAt: Date.now() };
    delete old.mode;
    delete old.extended;
    localStorage.setItem(SESSION_KEY, JSON.stringify(old));
    purgeExpired(Date.now());
    expect(localStorage.getItem(SESSION_KEY)).not.toBeNull();
    renderApp("/");
    await screen.findByRole("heading", { level: 1, name: "NORYTHIA" });
    expect(main().getByText(en["notice.sessionDiscarded"])).toBeTruthy();
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it("ja flow carries the age group to details", async () => {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ locale: "ja" }));
    const data = shippedData();
    finishedSession(data);
    renderApp("/result");
    await screen.findByRole("heading", { level: 1, name: ja["result.title"] });
    const jp = data.scale.norms ? referenceById(data.scale.norms, "jp") : undefined;
    const band = jp?.ageGroups[2];
    if (!jp || !band) throw new Error("the test data has Japanese age groups");

    const storedBefore = { ...localStorage };
    fireEvent.change(main().getByRole("combobox", { name: ja["norm.age.label"] }), { target: { value: band.id } });
    fireEvent.click(main().getByRole("link", { name: ja["result.details"] }));
    expect(window.location.pathname).toBe("/result/details");

    const rowHeading = format(ja["norm.result.ageRow"], {
      reference: ja["norm.ref.jp.name"],
      ageMin: band.ageMin,
      ageMax: band.ageMax,
    });
    expect(main().getByRole("heading", { level: 4, name: rowHeading })).toBeTruthy();
    expect(document.querySelector("[data-norm-scope]")?.textContent).toBe(
      format(ja["norm.details.sensitivity.scope.age"], { ageMin: band.ageMin, ageMax: band.ageMax }),
    );
    // Nothing about the age group was stored or put in the URL.
    expect({ ...localStorage }).toEqual(storedBefore);
    expect(window.location.search).toBe("");
    expect(JSON.stringify({ ...localStorage })).not.toContain(band.id);

    // Back on the result, the same age group is still chosen.
    fireEvent.click(main().getByRole("link", { name: ja["details.back"] }));
    expect((main().getByRole("combobox", { name: ja["norm.age.label"] }) as HTMLSelectElement).value).toBe(band.id);
  });

  it("sources links", async () => {
    const sourcesHeading = { level: 1, name: "Sources and method" } as const;

    renderApp("/");
    await screen.findByRole("heading", { level: 1, name: "NORYTHIA" });
    fireEvent.click(footerNav().getByRole("link", { name: "Sources and method" }));
    expect(window.location.pathname).toBe("/sources");
    expect(main().getByRole("heading", sourcesHeading)).toBeTruthy();
    cleanup();

    renderApp("/about");
    await screen.findByRole("heading", { level: 1, name: "About the measurement" });
    fireEvent.click(main().getByRole("link", { name: "Sources and method in detail" }));
    expect(window.location.pathname).toBe("/sources");
    expect(main().getByRole("heading", sourcesHeading)).toBeTruthy();
    cleanup();

    finishedSession(shippedData());
    renderApp("/result/details");
    await screen.findByRole("heading", { level: 1, name: "Detailed explanation" });
    fireEvent.click(main().getByRole("link", { name: "How it is computed, and sources" }));
    expect(window.location.pathname).toBe("/sources");
    expect(main().getByRole("heading", sourcesHeading)).toBeTruthy();
  });
});
