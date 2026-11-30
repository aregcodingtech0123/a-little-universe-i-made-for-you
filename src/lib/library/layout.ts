import type { Rect } from "../readerLayout";
import { isPhonePortrait } from "../viewportTier";

export interface BookLayout {
  /** The right-hand page: the 3D book lands under it and the reader's page lies over it. */
  rect: Rect;
  /** Two pages side by side. Small screens show one page at a time. */
  spread: boolean;
}

/**
 * Where an open book sits on screen, in px. Both sides use this (like `readerRect`
 * does for the notebook): the 3D book flies to this rectangle and the HTML page is
 * laid over it. On a wide screen the rectangle is the right-hand page and the opened
 * cover lies to its left; on a small screen it is the one page, centred.
 */

/** Vertical reserves under the overlay Back control. Keep in sync with reader phone rules. */
function portraitChrome(width: number, height: number) {
  const portrait = height >= width;
  if (!portrait) return { top: 24, bottom: 24 };
  if (isPhonePortrait(width, height)) {
    return { top: 118, bottom: 20 };
  }
  return { top: 124, bottom: 24 };
}

export function bookLayout(width: number, height: number): BookLayout {
  const portrait = height >= width;
  const { top, bottom } = portraitChrome(width, height);
  const freeH = height - top - bottom;
  const spread = !portrait && width >= 880 && height >= 540;

  if (spread) {
    const w = Math.min(430, width * 0.4);
    const h = Math.min(freeH, w * 1.38, 600);
    return { rect: { x: width / 2, y: top + (freeH - h) / 2, width: w, height: h }, spread };
  }

  const w = portrait ? Math.min(460, width - 48) : Math.min(420, width - 120);
  const h = Math.min(freeH, w * 1.38, 600);
  return { rect: { x: (width - w) / 2, y: top + (freeH - h) / 2, width: w, height: h }, spread };
}
