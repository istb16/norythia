// @vitest-environment jsdom
// @vitest-environment-options { "url": "https://norythia.tk3.biz/" }
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import candidatesJson from "../../public/data/candidates/items.v1.json";
import { App } from "../App.tsx";
import { CONTRIBUTION_KEY, PREFS_KEY } from "../core/battery/keys.ts";
import { newRun, readRun, saveRun, withBegun } from "../core/battery/run.ts";
import type { BaseSession } from "../core/battery/types.ts";
import { DOCUMENT_FIELDS, type DocumentField } from "../core/contribution/document.ts";
import { parseContribution, showNumber } from "../core/contribution/record.ts";
import { playMrot } from "../core/mental-rotation/testing.ts";
import { playScode } from "../core/symbol-coding/testing.ts";
import { playSspan } from "../core/symmetry-span/testing.ts";
import { playVocab } from "../core/vocabulary/testing.ts";
import type { Session } from "../core/session/engine.ts";
import { recordCompletion, utcDay } from "../core/session/storage.ts";
import { en } from "../i18n/messages/en.ts";
import { CombinedScreen } from "../screens/CombinedScreen.tsx";
import {
  finishedSession,
  mrotShippedData,
  mrotSlot,
  preloadScreens,
  rapidSession,
  renderScreen,
  scodeShippedData,
  scodeSlot,
  shippedData,
  sspanFetch,
  sspanShippedData,
  sspanSlot,
  vocabShippedData,
  vocabSlot,
} from "../screens/testing.tsx";
import { ContributionResult } from "./ContributionResult.tsx";
import { beginContribution, continueContribution, deleteContribution, startContribution, updateContribution } from "./contribution.ts";

vi.mock(import("../config.ts"), async (original) => ({ ...(await original()), CONTRIBUTION_STORE: { projectId: "p", apiKey: "k" } }));

beforeAll(() => preloadScreens());

type Call = { readonly url: string; readonly method: string; readonly body: string };
let calls: Call[] = [];
let storeStatus = 200;
let candidates: unknown = candidatesJson;
/** What the store and the candidate items wait for before they answer. */
let storeGate: Promise<void> = Promise.resolve();
let candidatesGate: Promise<void> = Promise.resolve();
let stop: (() => void) | null = null;

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem(PREFS_KEY, JSON.stringify({ locale: "en" }));
  calls = [];
  storeStatus = 200;
  candidates = candidatesJson;
  storeGate = Promise.resolve();
  candidatesGate = Promise.resolve();
  vi.stubGlobal("fetch", (input: string, init?: RequestInit) => {
    if (input.startsWith("https://firestore.googleapis.com/")) {
      calls.push({ url: input, method: init?.method ?? "GET", body: String(init?.body ?? "") });
      return storeGate.then(() => json({}, storeStatus));
    }
    if (input === "/data/candidates/items.v1.json") return candidatesGate.then(() => json(candidates, candidates === null ? 500 : 200));
    return sspanFetch(input);
  });
});
afterEach(() => {
  cleanup();
  stop?.();
  stop = null;
  vi.unstubAllGlobals();
});

function open(path: string) {
  window.history.replaceState(null, "", path);
  stop = startContribution();
  render(<App loadData={() => Promise.resolve(shippedData())} />);
}

const record = () => parseContribution(localStorage.getItem(CONTRIBUTION_KEY));
const button = (name: string) => screen.getByRole("button", { name });
const heading = (name: string) => screen.findByRole("heading", { level: 1, name });

/** The simple mode's run with its figural task just finished, contributing or not. */
function finishRun(session: Session, contributing = true): void {
  const now = Date.now();
  saveRun({ ...withBegun(newRun(now - 60_000, true, "simple"), "matrix", session, now - 50_000), finishedAt: now, updatedAt: now });
  if (!contributing) return;
  beginContribution();
  updateContribution(record()?.current?.number ?? "", { about: { age: "30-39", sex: "na", education: "college" } });
}

describe("before the start", () => {
  it("offers contributing apart from the two checks, unset, and the start needs only the checks", async () => {
    open("/simple");
    const offer = await screen.findByRole("checkbox", { name: en["contribute.offer.label"] });
    expect((offer as HTMLInputElement).checked).toBe(false);
    for (const box of screen.getAllByRole("checkbox")) if (box !== offer) fireEvent.click(box);
    fireEvent.click(button(en["std.run.begin"]));
    expect(window.location.pathname).toBe("/start/short");
    expect(record()).toBeNull();
  });

  it("a contributor answers three questions once, each with a way not to say", async () => {
    open("/simple");
    await screen.findByRole("checkbox", { name: en["contribute.offer.label"] });
    for (const box of screen.getAllByRole("checkbox")) fireEvent.click(box);
    fireEvent.click(button(en["std.run.begin"]));
    expect(window.location.pathname).toBe("/contribute");
    await heading(en["contribute.about.title"]);
    const go = button(en["common.continue"]) as HTMLButtonElement;
    for (const select of screen.getAllByRole("combobox")) {
      expect(go.disabled).toBe(true);
      expect(within(select).getByRole("option", { name: en["contribute.about.none"] })).toBeTruthy();
      fireEvent.change(select, { target: { value: "na" } });
    }
    fireEvent.click(go);
    await waitFor(() => expect(window.location.pathname).toBe("/start/short"));
    expect(record()?.current).toMatchObject({ run: readRun()?.startedAt, about: { age: "na", sex: "na", education: "na" }, state: "open" });
    expect(calls).toEqual([]);
  });

  it("is not offered for a repeat, whose answers would not be sent", async () => {
    recordCompletion(utcDay(Date.now()) - 3, "short", Date.now());
    open("/simple");
    await screen.findByRole("button", { name: en["std.run.begin"] });
    expect(screen.queryByRole("checkbox", { name: en["contribute.offer.label"] })).toBeNull();
  });
});

describe("after the last task", () => {
  it("eight unscored items, then the result; the answers go once and can be deleted by their number", async () => {
    finishRun(finishedSession(shippedData(), 7, "short"));
    open("/combined/next");
    await heading(en["contribute.extra.title"]);
    expect(window.location.pathname).toBe("/contribute/extra");
    fireEvent.click(await screen.findByRole("button", { name: en["contribute.extra.begin"] }));
    for (let i = 1; i <= 8; i++) {
      await heading(`Extra item ${i} of 8`);
      expect(calls).toEqual([]);
      fireEvent.click(screen.getByRole("radio", { name: "Option 1" }));
      fireEvent.click(button(en["test.submit"]));
    }
    await heading(en["std.run.doneTitle"]);
    await screen.findByText(en["contribute.result.sent"]);
    expect(calls).toHaveLength(1);

    const { fields } = JSON.parse(calls[0]?.body ?? "") as { fields: Record<DocumentField, { stringValue: string }> };
    expect(Object.keys(fields).sort()).toEqual(Object.keys(DOCUMENT_FIELDS).sort());
    expect(fields.extra.stringValue.split(";")).toHaveLength(8);
    expect(fields.age.stringValue).toBe("30-39");
    expect(fields.vocabulary.stringValue).toBe("");

    const number = record()?.current?.number ?? "";
    expect(calls[0]?.url).toContain(`documentId=${number}`);
    expect(screen.getByText(showNumber(number))).toBeTruthy();
    fireEvent.click(button(en["contribute.delete"]));
    fireEvent.click(within(document.querySelector("dialog[open]") as HTMLElement).getByRole("button", { name: en["common.deleteConfirm.confirm"] }));
    await screen.findByText(en["contribute.delete.done"]);
    expect(calls[1]).toMatchObject({ method: "DELETE" });
    expect(calls[1]?.url).toContain(`/contributions/${number}?`);
    expect(record()).toMatchObject({ numbers: [], current: { state: "deleted" } });
  });

  it("opening the result again does not send again", async () => {
    finishRun(finishedSession(shippedData(), 7, "short"));
    updateContribution(record()?.current?.number ?? "", { extraDone: true });
    open("/simple");
    await screen.findByText(en["contribute.result.sent"]);
    cleanup();
    open("/simple");
    await screen.findByText(en["contribute.result.sent"]);
    expect(calls).toHaveLength(1);
  });

  it("going on to the normal mode replaces what was sent, under the same number, with the remaining tasks added", async () => {
    const session = finishedSession(shippedData(), 7, "short");
    finishRun(session);
    const number = record()?.current?.number ?? "";
    updateContribution(number, { extraDone: true });
    open("/simple");
    await screen.findByText(en["contribute.result.sent"]);
    fireEvent.click(document.querySelector("[data-simple-more] button") as HTMLElement);
    await waitFor(() => expect(readRun()?.plan).toBe("combined"));
    expect(record()?.current).toMatchObject({ number, state: "open", replaces: true });
    expect(calls).toHaveLength(1);

    // The remaining tasks of the run, finished.
    cleanup();
    const run = readRun();
    if (run === null) throw new Error("the run is gone");
    const at = Date.now();
    const done = { completedDay: utcDay(at), updatedAt: at };
    const rest = [
      { ...playSspan(sspanShippedData(), 11, at - 3_600_000), ...done },
      { ...playMrot(mrotShippedData(), 12, at - 3_600_000, { form: "short", blocks: 2 }), ...done },
      { ...playScode(scodeShippedData(), 13, at - 3_600_000, { responses: 50 }), ...done },
      { ...playVocab(vocabShippedData(), 14, at - 3_600_000, { form: "short" }), ...done },
    ] as const;
    const ids = ["symmetry-span", "mental-rotation", "symbol-coding", "vocabulary"];
    saveRun({ ...ids.reduce((all, id, i) => withBegun(all, id, rest[i] as BaseSession, at), run), finishedAt: at });
    storeStatus = 503;
    await act(async () => {
      renderScreen(<CombinedScreen />, {
        path: "/combined",
        session,
        locale: "en",
        others: [sspanSlot(sspanShippedData(), rest[0]), mrotSlot(mrotShippedData(), rest[1]), scodeSlot(scodeShippedData(), rest[2]), vocabSlot(vocabShippedData(), rest[3])],
      });
    });
    // The earlier answers could not be deleted, so nothing was added either.
    await screen.findByText(en["contribute.result.failed"]);
    expect(calls.map((call) => call.method)).toEqual(["POST", "DELETE"]);
    storeStatus = 200;
    fireEvent.click(button(en["contribute.result.retry"]));
    await screen.findByText(en["contribute.result.sent"]);
    expect(calls.map((call) => call.method)).toEqual(["POST", "DELETE", "DELETE", "POST"]);
    expect(calls.at(-1)?.url).toContain(`documentId=${number}`);
    const { fields } = JSON.parse(calls.at(-1)?.body ?? "") as { fields: Record<DocumentField, { stringValue: string }> };
    for (const field of ["matrix", "symmetry_span", "mental_rotation", "symbol_coding", "vocabulary"] as const) expect(fields[field].stringValue, field).not.toBe("");
    expect(record()).toMatchObject({ numbers: [{ number }], current: { state: "sent" } });
  });

  it("the extra items can be left for the result, keeping what was answered", async () => {
    finishRun(finishedSession(shippedData(), 7, "short"));
    open("/simple");
    await heading(en["contribute.extra.title"]);
    fireEvent.click(await screen.findByRole("button", { name: en["contribute.extra.begin"] }));
    await heading("Extra item 1 of 8");
    fireEvent.click(screen.getByRole("radio", { name: "Option 2" }));
    fireEvent.click(button(en["test.submit"]));
    await heading("Extra item 2 of 8");
    fireEvent.click(button(en["contribute.extra.leave"]));
    await screen.findByText(en["contribute.result.sent"]);
    expect(record()?.current?.extra?.answers).toHaveLength(1);
  });

  it("a device clock set back during the extra items neither loses the record nor keeps the person there", async () => {
    finishRun(finishedSession(shippedData(), 7, "short"));
    open("/simple");
    await heading(en["contribute.extra.title"]);
    fireEvent.click(await screen.findByRole("button", { name: en["contribute.extra.begin"] }));
    await heading("Extra item 1 of 8");
    const real = Date.now();
    const clock = vi.spyOn(Date, "now").mockReturnValue(real - 3_600_000);
    fireEvent.click(screen.getByRole("radio", { name: "Option 1" }));
    fireEvent.click(button(en["test.submit"]));
    await heading("Extra item 2 of 8");
    expect(record()?.current?.extra?.answers).toHaveLength(1);
    clock.mockRestore();
    fireEvent.click(button(en["contribute.extra.leave"]));
    await screen.findByText(en["contribute.result.sent"]);
  });

  it("a stored record that can no longer be read ends the contribution instead of holding the person", async () => {
    finishRun(finishedSession(shippedData(), 7, "short"));
    open("/simple");
    await heading(en["contribute.extra.title"]);
    localStorage.setItem(CONTRIBUTION_KEY, "{");
    fireEvent.click(button(en["contribute.extra.leave"]));
    await heading(en["std.run.doneTitle"]);
    expect(calls).toEqual([]);
  });

  it("items that cannot be loaded are skipped", async () => {
    candidates = null;
    finishRun(finishedSession(shippedData(), 7, "short"));
    open("/combined/next");
    await screen.findByText(en["contribute.result.sent"]);
  });

  it("while the items load, the result can be reached", async () => {
    candidatesGate = new Promise(() => {});
    finishRun(finishedSession(shippedData(), 7, "short"));
    open("/combined/next");
    await heading(en["contribute.extra.title"]);
    expect(screen.getByText(en["app.loading"])).toBeTruthy();
    fireEvent.click(button(en["contribute.extra.leave"]));
    await screen.findByText(en["contribute.result.sent"]);
  });

  it("a deletion asked for while the answers are being sent waits for them", async () => {
    let arrive = () => {};
    storeGate = new Promise((resolve) => (arrive = resolve));
    finishRun(finishedSession(shippedData(), 7, "short"));
    const number = record()?.current?.number ?? "";
    updateContribution(number, { extraDone: true });
    open("/simple");
    await waitFor(() => expect(calls).toHaveLength(1));
    const deleting = deleteContribution(number);
    await act(async () => Promise.resolve());
    expect(calls.map((call) => call.method)).toEqual(["POST"]);
    arrive();
    await act(async () => void (await deleting));
    expect(calls.map((call) => call.method)).toEqual(["POST", "DELETE"]);
    expect(record()).toMatchObject({ numbers: [], current: { state: "deleted" } });
  });

  it("answers sent after the simple mode are shown as kept, with their number, when the sitting carried on is excluded", async () => {
    const session = finishedSession(shippedData(), 7, "short");
    finishRun(session);
    const number = record()?.current?.number ?? "";
    updateContribution(number, { extraDone: true });
    open("/simple");
    await screen.findByText(en["contribute.result.sent"]);
    cleanup();
    continueContribution();
    renderScreen(<ContributionResult />, { path: "/combined", session: { ...session, retake: true }, locale: "en" });
    await screen.findByText(en["contribute.result.excluded"]);
    expect(screen.getByText(en["contribute.result.kept"])).toBeTruthy();
    expect(screen.getByText(showNumber(number))).toBeTruthy();
    fireEvent.click(button(en["contribute.delete"]));
    fireEvent.click(within(document.querySelector("dialog[open]") as HTMLElement).getByRole("button", { name: en["common.deleteConfirm.confirm"] }));
    await screen.findByText(en["contribute.delete.done"]);
    expect(calls.map((call) => call.method)).toEqual(["POST", "DELETE"]);
  });

  it("a failed sending leaves the result, says so, keeps the number and can be tried again", async () => {
    storeStatus = 503;
    finishRun(finishedSession(shippedData(), 7, "short"));
    updateContribution(record()?.current?.number ?? "", { extraDone: true });
    open("/simple");
    await screen.findByText(en["contribute.result.failed"]);
    expect(document.querySelector("[data-simple-result]")).not.toBeNull();
    expect(record()?.numbers).toHaveLength(1);
    storeStatus = 200;
    fireEvent.click(button(en["contribute.result.retry"]));
    await screen.findByText(en["contribute.result.sent"]);
    expect(record()?.numbers).toHaveLength(1);
  });

  it("a sitting outside the rules gets no extra items and is not sent", async () => {
    finishRun(rapidSession(shippedData(), 7, "short"));
    open("/combined/next");
    await screen.findByText(en["contribute.result.excluded"]);
    expect(screen.queryByText(en["contribute.result.kept"])).toBeNull();
    expect(calls).toEqual([]);
  });

  it("without the choice nothing is asked or sent", async () => {
    finishRun(finishedSession(shippedData(), 7, "short"), false);
    open("/combined/next");
    await heading(en["std.run.doneTitle"]);
    await act(async () => Promise.resolve());
    expect(document.querySelector("[data-contribution]")).toBeNull();
    expect(calls).toEqual([]);
  });
});

describe("the privacy page", () => {
  it("deletes by a typed number and says when there is none; deleting the saved data warns about the numbers", async () => {
    finishRun(finishedSession(shippedData(), 7, "short"));
    updateContribution(record()?.current?.number ?? "", { extraDone: true });
    open("/simple");
    await screen.findByText(en["contribute.result.sent"]);
    cleanup();
    open("/privacy");
    await heading(en["privacy.title"]);
    expect(screen.getByText(en["privacy.local.body.optional"])).toBeTruthy();
    expect(screen.queryByText(en["privacy.local.body"])).toBeNull();
    expect(screen.getAllByText(en["common.deleteConfirm.body.contributed"]).length).toBeGreaterThan(0);

    const part = document.querySelector("[data-contribution-privacy]") as HTMLElement;
    const typed = within(part).getAllByRole("button", { name: en["contribute.delete"] }).at(-1) as HTMLButtonElement;
    expect(typed.disabled).toBe(true);
    fireEvent.change(within(part).getByRole("textbox"), { target: { value: "01234-56789-abcde-fghjk" } });
    storeStatus = 404;
    fireEvent.click(typed);
    fireEvent.click(within(document.querySelector("dialog[open]") as HTMLElement).getByRole("button", { name: en["common.deleteConfirm.confirm"] }));
    await screen.findByText(en["contribute.delete.missing"]);
    expect(calls.at(-1)?.url).toContain("/contributions/0123456789ABCDEFGHJK?");
    expect(record()?.numbers).toHaveLength(1);
  });
});
