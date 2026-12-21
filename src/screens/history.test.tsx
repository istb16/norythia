// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MrotStartScreen } from "./mental-rotation/MrotStartScreen.tsx";
import { useFinish } from "./run/finish.ts";
import { ScodeStartScreen } from "./symbol-coding/ScodeStartScreen.tsx";
import { SspanStartScreen } from "./symmetry-span/SspanStartScreen.tsx";
import { StartScreen } from "./StartScreen.tsx";
import { renderScreen } from "./testing.tsx";
import { VocabStartScreen } from "./vocabulary/VocabStartScreen.tsx";
import { newRun, RUN_KEY, saveRun, withBegun } from "../core/battery/run.ts";

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/**
 * Going from a start page to practice, and from a finished sitting on, replaces
 * the address, so Back from a result does not return to the start page of the
 * finished task, where beginning again would replace its result (#18).
 */
describe("the history across a sitting", () => {
  const starts = [
    ["/start/short", <StartScreen key="m" mode="short" />, "/practice"],
    ["/symmetry-span/start/short", <SspanStartScreen key="s" form="short" />, "/symmetry-span/practice"],
    ["/mental-rotation/start/short", <MrotStartScreen key="r" form="short" />, "/mental-rotation/practice"],
    ["/symbol-coding/start", <ScodeStartScreen key="c" />, "/symbol-coding/practice"],
    ["/vocabulary/start/short", <VocabStartScreen key="v" form="short" />, "/vocabulary/practice"],
  ] as const;

  it.each(starts)("the start page %s replaces itself with practice", (path, ui, practice) => {
    renderScreen(ui, { path });
    const push = vi.spyOn(window.history, "pushState");
    for (const box of screen.getAllByRole("checkbox")) act(() => fireEvent.click(box));
    const begin = screen.getAllByRole("button").find((b) => !(b as HTMLButtonElement).disabled && b.className.includes("large"));
    act(() => fireEvent.click(begin as HTMLElement));
    expect(push).not.toHaveBeenCalled();
    expect(window.location.pathname).toBe(practice);
  });

  function Finish({ id, seed }: { readonly id: string; readonly seed: number }) {
    const finish = useFinish(id, "/result");
    return (
      <button type="button" onClick={() => finish({ seed, dataVersion: "d1" })}>
        finish
      </button>
    );
  }

  it("a finished sitting outside the run replaces the test page with the result", () => {
    renderScreen(<Finish id="matrix" seed={7} />, { path: "/test" });
    const push = vi.spyOn(window.history, "pushState");
    act(() => fireEvent.click(screen.getByRole("button", { name: "finish" })));
    expect(push).not.toHaveBeenCalled();
    expect(window.location.pathname).toBe("/result");
  });

  it("a finished sitting the run began goes on through the run's next path", () => {
    const now = Date.now();
    saveRun(withBegun(newRun(now, true), "matrix", { seed: 7, dataVersion: "d1" }, now));
    renderScreen(<Finish id="matrix" seed={7} />, { path: "/test" });
    act(() => fireEvent.click(screen.getByRole("button", { name: "finish" })));
    expect(window.location.pathname).toBe("/combined/next");
  });

  it("a run ended in another tab while the sitting was open leads to the result", () => {
    const now = Date.now();
    saveRun(withBegun(newRun(now, true), "matrix", { seed: 7, dataVersion: "d1" }, now));
    renderScreen(<Finish id="matrix" seed={7} />, { path: "/test" });
    localStorage.removeItem(RUN_KEY);
    act(() => fireEvent.click(screen.getByRole("button", { name: "finish" })));
    expect(window.location.pathname).toBe("/result");
  });
});
