import type { Rect } from "./readerLayout";

/** Space kept under the envelope for the "Break the seal" button (48px button + its margins). */
const BUTTON_ROOM = 96;

/**
 * Where the sealed envelope is held on screen, in px. The 3D envelope flies to this
 * rectangle (like the notebook flies to `readerRect`), centred, with room above for the
 * Back control on a phone and below for the "Break the seal" button.
 */
export function envelopeRect(width: number, height: number): Rect {
  const portrait = height >= width;
  const top = portrait ? 124 : 24;
  const free = Math.max(120, height - top - BUTTON_ROOM);
  let w = portrait ? Math.min(380, width - 56) : Math.min(440, width * 0.42);
  let h = w / 1.5;
  if (h > free) {
    h = free;
    w = h * 1.5;
  }
  return { x: (width - w) / 2, y: top + (free - h) / 2, width: w, height: h };
}

/**
 * Where the unfolded note lies on screen, in px: a small page, not a long letter. Both the
 * 3D sheet and the HTML note use this rectangle, so the text sits exactly on the paper.
 */
export function noteRect(width: number, height: number): Rect {
  const portrait = height >= width;
  const top = portrait ? 124 : 24;
  const free = height - top - 24;
  const maxW = Math.min(380, width - 48);
  const h = Math.min(free, maxW * 1.32, 540);
  // a short landscape screen gives a wide, short page rather than a stretched one
  const w = Math.min(maxW, Math.max(h * 0.9, 260));
  return { x: (width - w) / 2, y: top + (free - h) / 2, width: w, height: h };
}
