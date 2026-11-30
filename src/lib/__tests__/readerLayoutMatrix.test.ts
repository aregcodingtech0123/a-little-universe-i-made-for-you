import { describe, expect, it } from "vitest";
import { readerRect, slipReach } from "../readerLayout";
import {
  PHASE3_FROZEN_DESKTOP,
  PHASE3_FROZEN_LANDSCAPE_PHONE,
  PHASE3_FROZEN_TABLET_PORTRAIT,
  PHASE3_PHONE_PORTRAIT_VIEWPORTS,
} from "../viewportTier";

/** Pre–Task 4.2 portrait chrome for non-phone (tablet portrait). */
function legacyPortraitChrome(height: number, width: number) {
  return height >= width ? { top: 124, bottom: 24 } : { top: 24, bottom: 24 };
}

function legacyReaderRect(id: "letter" | "notebook", width: number, height: number) {
  const portrait = height >= width;
  const { top, bottom } = legacyPortraitChrome(height, width);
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

describe("readerLayout matrix (Task 4.2.1)", () => {
  it("returns exact legacy rects for non-phone regression viewports", () => {
    const cases: Array<readonly [number, number]> = [
      ...PHASE3_FROZEN_TABLET_PORTRAIT,
      ...PHASE3_FROZEN_DESKTOP,
      ...PHASE3_FROZEN_LANDSCAPE_PHONE,
    ];
    for (const [w, h] of cases) {
      expect(readerRect("letter", w, h)).toEqual(legacyReaderRect("letter", w, h));
      expect(readerRect("notebook", w, h)).toEqual(legacyReaderRect("notebook", w, h));
    }
  });

  it("uses phone chrome reserves on all seven phone viewports", () => {
    for (const [w, h] of PHASE3_PHONE_PORTRAIT_VIEWPORTS) {
      const letter = readerRect("letter", w, h);
      const notebook = readerRect("notebook", w, h);
      const freeH = h - 118 - 20;
      expect(letter.y).toBeGreaterThanOrEqual(118);
      expect(letter.height).toBeLessThanOrEqual(freeH);
      expect(notebook.height).toBeLessThanOrEqual(freeH);
      const reach = slipReach(notebook, w, h);
      expect(reach.y).toBeGreaterThanOrEqual(0);
      expect(reach.y).toBeLessThanOrEqual(70);
    }
  });
});