import { cleanup, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import "../styles/tokens.css";
import "../styles/global.css";
import { analyticsAvailable } from "../analytics/analytics.ts";
import { AppRoutes } from "../App.tsx";
import { contributionAvailable } from "../contribution/contribution.ts";
import { Consent, Frame } from "../Frame.tsx";
import { ja } from "../i18n/messages/ja.ts";
import { preloadScreens, renderScreen } from "./testing.tsx";

/**
 * The page before a mode's run on a small phone, as on the public site before
 * the analytics question is answered: the two checks and the start are in
 * view without scrolling, and nothing covers them.
 */

vi.mock("../analytics/analytics.ts", { spy: true });
vi.mock("../contribution/contribution.ts", { spy: true });

beforeAll(() => preloadScreens());

beforeEach(async () => {
  localStorage.clear();
  vi.mocked(analyticsAvailable).mockReturnValue(true);
  vi.mocked(contributionAvailable).mockReturnValue(true);
  await page.viewport(360, 640);
});
afterEach(async () => {
  cleanup();
  window.history.replaceState(null, "", "/");
  await page.viewport(414, 896);
});

const find = (selector: string) => document.querySelector<HTMLElement>(selector) as HTMLElement;
const startButton = () => find("[data-run-begin-button]");

async function open(path: string, locale: "ja" | "en") {
  renderScreen(
    <>
      <Frame>
        <AppRoutes />
      </Frame>
      <Consent />
    </>,
    { path, locale },
  );
  await vi.waitFor(() => expect(startButton()).not.toBeNull());
  expect(find("[data-analytics-ask]")).not.toBeNull();
  expect(find("[data-contribution-offer]")).not.toBeNull();
}

/** True when the element is wholly in the window and is what a tap at its centre reaches. */
function reachable(element: HTMLElement): boolean {
  const r = element.getBoundingClientRect();
  const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return r.top >= 0 && r.bottom <= window.innerHeight && hit !== null && element.contains(hit);
}

describe("the start of a mode on a phone, with the analytics question unanswered", () => {
  for (const path of ["/simple", "/combined"]) {
    for (const locale of ["ja", "en"] as const) {
      it(`${path} (${locale}) shows both checks and the start without scrolling`, async () => {
        await open(path, locale);
        expect(window.scrollY).toBe(0);
        expect(reachable(startButton())).toBe(true);
        const checks = [...document.querySelectorAll<HTMLElement>("[data-run-begin] fieldset label")];
        expect(checks).toHaveLength(2);
        for (const check of checks) {
          expect(reachable(check)).toBe(true);
          expect(check.getBoundingClientRect().bottom).toBeLessThanOrEqual(startButton().getBoundingClientRect().top);
        }
      });
    }
  }

  it("choosing to contribute brings what is sent into view above the start", async () => {
    await open("/combined", "ja");
    await userEvent.click(screen.getByRole("checkbox", { name: ja["contribute.offer.label"] }));
    const body = find("[data-contribution-offer] > p").getBoundingClientRect();
    expect(body.top).toBeGreaterThanOrEqual(0);
    expect(body.bottom).toBeLessThanOrEqual(startButton().getBoundingClientRect().top);
  });
});
