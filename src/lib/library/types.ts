/**
 * The Little Library's content model. Everything here is plain data: the UI never
 * names an individual book, page or insert, so editing the files in `books/` is
 * all it takes to change what the library says.
 */
export type BookId = string;
export type InsertId = string;

/** Looks (colours, size, cover decoration) live in `themes.ts`. */
export type ThemeId = "emerald" | "sage" | "navy" | "cream" | "midnight";

/** Small line drawings available to pages and inserts (see `components/ui/library/Ornaments.tsx`). */
export type OrnamentId =
  | "star"
  | "moon"
  | "heart"
  | "leaf"
  | "sun"
  | "cup"
  | "compass"
  | "flower"
  | "book"
  | "umbrella"
  | "city"
  | "dice"
  | "footsteps"
  | "constellation"
  | "sparkle"
  | "feather"
  | "letter";

export interface Polaroid {
  /** Path below `public/`, e.g. "/library/moments/one.jpg". Leave out for a placeholder frame. */
  image?: string;
  caption: string;
  date?: string;
  /** Short note on the back of the photograph; shown when it is turned over. */
  back: string;
}

/**
 * A page's `kind` picks its layout. Every page is self-contained, so pages can be
 * reordered freely. A page may carry one `insert` (a hidden extra), by id.
 */
export type BookPage =
  | { kind: "observation"; heading?: string; text: string; ornament?: OrnamentId; insert?: InsertId }
  | { kind: "memories"; polaroids: readonly Polaroid[]; note?: string; insert?: InsertId }
  | {
      kind: "place";
      title: string;
      description: string;
      /** The "Why this place?" note. */
      why: string;
      /** Path below `public/`. Leave out for an illustration placeholder. */
      image?: string;
      /** Small text for the travel stamp, e.g. a region. */
      stamp?: string;
    }
  | { kind: "activity"; title: string; text: string; ornament: OrnamentId }
  | { kind: "passage"; text: string; ornament?: OrnamentId }
  | { kind: "finale"; text: string; insert: InsertId };

/** A small extra tucked into a page: a pressed flower, a folded letter, a hidden message. */
export interface Insert {
  id: InsertId;
  kind: "flower" | "letter" | "secret";
  /** Accessible name of the thing to click, e.g. "A pressed flower". */
  label: string;
  title: string;
  paragraphs: readonly string[];
  /** Overrides the drawing used for the clickable object (a star or a heart for "secret"). */
  glyph?: OrnamentId;
}

export interface Book {
  id: BookId;
  title: string;
  subtitle: string;
  theme: ThemeId;
  /** In reading order. Wide screens show them two at a time, small screens one. */
  pages: readonly BookPage[];
  inserts?: readonly Insert[];
}
