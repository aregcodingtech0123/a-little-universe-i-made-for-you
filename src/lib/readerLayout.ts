import type { ReadableId } from "./deskItems";
import { isPhonePortrait } from "./viewportTier";

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Where a readable page sits on screen, in px. Both sides use this: the 3D paper
 * flies to this rectangle and the HTML page fades in on top of it, so the page
 * you read is the one that came off the desk.
 *
 * For the notebook this is the right-hand page; the opened cover lies to its left.
 */
/** Vertical chrome for readable pages. Shared top convention for phone held-photo layout. */
export function portraitChrome(width: number, height: number) {
  const portrait = height >= width;
  if (!portrait) return { top: 24, bottom: 24 };
  if (isPhonePortrait(width, height)) {
    // Keep in sync with Overlay .back (`--phone-back-top`) on phone portrait.
    return { top: 118, bottom: 20 };
  }
  return { top: 124, bottom: 24 };
}

export function readerRect(id: ReadableId, width: number, height: number): Rect {
  const portrait = height >= width;
  const { top, bottom } = portraitChrome(width, height);
  const freeH = height - top - bottom;

  if (id === "letter") {
    const w = Math.min(portrait ? 540 : 520, width - 40);
    const h = Math.min(freeH, portrait ? 720 : 700);
    return { x: (width - w) / 2, y: top + (freeH - h) / 2, width: w, height: h };
  }

  const w = portrait ? Math.min(460, width - 48) : Math.min(400, width * 0.4);
  const h = Math.min(freeH, w * 1.38, 580);
  return { x: portrait ? (width - w) / 2 : width / 2, y: top + (freeH - h) / 2, width: w, height: h };
}

/**
 * How far a note's slip may reach beyond the notebook page it lies on, in px: up and
 * down into free screen (never under the Back control), and, on wide screens,
 * left over the opened cover. A loose sheet is allowed to be bigger than the page.
 */
export function slipReach(rect: Rect, width: number, height: number) {
  const portrait = height >= width;
  const { top, bottom } = portraitChrome(width, height);
  const above = rect.y - top;
  const below = height - bottom - (rect.y + rect.height);
  return {
    y: Math.round(Math.max(0, Math.min(70, above, below))),
    // short landscape screens have no spare height, so the slip takes the whole spread instead
    left: portrait ? 0 : Math.round(rect.width * (rect.height < 500 ? 0.9 : 0.3)),
  };
}
