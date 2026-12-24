import { cleanup, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import "../../styles/tokens.css";
import "../../styles/global.css";
import { renderScreen, sspanShippedData } from "../testing.tsx";
import { TrialRun } from "./TrialRun.tsx";

const { model } = sspanShippedData();

afterEach(() => {
  cleanup();
  window.scrollTo(0, 0);
});

/** Shows one square for a moment, then recall. `before` is the space above the trial. */
function mount(before: number) {
  return renderScreen(
    <>
      <svg width="1" height={before} display="block" />
      <TrialRun
        content={{ squares: [5], patterns: [] }}
        mode="squares"
        grid={model.grid}
        timing={{ squareMs: 200, gapMs: 50 }}
        deadlineMs={model.processingLimit.maxMs}
        allowBlank={model.allowBlank}
        recallRepeats={model.recallRepeats}
        onSubmit={() => undefined}
      />
      <svg width="1" height="2000" display="block" />
    </>,
  );
}

function box(element: Element | null) {
  if (!element) throw new Error("not shown");
  const { left, top, width, height } = element.getBoundingClientRect();
  return { left, top, width, height };
}

function expectSamePlace(a: ReturnType<typeof box>, b: ReturnType<typeof box>) {
  for (const key of ["left", "top", "width", "height"] as const) expect(Math.abs(a[key] - b[key]), key).toBeLessThan(1);
}

describe("the grid between showing the squares and recall", () => {
  it("stays in the same place, and the square is where its cell is", async () => {
    const { container } = mount(100);
    const grid = box(container.querySelector("[data-grid]"));
    const square = box(container.querySelector("[data-filled]"));
    await waitFor(() => expect(container.querySelector("[data-recall]")).not.toBeNull());
    expectSamePlace(box(container.querySelector("[data-recall]")), grid);
    const cell = box(container.querySelector('[data-cell="5"]'));
    // The cells have gaps between them, so compare the centres.
    expect(Math.abs(cell.left + cell.width / 2 - (square.left + square.width / 2))).toBeLessThan(3);
    expect(Math.abs(cell.top + cell.height / 2 - (square.top + square.height / 2))).toBeLessThan(3);
  });

  it("does not scroll when the focus moves to the first cell", async () => {
    const { container } = mount(100);
    // The top of the grid is above the window.
    window.scrollTo(0, 180);
    const grid = box(container.querySelector("[data-grid]"));
    await waitFor(() => expect(document.activeElement?.getAttribute("data-cell")).toBe("0"));
    expect(window.scrollY).toBe(180);
    expectSamePlace(box(screen.getByRole("group")), grid);
  });
});
