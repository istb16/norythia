import { CARD_HEIGHT, CARD_WIDTH, axisX, type CardValue, type ShareCard } from "../../core/share/card.ts";

/** The card's colours and font, read from the design tokens (`--card-*`, `--font-sans`). */
export interface CardStyle {
  readonly paper: string;
  readonly ink: string;
  readonly muted: string;
  readonly primary: string;
  readonly accent: string;
  readonly rule: string;
  readonly font: string;
}

/** Reads the card's style from the document's tokens; the `--card-*` values are the same in both themes. */
export function readCardStyle(root: Element = document.documentElement): CardStyle {
  const css = getComputedStyle(root);
  const get = (name: string) => css.getPropertyValue(name).trim();
  return {
    paper: get("--card-paper"),
    ink: get("--card-ink"),
    muted: get("--card-muted"),
    primary: get("--card-primary"),
    accent: get("--card-accent"),
    rule: get("--card-rule"),
    font: get("--font-sans") || "sans-serif",
  };
}

const MARGIN = 72;
const RIGHT = CARD_WIDTH - MARGIN;
const WIDTH = RIGHT - MARGIN;

/** Writes one line, shrinking the font until it fits `maxWidth`. */
function line(
  ctx: CanvasRenderingContext2D,
  style: CardStyle,
  text: string,
  x: number,
  y: number,
  options: { size: number; weight?: number; color: string; align?: CanvasTextAlign; maxWidth?: number },
): void {
  const maxWidth = options.maxWidth ?? WIDTH;
  let size = options.size;
  const font = (s: number) => `${options.weight ?? 400} ${s}px ${style.font}`;
  ctx.font = font(size);
  while (size > 12 && ctx.measureText(text).width > maxWidth) {
    size -= 1;
    ctx.font = font(size);
  }
  ctx.fillStyle = options.color;
  ctx.textAlign = options.align ?? "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(text, x, y);
}

/** The logo mark: a 3×3 grid of dots whose last cell is an outline, completed by inference. */
function mark(ctx: CanvasRenderingContext2D, style: CardStyle, x: number, y: number, size: number): void {
  const unit = size / 16;
  ctx.fillStyle = style.primary;
  ctx.strokeStyle = style.primary;
  ctx.lineWidth = unit;
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const cx = x + (3 + col * 5) * unit;
      const cy = y + (3 + row * 5) * unit;
      ctx.beginPath();
      if (row === 2 && col === 2) {
        ctx.arc(cx, cy, 1.25 * unit, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.arc(cx, cy, 1.75 * unit, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function secondaryText(value: CardValue): string {
  return `${value.label}  ${value.value}  ${value.interval}`;
}

/** Draws the card at 1200×675 CSS pixels; the canvas may be larger by `scale`. */
export function drawCard(ctx: CanvasRenderingContext2D, card: ShareCard, style: CardStyle, scale = 1): void {
  ctx.save();
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.fillStyle = style.paper;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  ctx.fillStyle = style.primary;
  ctx.fillRect(0, 0, CARD_WIDTH, 10);

  // Header: the mark, the name, and what was taken.
  mark(ctx, style, MARGIN, 52, 44);
  line(ctx, style, "NORYTHIA", MARGIN + 60, 88, { size: 34, weight: 700, color: style.ink, maxWidth: 400 });
  line(ctx, style, card.title, MARGIN, 158, { size: 32, color: style.muted });

  // Vertical budget: the notes stand above the footer and are never dropped (they qualify the
  // value), so the large value shrinks to leave them room.
  const footerY = CARD_HEIGHT - 36;
  const noteSize = 22;
  const noteStep = 30;
  const notesTop = card.notes.length > 0 ? footerY - 44 - (card.notes.length - 1) * noteStep : footerY;
  const bottom = notesTop - (card.notes.length > 0 ? 34 : 20);
  const fixed = (card.primary ? 46 + 56 : 0) + (card.axis ? 88 : 0) + (card.secondary ? 46 : 0);
  const valueSize = Math.min(120, Math.max(56, bottom - 158 - fixed - 10));

  let y = 158;
  if (card.primary) {
    y += 46;
    line(ctx, style, card.primary.label, MARGIN, y, { size: 30, weight: 600, color: style.ink });
    y += valueSize + 10;
    line(ctx, style, card.primary.value, MARGIN, y, { size: valueSize, weight: 700, color: style.primary });
    y += 56;
    line(ctx, style, card.primary.interval, MARGIN, y, { size: 30, color: style.ink });
  }

  if (card.axis) {
    const axisY = y + 50;
    const { axis } = card;
    ctx.strokeStyle = style.rule;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(MARGIN, axisY);
    ctx.lineTo(RIGHT, axisY);
    ctx.stroke();
    for (const x of [MARGIN, RIGHT]) {
      ctx.beginPath();
      ctx.moveTo(x, axisY - 10);
      ctx.lineTo(x, axisY + 10);
      ctx.stroke();
    }
    const lo = axisX(axis.lo, axis, MARGIN, RIGHT);
    const hi = axisX(axis.hi, axis, MARGIN, RIGHT);
    ctx.fillStyle = style.accent;
    ctx.globalAlpha = 0.35;
    ctx.fillRect(lo, axisY - 9, Math.max(2, hi - lo), 18);
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(axisX(axis.value, axis, MARGIN, RIGHT), axisY, 12, 0, Math.PI * 2);
    ctx.fillStyle = style.primary;
    ctx.fill();
    y = axisY + 38;
    line(ctx, style, axis.minLabel, MARGIN, y, { size: 22, color: style.muted, maxWidth: 300 });
    line(ctx, style, axis.maxLabel, RIGHT, y, { size: 22, color: style.muted, align: "right", maxWidth: 300 });
  }

  if (card.secondary) {
    y += 46;
    line(ctx, style, secondaryText(card.secondary), MARGIN, y, { size: 26, color: style.ink });
  }

  let noteY = notesTop;
  for (const note of card.notes) {
    line(ctx, style, note, MARGIN, noteY, { size: noteSize, color: style.muted });
    noteY += noteStep;
  }

  line(ctx, style, card.site, MARGIN, footerY, { size: 24, weight: 600, color: style.ink, maxWidth: 500 });
  line(ctx, style, card.hashtag, RIGHT, footerY, { size: 24, color: style.primary, align: "right", maxWidth: 400 });
  ctx.restore();
}
