import type { Book } from "@/lib/library";
import { THEMES } from "@/lib/library/themes";

/** The shelf (counted from the bottom) that holds the library. It is the one at the camera's eye line. */
export const HERO_SHELF = 2;

/** Space between neighbouring books, in metres. */
const GAP = 0.006;

export interface Slot {
  /** Shelf x of the book's back cover (its left side as seen from the front). */
  x: number;
  thickness: number;
  height: number;
}

/** The books stand side by side in data order, centred on the shelf. */
export function layoutBooks(books: readonly Book[]) {
  const sizes = books.map((b) => ({ thickness: THEMES[b.theme].thickness, height: THEMES[b.theme].height }));
  const total = sizes.reduce((sum, s) => sum + s.thickness, 0) + GAP * Math.max(0, books.length - 1);
  let x = -total / 2;
  const slots: Slot[] = sizes.map((s) => {
    const slot = { x, ...s };
    x += s.thickness + GAP;
    return slot;
  });
  return { slots, min: -total / 2, max: total / 2 };
}
