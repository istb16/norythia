import { useEffect, useState } from "react";
import { CARD_FILE_NAME, CARD_HEIGHT, CARD_WIDTH, cardTexts, type ShareCard } from "../../core/share/card.ts";
import { useT } from "../../i18n/index.ts";
import { Button } from "../ui/Button.tsx";
import { drawCard, readCardStyle } from "./drawCard.ts";
import styles from "./ShareImage.module.css";

/**
 * Draws the card into a PNG data URL, in the browser only (#47). Returns null
 * when the browser has no 2D canvas. A data URL, not a blob URL: the CSP
 * allows `img-src data:` and nothing is fetched to read it back.
 */
async function renderCard(card: ShareCard): Promise<string | null> {
  if (typeof document === "undefined") return null;
  // Wait for the web font, so the card is not drawn with a fallback face.
  await document.fonts?.ready;
  const canvas = document.createElement("canvas");
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  drawCard(ctx, card, readCardStyle());
  return canvas.toDataURL("image/png");
}

/** The PNG of a data URL as a file, decoded in memory. */
export function dataUrlToFile(url: string, name: string): File {
  const [head = "", body = ""] = url.split(",");
  const type = /^data:([^;,]+)/.exec(head)?.[1] ?? "image/png";
  const bytes = Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
  return new File([bytes], name, { type });
}

/**
 * Saves the PNG. The link is made for the press and never put in the page:
 * its address is the image itself, and visit measurement watches the page's links.
 */
function saveImage(url: string): void {
  const link = document.createElement("a");
  link.href = url;
  link.download = CARD_FILE_NAME;
  link.click();
}

/** Whether this browser can hand a PNG with text to another app (Web Share with files). */
export function canShareFiles(): boolean {
  if (typeof navigator === "undefined" || typeof navigator.canShare !== "function" || typeof File === "undefined") {
    return false;
  }
  try {
    return navigator.canShare({ files: [new File([new Uint8Array(0)], CARD_FILE_NAME, { type: "image/png" })] });
  } catch {
    return false;
  }
}

export interface ShareImageProps {
  readonly card: ShareCard;
  /** The post text, handed over with the image where the browser can share files. */
  readonly text: string;
  /** True while the post text is over the length limit. */
  readonly disabled: boolean;
}

/**
 * The share image: a preview, and either "share image and text" (Web Share
 * with files, mostly phones) or "save image" with a note to attach it in the
 * X post window. Saving is offered in both cases. Nothing is sent anywhere.
 */
export function ShareImage({ card, text, disabled }: ShareImageProps) {
  const t = useT();
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [canShare] = useState(canShareFiles);
  const key = JSON.stringify(card);

  useEffect(() => {
    let live = true;
    void renderCard(JSON.parse(key) as ShareCard).then(
      (next) => {
        if (live) setUrl(next);
      },
      () => {
        if (live) setUrl(null);
      },
    );
    return () => {
      live = false;
    };
  }, [key]);

  async function share() {
    if (!url) return;
    setFailed(false);
    try {
      await navigator.share({ files: [dataUrlToFile(url, CARD_FILE_NAME)], text });
    } catch (error) {
      // Closing the share sheet is not a failure.
      if (!(error instanceof DOMException && error.name === "AbortError")) setFailed(true);
    }
  }

  return (
    <div className={styles.image} data-share-image>
      {url && <img className={styles.preview} src={url} width={CARD_WIDTH} height={CARD_HEIGHT} alt={cardTexts(card).join(" ")} />}
      <div className={styles.actions}>
        {canShare && (
          <Button variant="secondary" onClick={() => void share()} disabled={!url || disabled} data-share-files>
            {t("result.share.image.share")}
          </Button>
        )}
        <Button variant="secondary" disabled={!url} onClick={() => url && saveImage(url)} data-save-image>
          {t("result.share.image.save")}
        </Button>
      </div>
      <p className={styles.hint}>{t("result.share.image.hint")}</p>
      {failed && (
        <p className={styles.hint} role="status" data-share-failed>
          {t("result.share.image.failed")}
        </p>
      )}
    </div>
  );
}
