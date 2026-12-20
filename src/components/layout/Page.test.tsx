// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { useRef, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { navigate } from "../../router/router.tsx";
import { renderScreen } from "../../screens/testing.tsx";
import { Page } from "./Page.tsx";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.history.replaceState(null, "", "/");
});

/** A page whose focus key moves on with a button, as a test moves to its next item. */
function Stepper({ withTarget }: { readonly withTarget: boolean }) {
  const [step, setStep] = useState(0);
  const target = useRef<HTMLDivElement>(null);
  return (
    <Page title={`Step ${step}`} focusKey={step} scrollTargetRef={withTarget ? target : undefined}>
      <div ref={target} data-testid="target" />
      <button type="button" onClick={() => setStep((s) => s + 1)}>
        next
      </button>
    </Page>
  );
}

function spies() {
  const focus = vi.spyOn(HTMLElement.prototype, "focus");
  const scroll = vi.spyOn(Element.prototype, "scrollIntoView");
  return { focus, scroll };
}

function heading(): HTMLElement {
  return screen.getByRole("heading", { level: 1 });
}

describe("Page lead", () => {
  it("keeps the heading and the lead in one block before the rest", () => {
    renderScreen(
      <Page title="Title" lead={<p>lead</p>} leadClassName="band">
        <p>rest</p>
      </Page>,
      { path: "/" },
    );
    const block = document.querySelector("[data-page-lead]");
    expect(block?.className).toBe("band");
    expect(block?.firstElementChild).toBe(heading());
    expect(block?.textContent).toBe("Titlelead");
    expect(block?.nextElementSibling?.textContent).toBe("rest");
  });

  it("draws no block without a lead", () => {
    renderScreen(<Page title="Title">rest</Page>, { path: "/" });
    expect(document.querySelector("[data-page-lead]")).toBeNull();
    expect(heading().parentElement?.textContent).toBe("Titlerest");
  });
});

describe("Page focus and scroll", () => {
  it("with a scroll target, the next item focuses the heading without scrolling, then brings the target into view", () => {
    renderScreen(<Stepper withTarget />, { path: "/test" });
    const { focus, scroll } = spies();
    fireEvent.click(screen.getByRole("button", { name: "next" }));

    const onHeading = focus.mock.contexts.flatMap((el, i) => (el === heading() ? [i] : []));
    expect(onHeading).toHaveLength(1);
    const call = onHeading[0] ?? -1;
    expect(focus.mock.calls[call]).toEqual([{ preventScroll: true }]);
    expect(document.activeElement).toBe(heading());

    expect(scroll).toHaveBeenCalledTimes(1);
    expect(scroll.mock.contexts[0]).toBe(screen.getByTestId("target"));
    // The nearest edge, and no `behavior`: no animation.
    expect(scroll.mock.calls[0]).toEqual([{ block: "nearest" }]);
    expect(focus.mock.invocationCallOrder[call] ?? Infinity).toBeLessThan(scroll.mock.invocationCallOrder[0] ?? 0);
  });

  it("without a scroll target, the next item uses the plain focus and scrolls nothing", () => {
    renderScreen(<Stepper withTarget={false} />, { path: "/test" });
    const { focus, scroll } = spies();
    fireEvent.click(screen.getByRole("button", { name: "next" }));
    const calls = focus.mock.calls.filter((_, i) => focus.mock.contexts[i] === heading());
    expect(calls).toEqual([[]]);
    expect(scroll).not.toHaveBeenCalled();
  });

  for (const withTarget of [true, false]) {
    it(`a path change uses the plain focus and scrolls nothing (${withTarget ? "with" : "without"} a target)`, () => {
      renderScreen(<Stepper withTarget={withTarget} />, { path: "/practice" });
      const { focus, scroll } = spies();
      act(() => navigate("/test"));
      const calls = focus.mock.calls.filter((_, i) => focus.mock.contexts[i] === heading());
      expect(calls).toEqual([[]]);
      expect(document.activeElement).toBe(heading());
      expect(scroll).not.toHaveBeenCalled();
    });
  }

  it("the first render of a page loaded directly moves neither focus nor scroll", () => {
    const { focus, scroll } = spies();
    renderScreen(<Stepper withTarget />, { path: "/test" });
    expect(focus).not.toHaveBeenCalled();
    expect(scroll).not.toHaveBeenCalled();
  });
});
