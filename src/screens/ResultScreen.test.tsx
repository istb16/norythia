// @vitest-environment jsdom
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SITE_URL } from "../config.ts";
import { computeResult } from "../core/session/engine.ts";
import { en } from "../i18n/messages/en.ts";
import { ja as jaMessages } from "../i18n/messages/ja.ts";
import { formatBound, formatTheta } from "./format.ts";
import { ResultDetailsScreen } from "./ResultDetailsScreen.tsx";
import { ResultScreen } from "./ResultScreen.tsx";
import { finishedSession, renderScreen, shippedData } from "./testing.tsx";

beforeEach(() => localStorage.clear());
afterEach(cleanup);

const OPEN = "Open the post on X";

function setup() {
  const data = shippedData();
  const session = finishedSession(data);
  const theta = formatTheta(computeResult(session, data).theta);
  renderScreen(<ResultScreen />, { path: "/result", data, session });
  return { theta };
}

function textarea(): HTMLTextAreaElement {
  return screen.getByRole("textbox", { name: "Text to post" }) as HTMLTextAreaElement;
}

function shareLink(): HTMLAnchorElement {
  return screen.getByRole("link", { name: new RegExp(OPEN) }) as HTMLAnchorElement;
}

function decodedText(): string {
  const href = shareLink().getAttribute("href") ?? "";
  const url = new URL(href);
  expect(url.host).toBe("x.com");
  return url.searchParams.get("text") ?? "";
}

describe("ResultScreen", () => {
  it("share link", () => {
    setup();
    const link = shareLink();
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toContain("noopener");
    expect(decodedText()).toBe(textarea().value);
    expect(textarea().value).toContain(SITE_URL);
    expect(textarea().value).toContain("#NORYTHIA");

    fireEvent.change(textarea(), { target: { value: "edited text" } });
    expect(decodedText()).toBe("edited text");
  });

  it("theta opt-in", () => {
    const { theta } = setup();
    const box = screen.getByRole("checkbox", { name: "Include my θ" }) as HTMLInputElement;
    expect(box.checked).toBe(false);
    expect(decodedText()).not.toContain(theta);
    expect(decodedText()).not.toContain("θ");

    fireEvent.click(box);
    expect(textarea().value).toContain(theta);
    expect(decodedText()).toContain(theta);

    fireEvent.click(box);
    expect(textarea().value).not.toContain(theta);
    expect(decodedText()).not.toContain(theta);
  });

  it("length limit", () => {
    setup();
    fireEvent.change(textarea(), { target: { value: "a".repeat(280) } });
    expect(shareLink()).toBeTruthy();
    expect(screen.getByText("280 / 280")).toBeTruthy();

    fireEvent.change(textarea(), { target: { value: "a".repeat(281) } });
    expect(screen.queryByRole("link", { name: new RegExp(OPEN) })).toBeNull();
    expect((screen.getByRole("button", { name: OPEN }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/281 \/ 280/)).toBeTruthy();

    // CJK counts 2: 140 characters reach exactly 280.
    fireEvent.change(textarea(), { target: { value: "推".repeat(140) } });
    expect(shareLink()).toBeTruthy();
  });

  it("shows the score, interval and retention notice", () => {
    const { theta } = setup();
    expect(screen.getByText(theta)).toBeTruthy();
    expect(screen.getByText(en["result.retention"])).toBeTruthy();
    expect(screen.getByRole("link", { name: en["result.details"] }).getAttribute("href")).toBe("/result/details");
  });

  it("shows θ, the interval and the reference line, and no band", () => {
    const data = shippedData();
    const session = finishedSession(data);
    const result = computeResult(session, data);
    expect(result.itemCount).toBe(data.items.items.length);
    expect(Object.keys(result).filter((key) => key.startsWith("band"))).toEqual([]);
    const lo = formatBound(result.lo);
    const hi = formatBound(result.hi);

    const { container } = renderScreen(<ResultScreen />, { path: "/result", data, session });
    expect(screen.getByText(formatTheta(result.theta))).toBeTruthy();
    expect(screen.getByText(`Approx. 95% interval: ${lo} to ${hi}`)).toBeTruthy();
    expect(screen.getByText(`Items answered: ${data.items.items.length}`)).toBeTruthy();
    expect(screen.getByText(en["result.referenceNote"])).toBeTruthy();
    expect(container.textContent).not.toMatch(/band/i);
    // Only the score and share sections have headings.
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      en["result.scoreLabel"],
      en["result.share.heading"],
    ]);
    cleanup();

    const ja = renderScreen(<ResultScreen />, { path: "/result", data, session, locale: "ja" });
    expect(screen.getByText(`約 95% 区間: ${lo} 〜 ${hi}`)).toBeTruthy();
    expect(screen.getByText(jaMessages["result.referenceNote"])).toBeTruthy();
    expect(ja.container.textContent).not.toContain("段階");
  });
});

describe("ResultDetailsScreen", () => {
  it("has the reference-group section", () => {
    const data = shippedData();
    const session = finishedSession(data);
    renderScreen(<ResultDetailsScreen />, { path: "/result/details", data, session });
    expect(screen.getByRole("heading", { level: 2, name: en["details.reference.heading"] })).toBeTruthy();
    expect(screen.getByText(en["details.reference.body"])).toBeTruthy();
    expect(screen.getByText(en["details.theta.body"])).toBeTruthy();
  });
});
