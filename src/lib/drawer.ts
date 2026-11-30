import type { OrnamentId } from "./library";

/**
 * The note in the little drawer's envelope. This file holds every word of it: the
 * presentation (ui/drawer/) never names a line, so replacing the copy here is all it takes.
 * Keep it short: the desk letter is the main letter, this is a small surprise.
 */
export interface SecretNote {
  title: string;
  subtitle?: string;
  /** A small drawing above the title (heart by default). */
  symbol?: OrnamentId;
  paragraphs: readonly string[];
  /** An optional last line, set apart in italics. */
  closing?: string;
  /** An optional small decoration below the text. */
  detail?: OrnamentId;
}

/** Placeholder copy only. Only the first line is a tone sample; the rest is marked as placeholder. */
export const SECRET_NOTE: SecretNote = {
  title: "A little something",
  subtitle: "Placeholder subtitle",
  symbol: "heart",
  paragraphs: [
    "You found a little something I left here just for you.",
    "Placeholder text. Replace this with a few short words of your own.",
  ],
  closing: "Placeholder sign-off",
  detail: "sparkle",
};
