import { describe, expect, it } from "vitest";
import { readerRect, slipReach } from "../readerLayout";
import { PHASE3_FROZEN_TABLET_PORTRAIT, PHASE3_PHONE_PORTRAIT_VIEWPORTS } from "../viewportTier";

describe("readerLayout phone portrait isolation", () => {
  it("uses legacy portrait reserves on tablet portrait", () => {
    for (const [w, h] of PHASE3_FROZEN_TABLET_PORTRAIT) {
      const letter = readerRect("letter", w, h);
      expect(letter.y).toBeGreaterThanOrEqual(124);
      expect(letter.height).toBeLessThanOrEqual(h - 124 - 24);
    }
  });

  it("adjusts vertical reserves only on phone portrait viewports", () => {
    for (const [w, h] of PHASE3_PHONE_PORTRAIT_VIEWPORTS) {
      const letter = readerRect("letter", w, h);
      expect(letter.y).toBeGreaterThanOrEqual(118);
      expect(letter.height).toBeLessThanOrEqual(h - 118 - 20);
      const reach = slipReach(letter, w, h);
      expect(reach.y).toBeGreaterThanOrEqual(0);
    }
  });

  it("keeps desktop landscape reserves", () => {
    const letter = readerRect("letter", 1280, 800);
    expect(letter.y).toBeGreaterThanOrEqual(24);
  });
});