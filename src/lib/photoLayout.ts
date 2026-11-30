import type { Rect } from "./readerLayout";
import { POLAROID } from "./photoWall";
import { isPhonePortrait } from "./viewportTier";

/** Space kept under the held photograph for the "Turn Over" button (48px button + margins). Tablet/desktop portrait + landscape. */
const BUTTON_ROOM = 96;

/** Gap between the card's bottom edge and the top of the PhotoPill (phone held photo). */
const PHONE_CARD_GAP = 12;

/**
 * Phones ≤600px tall — same breakpoint as `overviewInsets` / Overlay short-phone nav.
 * Nav *band* (128/160) stays in sync with scene/cameraPose.ts; held-photo layout also reserves
 * hint + chip stack height above that inset (DOM-measured).
 */
const SHORT_PHONE_HEIGHT = 600;
const PHONE_NAV_BAND_SHORT = 128;
const PHONE_NAV_BAND_TALL = 160;

/** Overlay `--phone-nav-bottom` with zero safe-area (layout tests). */
const PHONE_NAV_BOTTOM_INSET_SHORT = 12;
const PHONE_NAV_BOTTOM_INSET_TALL = 24;

/**
 * `.nav` block height above its `bottom` offset (hint + chips). Short tier: 171px at 320×568
 * (= 128px overview band + ~43px hint/margin); tall tier: 160px band on tall home overview.
 */
const PHONE_NAV_STACK_ABOVE_BOTTOM_SHORT = PHONE_NAV_BAND_SHORT + 43;
const PHONE_NAV_STACK_ABOVE_BOTTOM_TALL = PHONE_NAV_BAND_TALL;

const PHONE_PILL_HEIGHT = 48;
/** Space between PhotoPill bottom edge and top of nav stack. */
const PHONE_PILL_ABOVE_NAV_GAP = 8;

/**
 * Overlay phone `.back`: `--phone-back-top` 64px (safe-area 0); `min-height` 44px border-box;
 * label may wrap to ~56px when `min(72vw, 19rem)` is tight.
 */
export const PHONE_BACK_TOP = 64;
export const PHONE_BACK_MIN_OUTER_HEIGHT = 44;
/** Deliberate visual gap between Back outer bottom and the held-card layout band. */
export const PHONE_BACK_TO_CARD_GAP = 12;

/** Conservative Back outer height from Overlay `.back` phone rules. */
export function phoneBackOuterHeight(width: number): number {
  const labelMaxPx = Math.min(width * 0.72, 304);
  return labelMaxPx <= 230 ? 56 : PHONE_BACK_MIN_OUTER_HEIGHT;
}

/** Top of the vertical band where a held Polaroid is laid out (below Back + gap). */
export function phonePhotoTopReserve(width: number): number {
  return PHONE_BACK_TOP + phoneBackOuterHeight(width) + PHONE_BACK_TO_CARD_GAP;
}

/**
 * Phone portrait foot chrome for a held photo: nav inset + visible nav stack, pill above chips,
 * gap, then card. Pill offset: Photos.module.css phone `.pillWrap` (must stay in sync).
 */
export function phonePhotoBottomReserve(height: number): number {
  const short = height <= SHORT_PHONE_HEIGHT;
  const navBottom = short ? PHONE_NAV_BOTTOM_INSET_SHORT : PHONE_NAV_BOTTOM_INSET_TALL;
  const navStack = short ? PHONE_NAV_STACK_ABOVE_BOTTOM_SHORT : PHONE_NAV_STACK_ABOVE_BOTTOM_TALL;
  return navBottom + navStack + PHONE_PILL_ABOVE_NAV_GAP + PHONE_PILL_HEIGHT + PHONE_CARD_GAP;
}

/**
 * Where a held Polaroid sits on screen, in px.
 *
 * **Consumers (must stay in sync):**
 * - `PhotoWall.tsx` — `poseForRect(..., photoRect(...))` lands the active 3D card here.
 * - `PhotoFace.tsx` — caption and back note are clipped to this box (`--w` = `rect.width`).
 * - `lib/corverde/anchors.ts` — `pageRect("photo", …)` for Corverde `besidePage()`.
 *
 * **Phone portrait (`isPhonePortrait`):** `top` from `phonePhotoTopReserve` (Back foot + gap);
 * `bottom` from `phonePhotoBottomReserve` (nav stack + pill above chips + gaps). Width
 * `min(360, width − 48)`.
 *
 * **Other portrait / landscape:** legacy formula — top 124 / 24, `BUTTON_ROOM` 96 below.
 */
export function photoRect(width: number, height: number): Rect {
  if (isPhonePortrait(width, height)) {
    const top = phonePhotoTopReserve(width);
    const bottom = phonePhotoBottomReserve(height);
    const free = Math.max(120, height - top - bottom);
    let w = Math.min(360, width - 48);
    let h = w * POLAROID.ratio;
    if (h > free) {
      h = free;
      w = h / POLAROID.ratio;
    }
    return { x: (width - w) / 2, y: top + (free - h) / 2, width: w, height: h };
  }

  const portrait = height >= width;
  const top = portrait ? 124 : 24;
  const free = Math.max(120, height - top - BUTTON_ROOM);
  let w = portrait ? Math.min(360, width - 48) : Math.min(440, width * 0.4);
  let h = w * POLAROID.ratio;
  if (h > free) {
    h = free;
    w = h / POLAROID.ratio;
  }
  return { x: (width - w) / 2, y: top + (free - h) / 2, width: w, height: h };
}