import { describe, expect, it } from "vitest";
import { bookLayout, type BookLayout } from "../layout";
import {
  PHASE3_FROZEN_DESKTOP,
  PHASE3_FROZEN_LANDSCAPE_PHONE,
  PHASE3_FROZEN_TABLET_PORTRAIT,
} from "../../viewportTier";

/** Pre–Task 4.3 formula (fixed 124 / 24 portrait reserves). */
function legacyBookLayout(width: number, height: number): BookLayout {
  const portrait = height >= width;
  const top = portrait ? 124 : 24;
  const freeH = height - top - 24;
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

describe("bookLayout matrix: frozen non-phone", () => {
  const frozen = [
    ...PHASE3_FROZEN_DESKTOP,
    ...PHASE3_FROZEN_TABLET_PORTRAIT,
    ...PHASE3_FROZEN_LANDSCAPE_PHONE,
  ];

  for (const [w, h] of frozen) {
    it(`legacy layout unchanged at ${w}x${h}`, () => {
      expect(bookLayout(w, h)).toEqual(legacyBookLayout(w, h));
    });
  }
});