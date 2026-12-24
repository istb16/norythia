import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { commands, userEvent } from "vitest/browser";
import "../../styles/tokens.css";
import "../../styles/global.css";
import { buildShareCard, CARD_FILE_NAME, CARD_HEIGHT, CARD_WIDTH, type ShareCard } from "../../core/share/card.ts";
import { I18nProvider } from "../../i18n/index.ts";
import { en } from "../../i18n/messages/en.ts";
import { ShareImage } from "./ShareImage.tsx";

declare module "vitest/browser" {
  interface BrowserCommands {
    setColorScheme: (scheme: "light" | "dark") => Promise<void>;
  }
}

const card = buildShareCard({
  title: "Figural reasoning tasks · Standard (64 items)",
  estimate: {
    label: "Estimated IQ (reference only, US adults)",
    value: "112",
    interval: "About 95% interval: 104 to 120",
    axis: { value: 112, lo: 104, hi: 120, min: 55, max: 145, minLabel: "55", maxLabel: "145" },
  },
  theta: { label: "NORYTHIA Gf θ (provisional)", value: "0.80", interval: "About 95% interval: 0.30 to 1.30" },
  notes: ["One qualifying line.", "Another qualifying line.", "A third line.", "A fourth line."],
});

function renderImage(value: ShareCard = card) {
  return render(
    <I18nProvider initialLocale="en">
      <ShareImage card={value} text="post text" disabled={false} />
    </I18nProvider>,
  );
}

/** The preview once drawn. */
async function preview(): Promise<HTMLImageElement> {
  return waitFor(() => {
    const img = document.querySelector<HTMLImageElement>("[data-share-image] img");
    if (!img || !img.complete || img.naturalWidth === 0) throw new Error("not drawn yet");
    return img;
  });
}

/** Web Share with files, as on a phone; headless Chromium has neither function. */
function stubShare(share: (data: ShareData) => Promise<void>): void {
  Object.defineProperty(navigator, "canShare", { configurable: true, value: () => true });
  Object.defineProperty(navigator, "share", { configurable: true, value: share });
}

afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  // Remove the own properties the stub defined; the prototype's (if any) show again.
  Reflect.deleteProperty(navigator, "canShare");
  Reflect.deleteProperty(navigator, "share");
  await commands.setColorScheme("light");
});

describe("ShareImage in a browser (#47)", () => {
  it("draws a 1200×675 PNG and saves that same image under the card's file name", async () => {
    renderImage();
    const img = await preview();
    expect(img.src.startsWith("data:image/png;base64,")).toBe(true);
    expect([img.naturalWidth, img.naturalHeight]).toEqual([CARD_WIDTH, CARD_HEIGHT]);
    expect(img.alt).toContain("Estimated IQ (reference only, US adults)");
    const saved: { name: string; url: string; inPage: boolean }[] = [];
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      saved.push({ name: this.download, url: this.href, inPage: this.isConnected });
    });
    await userEvent.click(screen.getByRole("button", { name: en["result.share.image.save"] }));
    click.mockRestore();
    // The link is never in the page: visit measurement watches the page's links.
    expect(saved).toEqual([{ name: CARD_FILE_NAME, url: img.src, inPage: false }]);
  });

  it("draws the same image in dark mode, and a different one for a different card", async () => {
    renderImage();
    const light = (await preview()).src;
    cleanup();
    await commands.setColorScheme("dark");
    renderImage();
    expect((await preview()).src).toBe(light);
    cleanup();
    renderImage(buildShareCard({ title: "Other", estimate: null, theta: null, notes: [] }));
    expect((await preview()).src).not.toBe(light);
  });

  it("hands the PNG and the post text to the share sheet where files can be shared", async () => {
    const share = vi.fn<(data: ShareData) => Promise<void>>().mockResolvedValue(undefined);
    stubShare(share);
    renderImage();
    await preview();
    await userEvent.click(screen.getByRole("button", { name: en["result.share.image.share"] }));
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    const data = share.mock.calls[0]?.[0];
    expect(data?.text).toBe("post text");
    const file = data?.files?.[0];
    expect(file?.name).toBe(CARD_FILE_NAME);
    expect(file?.type).toBe("image/png");
    expect(file?.size).toBeGreaterThan(1000);
  });

  it("says so when sharing fails, and stays quiet when the sheet is closed", async () => {
    const share = vi.fn<(data: ShareData) => Promise<void>>();
    stubShare(share);
    renderImage();
    await preview();
    const button = screen.getByRole("button", { name: en["result.share.image.share"] });
    share.mockRejectedValueOnce(new DOMException("closed", "AbortError"));
    await userEvent.click(button);
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    expect(document.querySelector("[data-share-failed]")).toBeNull();
    share.mockRejectedValueOnce(new DOMException("denied", "NotAllowedError"));
    await userEvent.click(button);
    await waitFor(() => expect(document.querySelector("[data-share-failed]")?.textContent).toBe(en["result.share.image.failed"]));
  });
});
