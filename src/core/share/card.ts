import { HASHTAG, SITE_URL } from "../../config.ts";

/**
 * The share image (#47): what goes on the card, decided without the DOM so it
 * can be tested. The drawing (`src/components/share/drawCard.ts`) only lays
 * these strings and numbers out. Every string comes from the display
 * language's catalog, so the wording checks cover the image too.
 */

/** The card's size in CSS pixels: 16:9, the size X shows without cropping. */
export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 675;

/** The file name of the saved or shared image. */
export const CARD_FILE_NAME = "norythia-result.png";

/** A labelled value with its interval text, as the result screen shows it. */
export interface CardValue {
  readonly label: string;
  readonly value: string;
  readonly interval: string;
}

/** Where an estimate and its interval sit on the display range, for the number line. */
export interface CardAxis {
  readonly value: number;
  readonly lo: number;
  readonly hi: number;
  readonly min: number;
  readonly max: number;
  /** The end labels, already formatted. */
  readonly minLabel: string;
  readonly maxLabel: string;
}

export interface CardInput {
  readonly title: string;
  /** The named estimate, present only when the estimate box is checked. */
  readonly estimate: (CardValue & { readonly axis: CardAxis }) | null;
  /** θ (or z), present only when its box is checked. */
  readonly theta: CardValue | null;
  /** Lines that qualify the value (limits, not comparable, experimental). */
  readonly notes: readonly string[];
}

export interface ShareCard {
  readonly title: string;
  /** The value shown large: the estimate when there is one, else θ, else nothing. */
  readonly primary: CardValue | null;
  readonly axis: CardAxis | null;
  /** θ beside an estimate, shown small. */
  readonly secondary: CardValue | null;
  readonly notes: readonly string[];
  readonly site: string;
  readonly hashtag: string;
}

export function buildShareCard(input: CardInput): ShareCard {
  const { estimate, theta } = input;
  return {
    title: input.title,
    primary: estimate ?? theta,
    axis: estimate?.axis ?? null,
    secondary: estimate ? theta : null,
    notes: input.notes,
    site: new URL(SITE_URL).host,
    hashtag: HASHTAG,
  };
}

/**
 * Every text on the card in reading order, one entry per line drawn. The
 * image's alternative text joins these, and the tests run the wording checks
 * on them as one block.
 */
export function cardTexts(card: ShareCard): string[] {
  const value = (v: CardValue | null) => (v ? [v.label, v.value, v.interval] : []);
  return [
    "NORYTHIA",
    card.title,
    ...value(card.primary),
    ...(card.axis ? [card.axis.minLabel, card.axis.maxLabel] : []),
    ...value(card.secondary),
    ...card.notes,
    card.site,
    card.hashtag,
  ];
}

/** A value's position between `x0` and `x1` on the display range, clamped to the ends. */
export function axisX(value: number, axis: Pick<CardAxis, "min" | "max">, x0: number, x1: number): number {
  const span = axis.max - axis.min;
  const share = span > 0 ? (value - axis.min) / span : 0.5;
  return x0 + Math.min(1, Math.max(0, share)) * (x1 - x0);
}

/** The display range of an estimated IQ: the score at the lowest and highest shown z. */
export function iqRange(norms: {
  readonly scores: { readonly iq: { readonly mean: number; readonly sd: number } };
  readonly display: { readonly zMin: number; readonly zMax: number };
}): { readonly min: number; readonly max: number } {
  const { mean, sd } = norms.scores.iq;
  return { min: mean + norms.display.zMin * sd, max: mean + norms.display.zMax * sd };
}
