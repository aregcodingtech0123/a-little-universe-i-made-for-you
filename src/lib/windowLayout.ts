import type { Rect } from "./readerLayout";
import { isPhonePortrait } from "./viewportTier";

/** Bottom sheet reserve on phone portrait — keep in sync with Overlay `min(40vh, 270px)` + bottom inset. */
function phoneWindowSheetBand(height: number): number {
  const sheet = Math.min(height * 0.4, 270);
  return sheet + 12 + 12;
}

/**
 * Where a window note sits on screen, in px: over the window view, leaving room for the panel.
 */
export function windowNoteRect(width: number, height: number): Rect {
  const portrait = height >= width;
  const phone = isPhonePortrait(width, height);
  const top = portrait ? (phone ? 118 : 100) : 20;

  if (portrait) {
    const panelBand = phone ? phoneWindowSheetBand(height) : Math.min(280, height * 0.38);
    const freeH = height - top - panelBand - 16;
    const w = Math.min(400, width - (phone ? 48 : 32));
    const h = Math.min(freeH, 420, w * 1.15);
    return { x: (width - w) / 2, y: top + Math.max(0, (freeH - h) / 2), width: w, height: h };
  }

  const panelW = Math.min(360, width * 0.38);
  const margin = 20;
  const availW = width - panelW - margin * 3;
  const w = Math.min(440, availW);
  const h = Math.min(height - top - 40, 480, w * 1.1);
  return {
    x: margin + (availW - w) / 2,
    y: top + (height - top - 40 - h) / 2,
    width: w,
    height: h,
  };
}