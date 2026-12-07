// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { rngFor } from "../../core/irt/rng.ts";
import { drawPatterns, practicePatterns } from "../../core/symmetry-span/content.ts";
import { format, I18nProvider } from "../../i18n/index.ts";
import { en } from "../../i18n/messages/en.ts";
import { useState } from "react";
import { Page } from "../../components/layout/Page.tsx";
import { renderScreen, sspanShippedData } from "../testing.tsx";
import { RecallGrid } from "./figures.tsx";
import { TrialRun, type Judgment, type TrialRunProps } from "./TrialRun.tsx";

const { model } = sspanShippedData();
const DEADLINE = 3000;

beforeEach(() => {
  vi.useFakeTimers({ now: Date.UTC(2026, 11, 7, 12) });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function mount(onSubmit: (recalled: number[], judgments: readonly Judgment[]) => void, options: Partial<TrialRunProps> = {}) {
  const pattern = practicePatterns(model, 1, 1)[0];
  if (!pattern) throw new Error("no pattern");
  render(
    <I18nProvider initialLocale="en">
      <TrialRun
        content={{ squares: [0], patterns: [pattern] }}
        mode="combined"
        grid={model.grid}
        timing={model.timing}
        deadlineMs={DEADLINE}
        allowBlank={model.allowBlank}
        recallRepeats={model.recallRepeats}
        onSubmit={onSubmit}
        {...options}
      />
    </I18nProvider>,
  );
  return pattern;
}

const answerOf = (pattern: { symmetric: boolean }) => screen.getByRole("button", { name: pattern.symmetric ? en["sspan.trial.yes"] : en["sspan.trial.no"] });
const cellButton = (cell: number) => {
  const label = format(en["sspan.trial.recall.cell"], { row: Math.floor(cell / model.grid.cols) + 1, col: (cell % model.grid.cols) + 1 });
  const found = screen.getAllByRole("button").find((b) => b.getAttribute("aria-label")?.startsWith(label));
  if (!found) throw new Error("no recall cell");
  return found;
};
/** Runs the square and the gap of one step. */
const showSquare = () => {
  act(() => void vi.advanceTimersByTime(model.timing.squareMs));
  act(() => void vi.advanceTimersByTime(model.timing.gapMs));
};

describe("judgment deadline", () => {
  it("counts a right answer given after the deadline as late even when the timer has not fired", () => {
    let judgments: readonly Judgment[] = [];
    const pattern = mount((_recalled, j) => (judgments = j));
    // The clock passes the deadline, but the timeout callback has not run yet.
    vi.setSystemTime(Date.now() + DEADLINE + 1);
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: pattern.symmetric ? en["sspan.trial.yes"] : en["sspan.trial.no"] }));
    });
    act(() => {
      vi.advanceTimersByTime(model.timing.squareMs);
    });
    act(() => {
      vi.advanceTimersByTime(model.timing.gapMs);
    });
    const label = format(en["sspan.trial.recall.cell"], { row: 1, col: 1 });
    const cell = screen.getAllByRole("button").find((b) => b.getAttribute("aria-label")?.startsWith(label));
    if (!cell) throw new Error("no recall cell");
    act(() => {
      fireEvent.click(cell);
    });
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: en["sspan.trial.recall.submit"] }));
    });
    expect(judgments).toEqual([{ correct: false, timedOut: true }]);
  });
});

describe("judgment deadline boundary", () => {
  function answerAfter(ms: number): readonly Judgment[] {
    let judgments: readonly Judgment[] = [];
    const pattern = mount((_r, j) => (judgments = j));
    vi.setSystemTime(Date.now() + ms);
    act(() => void fireEvent.click(answerOf(pattern)));
    showSquare();
    act(() => void fireEvent.click(cellButton(0)));
    act(() => void fireEvent.click(screen.getByRole("button", { name: en["sspan.trial.recall.submit"] })));
    return judgments;
  }

  it("an answer 1 ms before the deadline is in time", () => {
    expect(answerAfter(DEADLINE - 1)).toEqual([{ correct: true, timedOut: false }]);
  });

  it("an answer exactly at the deadline is late", () => {
    expect(answerAfter(DEADLINE)).toEqual([{ correct: false, timedOut: true }]);
  });
});

describe("recall", () => {
  /** Runs a one-step trial to its recall stage. */
  function toRecall(options: Partial<TrialRunProps>, onSubmit: (recalled: number[], j: readonly Judgment[]) => void = () => undefined) {
    const pattern = mount(onSubmit, options);
    act(() => void fireEvent.click(answerOf(pattern)));
    showSquare();
  }
  const grid = (chosen: readonly number[], repeats: boolean, onChoose: (c: number) => void) => (
    <I18nProvider initialLocale="en">
      <RecallGrid rows={model.grid.rows} cols={model.grid.cols} chosen={chosen} canChoose repeats={repeats} onChoose={onChoose} />
    </I18nProvider>
  );

  it("does not let a chosen cell be chosen again when cells may not repeat", () => {
    const picks: number[] = [];
    render(grid([0], false, (c) => picks.push(c)));
    expect(cellButton(0).getAttribute("aria-disabled")).toBe("true");
    expect(cellButton(1).getAttribute("aria-disabled")).toBe("false");
    act(() => void fireEvent.click(cellButton(0)));
    expect(picks).toEqual([]);
    act(() => void fireEvent.click(cellButton(1)));
    expect(picks).toEqual([1]);
  });

  it("lets a chosen cell be chosen again when cells may repeat", () => {
    const picks: number[] = [];
    render(grid([0], true, (c) => picks.push(c)));
    expect(cellButton(0).getAttribute("aria-disabled")).toBe("false");
    act(() => void fireEvent.click(cellButton(0)));
    expect(picks).toEqual([0]);
  });

  it("hides the Blank button when blanks are not allowed", () => {
    toRecall({ allowBlank: false });
    expect(screen.queryByRole("button", { name: en["sspan.trial.recall.blank"] })).toBeNull();
    cleanup();
    toRecall({ allowBlank: true });
    expect(screen.getByRole("button", { name: en["sspan.trial.recall.blank"] })).toBeTruthy();
  });

  it("calls onSubmit once however often Submit is clicked", () => {
    const onSubmit = vi.fn();
    toRecall({}, onSubmit);
    act(() => void fireEvent.click(cellButton(0)));
    const submit = screen.getByRole("button", { name: en["sspan.trial.recall.submit"] });
    act(() => {
      fireEvent.click(submit);
      fireEvent.click(submit);
    });
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});

describe("focus", () => {
  it("moves to the first answer button of every judgment and then to the recall grid", async () => {
    const patterns = drawPatterns(rngFor(1, "focus"), model.pattern, 2);
    mount(() => undefined, { content: { squares: [0, 1], patterns } });
    await act(async () => {});
    expect(document.activeElement).toBe(screen.getByRole("button", { name: en["sspan.trial.yes"] }));
    // Answering removes the button that had focus; the next judgment's answers take it again.
    act(() => void fireEvent.click(answerOf(patterns[0] as { symmetric: boolean })));
    expect(document.activeElement).toBe(document.body);
    showSquare();
    await act(async () => {});
    expect(document.activeElement).toBe(screen.getByRole("button", { name: en["sspan.trial.yes"] }));
    act(() => void fireEvent.click(answerOf(patterns[1] as { symmetric: boolean })));
    showSquare();
    await act(async () => {});
    expect(document.activeElement).toBe(cellButton(0));
    expect(document.activeElement?.getAttribute("tabindex")).toBe("0");
  });

  it("lands on the answer button after the page has moved focus to its heading for a new attempt", async () => {
    const patterns = drawPatterns(rngFor(2, "focus"), model.pattern, 2);
    /** Like the test screen: each submit starts a new attempt, which changes the page's focus key. */
    function Harness() {
      const [attempt, setAttempt] = useState(0);
      const pattern = patterns[attempt] ?? patterns[0];
      if (!pattern) throw new Error("no pattern");
      return (
        <Page title="Trial" focusKey={attempt}>
          <TrialRun
            key={attempt}
            content={{ squares: [0], patterns: [pattern] }}
            mode="combined"
            grid={model.grid}
            timing={model.timing}
            deadlineMs={DEADLINE}
            allowBlank={model.allowBlank}
            recallRepeats={model.recallRepeats}
            onSubmit={() => setAttempt((a) => a + 1)}
          />
        </Page>
      );
    }
    renderScreen(<Harness />);
    const heading = screen.getByRole("heading", { level: 1, name: "Trial" });
    await act(async () => {});
    expect(document.activeElement).toBe(screen.getByRole("button", { name: en["sspan.trial.yes"] }));

    act(() => void fireEvent.click(answerOf(patterns[0] as { symmetric: boolean })));
    showSquare();
    act(() => void fireEvent.click(cellButton(0)));
    act(() => void fireEvent.click(screen.getByRole("button", { name: en["sspan.trial.recall.submit"] })));
    // The new focus key has moved focus to the heading in the page's effect…
    expect(document.activeElement).toBe(heading);
    // …and the new attempt's first answer takes it one microtask later.
    await act(async () => {});
    expect(document.activeElement).toBe(screen.getByRole("button", { name: en["sspan.trial.yes"] }));
  });
});
