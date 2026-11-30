import { describe, expect, it } from "vitest";
import { HOTSPOT_ORDER } from "@/lib/hotspots";
import { PHASE3_PHONE_PORTRAIT_VIEWPORTS } from "@/lib/viewportTier";
import { legacyHomeHotspotBaselines } from "../homeGuard";

const round = (n: number) => Math.round(n * 1e3) / 1e3;

/**
 * Pre–Phase 3 relative-touch baseline: projected area + min dimension per hotspot
 * at the legacy home pose for each approved phone viewport.
 */
describe("Phase 3 legacy touch projection baseline", () => {
  for (const [w, h] of PHASE3_PHONE_PORTRAIT_VIEWPORTS) {
    describe(`${w}x${h}`, () => {
      const baselines = legacyHomeHotspotBaselines(w, h);
      for (const id of HOTSPOT_ORDER) {
        it(`${id} metrics`, () => {
          const row = baselines.find((b) => b.hotspot === id)!;
          expect({
            area: round(row.screen.area),
            minDimension: round(row.screen.minDimension),
            visible: row.visible,
          }).toMatchSnapshot();
        });
      }
    });
  }
});