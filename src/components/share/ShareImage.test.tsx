// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildShareCard } from "../../core/share/card.ts";
import { I18nProvider } from "../../i18n/index.ts";
import { en } from "../../i18n/messages/en.ts";
import { canShareFiles, dataUrlToFile, ShareImage } from "./ShareImage.tsx";

const card = buildShareCard({ title: "T", estimate: null, theta: null, notes: [] });

function renderImage(disabled = false) {
  return render(
    <I18nProvider initialLocale="en">
      <ShareImage card={card} text="post" disabled={disabled} />
    </I18nProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("ShareImage (#47)", () => {
  it("decodes a PNG data URL into a file in memory", async () => {
    const file = dataUrlToFile("data:image/png;base64,iVBORw0KGgo=", "a.png");
    expect(file.name).toBe("a.png");
    expect(file.type).toBe("image/png");
    expect([...new Uint8Array(await file.arrayBuffer())]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  });

  it("can share files only where the browser says so", () => {
    vi.stubGlobal("navigator", { ...navigator, canShare: undefined });
    expect(canShareFiles()).toBe(false);
    vi.stubGlobal("navigator", { ...navigator, canShare: () => false });
    expect(canShareFiles()).toBe(false);
    vi.stubGlobal("navigator", {
      ...navigator,
      canShare: () => {
        throw new TypeError("no");
      },
    });
    expect(canShareFiles()).toBe(false);
    vi.stubGlobal("navigator", { ...navigator, canShare: (data: ShareData) => (data.files?.length ?? 0) === 1 });
    expect(canShareFiles()).toBe(true);
  });

  it("without a canvas: no preview, a disabled save button, no share button, and the note", async () => {
    vi.stubGlobal("navigator", { ...navigator, canShare: undefined });
    const { container } = renderImage();
    await act(async () => {});
    expect(container.querySelector("img")).toBeNull();
    expect((screen.getByRole("button", { name: en["result.share.image.save"] }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByRole("button", { name: en["result.share.image.share"] })).toBeNull();
    expect(container.textContent).toContain(en["result.share.image.hint"]);
  });

  it("offers the share button where files can be shared, disabled until the image exists", async () => {
    vi.stubGlobal("navigator", { ...navigator, canShare: () => true, share: vi.fn() });
    renderImage();
    await act(async () => {});
    const button = screen.getByRole("button", { name: en["result.share.image.share"] }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    fireEvent.click(button);
    expect(navigator.share).not.toHaveBeenCalled();
  });
});
