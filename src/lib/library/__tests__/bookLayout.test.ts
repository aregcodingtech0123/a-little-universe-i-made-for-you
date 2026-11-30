import { describe, expect, it } from "vitest";
import { bookLayout } from "../layout";
import { PHASE3_FROZEN_TABLET_PORTRAIT, PHASE3_PHONE_PORTRAIT_VIEWPORTS } from "../../viewportTier";

describe("bookLayout phone portrait isolation", () => {
  it("uses legacy portrait reserves on tablet portrait", () => {
    for (const [w, h] of PHASE3_FROZEN_TABLET_PORTRAIT) {
      const { rect } = bookLayout(w, h);
      expect(rect.y).toBeGreaterThanOrEqual(124);
      expect(rect.height).toBeLessThanOrEqual(h - 124 - 24);
    }
  });

  it("adjusts vertical reserves only on phone portrait viewports", () => {
    for (const [w, h] of PHASE3_PHONE_PORTRAIT_VIEWPORTS) {
      const { rect, spread } = bookLayout(w, h);
      expect(spread).toBe(false);
      expect(rect.y).toBeGreaterThanOrEqual(118);
      expect(rect.height).toBeLessThanOrEqual(h - 118 - 20);
      expect(rect.width).toBeLessThanOrEqual(w - 48);
    }
  });

  it("keeps desktop landscape spread and reserves", () => {
    const wide = bookLayout(1280, 800);
    expect(wide.spread).toBe(true);
    expect(wide.rect.y).toBeGreaterThanOrEqual(24);
    const land = bookLayout(844, 390);
    expect(land.spread).toBe(false);
    expect(land.rect.y).toBeGreaterThanOrEqual(24);
  });
});