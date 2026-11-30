import { describe, expect, it } from "vitest";
import { windowNoteRect } from "../windowLayout";
import {
  PHASE3_FROZEN_DESKTOP,
  PHASE3_FROZEN_LANDSCAPE_PHONE,
  PHASE3_FROZEN_TABLET_PORTRAIT,
} from "../viewportTier";

/** Pre–Task 4.4 `windowNoteRect` (tablet/desktop/landscape unchanged). */
function legacyWindowNoteRect(width: number, height: number) {
  const portrait = height >= width;
  const top = portrait ? 100 : 20;

  if (portrait) {
    const panelBand = Math.min(280, height * 0.38);
    const freeH = height - top - panelBand - 16;
    const w = Math.min(400, width - 32);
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

describe("windowNoteRect matrix: frozen non-phone", () => {
  const frozen = [
    ...PHASE3_FROZEN_DESKTOP,
    ...PHASE3_FROZEN_TABLET_PORTRAIT,
    ...PHASE3_FROZEN_LANDSCAPE_PHONE,
  ];

  for (const [w, h] of frozen) {
    it(`legacy layout unchanged at ${w}x${h}`, () => {
      expect(windowNoteRect(w, h)).toEqual(legacyWindowNoteRect(w, h));
    });
  }
});