// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "./App.tsx";
import { referenceById } from "./core/norms/norms.ts";
import { formLength, startSession, type Session } from "./core/session/engine.ts";
import { format } from "./i18n/index.ts";
import { en } from "./i18n/messages/en.ts";
import { ja } from "./i18n/messages/ja.ts";
import { PREFS_KEY, SESSION_KEY, purgeExpired } from "./core/session/storage.ts";
import { finishedSession, savedSession, shippedData, sspanFetch, storedSession, preloadScreens } from "./screens/testing.tsx";

// Test screens load on demand (#74); load them once so routes render at once.
beforeAll(() => preloadScreens());

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem(PREFS_KEY, JSON.stringify({ locale: "en" }));
  // The shipped registry loads the symmetry span files through fetch.
  vi.stubGlobal("fetch", sspanFetch);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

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
  // Answers all 64 items: about a second alone, over the default 5 s when the whole suite runs in parallel.
  it("end to end", { timeout: 20_000 }, async () => {
    const data = renderApp("/");
    expect(await screen.findByRole("heading", { level: 1, name: en["std.hero.title"] })).toBeTruthy();

    // Top → each task on its own (#18) → the figural task's start
    fireEvent.click(main().getByRole("link", { name: new RegExp(en["std.more.tasks.title"]) }));
    await screen.findByRole("heading", { level: 1, name: en["std.tasks.title"] });
    fireEvent.click(within(document.querySelector('[data-test-card="matrix"]') as HTMLElement).getByRole("link", { name: "Begin the Detailed form" }));
    expect(window.location.pathname).toBe("/start");
    const begin = main().getByRole("button", { name: "Go to practice" }) as HTMLButtonElement;
    expect(main().getAllByRole("checkbox")).toHaveLength(2);
    for (const label of [
      "I am 18 or older",
      en["start.consent.unaided"],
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
      expect(main().getByRole("heading", { level: 1 }).textContent).toBe(`Item ${answered + 1} of 64`);
      fireEvent.click(main().getByRole("radio", { name: "Option 1" }));
      fireEvent.click(main().getByRole("button", { name: "Submit answer" }));
      answered += 1;
      expect(answered).toBeLessThanOrEqual(formLength(data, "standard"));
    }
    expect(answered).toBe(64);
    expect(storedSession()?.status).toBe("finished");
    expect(storedSession()?.responses).toHaveLength(formLength(data, "standard"));

    // Straight to the result → privacy → delete.
    expect(window.location.pathname).toBe("/result");
    expect(main().getByRole("heading", { level: 1, name: "Result: Figural reasoning tasks" })).toBeTruthy();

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

    expect(main().getByRole("button", { name: /delete/i })).toBeTruthy();

    fireEvent.click(footerNav().getByRole("link", { name: "Privacy and terms" }));
    expect(window.location.pathname).toBe("/privacy");
    fireEvent.click(main().getByRole("button", { name: en["common.deleteData"] }));
    fireEvent.click(main().getByRole("button", { name: "Delete" }));
    expect(localStorage.length).toBe(0);
    expect(window.location.pathname).toBe("/privacy");
    expect(main().getByRole("status").textContent).toBe(en["common.deleted"]);

    fireEvent.click(screen.getByRole("link", { name: en["header.home"] }));
    expect(window.location.pathname).toBe("/");
    expect(main().getByRole("heading", { level: 1, name: en["std.hero.title"] })).toBeTruthy();
    expect(main().queryByRole("link", { name: en["top.result.view"] })).toBeNull();
    expect(main().queryByRole("heading", { name: en["top.result.heading"] })).toBeNull();
    expect(main().queryByRole("heading", { name: en["top.resume.heading"] })).toBeNull();
  });

  it("has the delete button only on /privacy, under a result, and in the footer during practice and the test", async () => {
    const paths = ["/", "/start", "/start/short", "/practice", "/test", "/about", "/sources", "/result", "/result/details"];
    for (const [locale, label] of [
      ["en", en["common.deleteData"]],
      ["ja", ja["common.deleteData"]],
    ] as const) {
      for (const path of [...paths, ...(locale === "ja" ? ["/privacy"] : [])]) {
        localStorage.clear();
        localStorage.setItem(PREFS_KEY, JSON.stringify({ locale }));
        if (path === "/practice" || path === "/test") savedSession(shippedData());
        else finishedSession(shippedData());
        renderApp(path);
        await screen.findByRole("heading", { level: 1 });
        const where = `${locale} ${path}`;
        const found = screen.queryAllByRole("button", { name: new RegExp(`${label}|delete|削除`, "i") });
        if (path === "/privacy" || path === "/result") {
          expect(window.location.pathname, where).toBe(path);
          expect(found, where).toHaveLength(1);
          expect(screen.getByRole("contentinfo").contains(found[0]!), where).toBe(false);
        } else if (path === "/practice" || path === "/test") {
          expect(window.location.pathname, where).toBe(path);
          expect(found, where).toHaveLength(1);
          expect(screen.getByRole("contentinfo").contains(found[0]!), where).toBe(true);
        } else {
          expect(window.location.pathname, where).toBe(path);
          expect(found, where).toHaveLength(0);
        }
        cleanup();
      }
    }

    localStorage.clear();
    localStorage.setItem(PREFS_KEY, JSON.stringify({ locale: "en" }));
    finishedSession(shippedData());
    renderApp("/privacy");
    await screen.findByRole("heading", { level: 1, name: en["privacy.title"] });
    const buttons = screen.getAllByRole("button", { name: en["common.deleteData"] });
    expect(buttons).toHaveLength(1);
    expect(screen.getByRole("main").contains(buttons[0]!)).toBe(true);
  });

  it("shows no delete button while the data is loading", () => {
    window.history.replaceState(null, "", "/");
    render(<App loadData={() => new Promise(() => {})} />);
    expect(screen.getByRole("status").textContent).toBe(en["app.loading"]);
    expect(screen.queryByRole("button", { name: /delete/i })).toBeNull();
  });

  it("offers reload and delete when the data cannot be loaded", async () => {
    const data = shippedData();
    finishedSession(data);
    localStorage.setItem("other.app", "kept");
    window.history.replaceState(null, "", "/");
    render(<App loadData={() => Promise.reject(new Error("offline"))} />);
    await screen.findByRole("heading", { level: 1, name: en["loadError.title"] });

    expect(main().getAllByRole("button", { name: en["loadError.retry"] })).toHaveLength(1);
    expect(main().getAllByRole("button", { name: en["common.deleteData"] })).toHaveLength(1);
    const footer = within(screen.getByRole("contentinfo"));
    expect(footer.queryByRole("button")).toBeNull();
    for (const name of [en["footer.about"], en["footer.sources"], en["footer.privacy"]]) {
      expect(footer.getByRole("link", { name })).toBeTruthy();
    }

    fireEvent.click(main().getByRole("button", { name: en["common.deleteData"] }));
    fireEvent.click(main().getByRole("button", { name: en["common.deleteConfirm.confirm"] }));
    expect(Object.keys(localStorage).filter((k) => k.startsWith("norythia."))).toEqual([]);
    expect(localStorage.getItem("other.app")).toBe("kept");
    expect(main().getByRole("status").textContent).toBe(en["common.deleted"]);
  });

  describe("when a symmetry span file cannot be loaded", () => {
    const itemsPath = "/data/symmetry-span/items.v1.json";
    const cases: [string, (input: RequestInfo | URL) => Promise<Response>][] = [
      ["a missing file", (input) => (urlPath(input) === itemsPath ? Promise.resolve(new Response("", { status: 404 })) : sspanFetch(input))],
      [
        "invalid JSON",
        (input) => (urlPath(input) === itemsPath ? Promise.resolve(new Response("{not json", { status: 200 })) : sspanFetch(input)),
      ],
      [
        "a version that does not match the manifest",
        (input) =>
          urlPath(input) === itemsPath
            ? Promise.resolve(new Response(JSON.stringify({ schemaVersion: 1, dataVersion: "0000.00.00-0" }), { status: 200 }))
            : sspanFetch(input),
      ],
    ];

    function urlPath(input: RequestInfo | URL): string {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      return new URL(url, "http://localhost").pathname;
    }

    it.each(cases)("%s shows the load-error screen with reload and delete, not the top page", async (_name, failing) => {
      vi.stubGlobal("fetch", failing);
      localStorage.setItem("other.app", "kept");
      window.history.replaceState(null, "", "/");
      render(<App loadData={() => Promise.resolve(shippedData())} />);
      await screen.findByRole("heading", { level: 1, name: en["loadError.title"] });
      expect(main().getAllByRole("button", { name: en["loadError.retry"] })).toHaveLength(1);
      expect(main().getAllByRole("button", { name: en["common.deleteData"] })).toHaveLength(1);
      expect(screen.queryByRole("heading", { level: 1, name: en["std.hero.title"] })).toBeNull();
      fireEvent.click(main().getByRole("button", { name: en["common.deleteData"] }));
      fireEvent.click(main().getByRole("button", { name: en["common.deleteConfirm.confirm"] }));
      expect(Object.keys(localStorage).filter((k) => k.startsWith("norythia."))).toEqual([]);
      expect(localStorage.getItem("other.app")).toBe("kept");
    });
  });

  it("short form, then continuing to the whole form", { timeout: 20_000 }, async () => {
    const data = renderApp("/");
    await screen.findByRole("heading", { level: 1, name: en["std.hero.title"] });

    // The figural task's card on the tasks page (#18).
    fireEvent.click(main().getByRole("link", { name: new RegExp(en["std.more.tasks.title"]) }));
    await screen.findByRole("heading", { level: 1, name: en["std.tasks.title"] });
    fireEvent.click(within(document.querySelector('[data-test-card="matrix"]') as HTMLElement).getByRole("link", { name: en["top.startShort"] }));
    expect(window.location.pathname).toBe("/start/short");
    expect(main().getAllByRole("checkbox")).toHaveLength(2);
    for (const label of [
      "I am 18 or older",
      en["start.consent.unaided"],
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

    expect(window.location.pathname).toBe("/result");
    expect(main().getByText("Version: Standard (24 items answered)")).toBeTruthy();

    fireEvent.click(main().getByRole("button", { name: format(en["result.extend.begin"], { count: 40 }) }));
    expect(window.location.pathname).toBe("/test");
    expect(main().getByText("Item 25 of 64")).toBeTruthy();
    expect(answerAll()).toBe(40);
    expect(storedSession()).toMatchObject({ mode: "standard", extended: true, status: "finished" });
    expect(storedSession()?.responses).toHaveLength(64);

    expect(window.location.pathname).toBe("/result");
    expect(main().getByText("Version: Detailed (64 items answered)")).toBeTruthy();
    expect(main().queryByRole("button", { name: /Continue with the remaining/ })).toBeNull();
  });

  it("a session saved by the previous release is removed with the notice", async () => {
    const data = shippedData();
    // The previous release stored no version fields.
    const old: Partial<Session> = { ...finishedSession(data), dataVersion: "2026.11.30-4", updatedAt: Date.now() };
    expect(old.dataVersion).not.toBe(data.manifest.dataVersion);
    delete old.mode;
    delete old.extended;
    localStorage.setItem(SESSION_KEY, JSON.stringify(old));
    purgeExpired(Date.now());
    expect(localStorage.getItem(SESSION_KEY)).not.toBeNull();
    renderApp("/");
    await screen.findByRole("heading", { level: 1, name: en["std.hero.title"] });
    expect(main().getByText(en["notice.sessionDiscarded"])).toBeTruthy();
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it("ja flow carries the age group to details", async () => {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ locale: "ja" }));
    const data = shippedData();
    finishedSession(data);
    renderApp("/result");
    await screen.findByRole("heading", { level: 1, name: format(ja["result.titleNamed"], { name: ja["test.matrix.name"] }) });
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
    await screen.findByRole("heading", { level: 1, name: en["std.hero.title"] });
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
