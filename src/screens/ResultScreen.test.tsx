// @vitest-environment jsdom
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SITE_URL } from "../config.ts";
import type { LoadedData } from "../core/data/load.ts";
import { computeResult } from "../core/session/engine.ts";
import { en } from "../i18n/messages/en.ts";
import { formatTheta } from "./format.ts";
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

  // `finishedSession` (seed 12345, always position 0) ends at θ −1.99 with
  // the interval −3.03 to −0.95, which spans bands 1 and 2.
  it("interval spanning two bands", () => {
    const data = shippedData();
    const session = finishedSession(data);
    const result = computeResult(session, data);
    expect([result.band, result.bandLo, result.bandHi]).toEqual([1, 1, 2]);
    const band1 = data.resultTexts.bands.find((b) => b.band === 1);
    if (!band1) throw new Error("no text for band 1");

    renderScreen(<ResultScreen />, { path: "/result", data, session });
    expect(screen.getByText("-1.99")).toBeTruthy();
    expect(screen.getByText("Approx. 95% interval: -3.03 to -0.95")).toBeTruthy();
    expect(screen.getByText("Provisional band: 1 to 2 (the interval spans more than one band)")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: band1.heading.en })).toBeTruthy();
    expect(screen.getByText(band1.body.en)).toBeTruthy();
    cleanup();

    renderScreen(<ResultScreen />, { path: "/result", data, session, locale: "ja" });
    expect(screen.getByText("約 95% 区間: -3.03 〜 -0.95")).toBeTruthy();
    expect(screen.getByText("暫定段階: 1〜2（区間が複数の段階にまたがります）")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: band1.heading.ja })).toBeTruthy();
    expect(screen.getByText(band1.body.ja)).toBeTruthy();
  });

  it("interval inside one band", () => {
    const shipped = shippedData();
    // Band 1 widened to θ < −0.5, so the same interval sits inside it.
    const data: LoadedData = {
      ...shipped,
      scale: {
        ...shipped.scale,
        bands: [
          { band: 1, min: null, max: -0.5 },
          { band: 2, min: -0.5, max: 0 },
          { band: 3, min: 0, max: 0.5 },
          { band: 4, min: 0.5, max: 1.5 },
          { band: 5, min: 1.5, max: null },
        ],
      },
    };
    const session = finishedSession(data);
    const result = computeResult(session, data);
    expect([result.band, result.bandLo, result.bandHi]).toEqual([1, 1, 1]);

    renderScreen(<ResultScreen />, { path: "/result", data, session });
    expect(screen.getByText("Approx. 95% interval: -3.03 to -0.95")).toBeTruthy();
    expect(screen.getByText("Provisional band: 1")).toBeTruthy();
    expect(screen.queryByText(/spans more than one band/)).toBeNull();
  });
});
