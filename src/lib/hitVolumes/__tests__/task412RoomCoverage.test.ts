import { describe, expect, it } from "vitest";
import { HOME_VIEW } from "@/lib/hotspots";
import { PHASE3_PHONE_PORTRAIT_VIEWPORTS } from "@/lib/viewportTier";
import { resolvePose, resolvePoseLegacy } from "@/components/scene/cameraPose";
import { roomScreenCoverage } from "../roomScreenCoverage";

describe("Task 4.1.2 room vertical coverage", () => {
  for (const [w, h] of PHASE3_PHONE_PORTRAIT_VIEWPORTS) {
    it(`${w}x${h} room fills more of safe height than legacy`, () => {
      const legacy = roomScreenCoverage(resolvePoseLegacy(HOME_VIEW, w, h, false), w, h);
      const next = roomScreenCoverage(resolvePose(HOME_VIEW, w, h, false), w, h);
      expect(next.verticalFill).toBeGreaterThan(legacy.verticalFill + 0.08);
      expect(next.verticalFill).toBeGreaterThan(0.55);
    });
  }
});