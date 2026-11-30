import { describe, expect, it } from "vitest";
import {
  isDesktopLayout,
  isPhonePortrait,
  isTabletPortrait,
  PHASE3_FROZEN_DESKTOP,
  PHASE3_FROZEN_LANDSCAPE_PHONE,
  PHASE3_FROZEN_TABLET_PORTRAIT,
  PHASE3_PHONE_PORTRAIT_VIEWPORTS,
  PHONE_PORTRAIT_MAX_WIDTH,
} from "../viewportTier";

describe("viewportTier", () => {
  it("classifies the Phase 3 phone portrait matrix", () => {
    for (const [w, h] of PHASE3_PHONE_PORTRAIT_VIEWPORTS) {
      expect(isPhonePortrait(w, h)).toBe(true);
      expect(isDesktopLayout(w, h)).toBe(false);
      expect(isTabletPortrait(w, h)).toBe(false);
    }
  });

  it("classifies frozen desktop regression viewports", () => {
    for (const [w, h] of PHASE3_FROZEN_DESKTOP) {
      expect(isDesktopLayout(w, h)).toBe(true);
      expect(isPhonePortrait(w, h)).toBe(false);
    }
  });

  it("classifies tablet portrait and landscape phone as non-phone-portrait", () => {
    for (const [w, h] of PHASE3_FROZEN_TABLET_PORTRAIT) {
      expect(isTabletPortrait(w, h)).toBe(true);
      expect(isPhonePortrait(w, h)).toBe(false);
    }
    for (const [w, h] of PHASE3_FROZEN_LANDSCAPE_PHONE) {
      expect(isPhonePortrait(w, h)).toBe(false);
      expect(isDesktopLayout(w, h)).toBe(true);
    }
  });

  it("excludes 768-wide portrait from phone tier", () => {
    expect(PHONE_PORTRAIT_MAX_WIDTH).toBe(767);
    expect(isPhonePortrait(768, 1024)).toBe(false);
    expect(isTabletPortrait(768, 1024)).toBe(true);
  });
});