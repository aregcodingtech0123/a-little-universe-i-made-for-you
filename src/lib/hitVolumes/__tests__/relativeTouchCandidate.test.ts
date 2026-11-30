import { describe, expect, it } from "vitest";
import { HOTSPOT_ORDER } from "@/lib/hotspots";
import { PHASE3_PHONE_PORTRAIT_VIEWPORTS } from "@/lib/viewportTier";
import { worldAabbForHomeHotspot } from "../overview";
import {
  RELATIVE_TOUCH_TAU,
  homePoseAtDistance,
  legacyHomePose,
  relativeTouchPasses,
  screenBboxFromWorldAabb,
} from "../projection";
import { relativeTouchAgainstLegacy } from "../homeGuard";

const factor = 1 - RELATIVE_TOUCH_TAU;

function metricsAtDistance(width: number, height: number, hotspot: (typeof HOTSPOT_ORDER)[number], scale: number) {
  const legacy = legacyHomePose(width, height);
  const dLegacy = legacy.position.distanceTo(legacy.target);
  const candidate = homePoseAtDistance(width, height, dLegacy * scale);
  const world = worldAabbForHomeHotspot(hotspot);
  const legacyM = screenBboxFromWorldAabb(legacy, width, height, world);
  const candidateM = screenBboxFromWorldAabb(candidate, width, height, world);
  return { legacy: legacyM, candidate: candidateM, candidatePose: candidate };
}

describe("relative touch: candidate vs legacy (τ = 0.15)", () => {
  it("boundary at exactly (1-τ) passes; just below fails", () => {
    const legacy = { area: 1000, minDimension: 100 };
    const atFloor = { area: 1000 * factor, minDimension: 100 * factor };
    const below = { area: 1000 * factor - 1, minDimension: 100 * factor };
    expect(relativeTouchPasses(atFloor, legacy)).toBe(true);
    expect(relativeTouchPasses(below, legacy)).toBe(false);
  });

  for (const [w, h] of PHASE3_PHONE_PORTRAIT_VIEWPORTS) {
    describe(`${w}x${h}`, () => {
      it("window at 18% farther (scale 1.18) fails τ via projected area shrink", () => {
        const d = legacyHomePose(w, h).position.distanceTo(legacyHomePose(w, h).target);
        const pose = homePoseAtDistance(w, h, d * 1.18);
        const { legacy, candidate } = metricsAtDistance(w, h, "window", 1.18);
        expect(relativeTouchPasses(candidate, legacy)).toBe(false);
        expect(relativeTouchAgainstLegacy("window", w, h, pose)).toBe(false);
        expect(candidate.area).toBeLessThan(factor * legacy.area);
      });

      it("drawer at 22% farther (scale 1.22) can fail τ via min dimension (same pipeline)", () => {
        const d = legacyHomePose(w, h).position.distanceTo(legacyHomePose(w, h).target);
        const pose = homePoseAtDistance(w, h, d * 1.22);
        const { legacy, candidate } = metricsAtDistance(w, h, "drawer", 1.22);
        if (relativeTouchPasses(candidate, legacy)) {
          // On some viewports only area binds first; still assert pipeline agreement.
          expect(relativeTouchAgainstLegacy("drawer", w, h, pose)).toBe(true);
          return;
        }
        expect(relativeTouchAgainstLegacy("drawer", w, h, pose)).toBe(false);
        const areaOk = candidate.area >= factor * legacy.area;
        const minOk = candidate.minDimension >= factor * legacy.minDimension;
        expect(areaOk && minOk).toBe(false);
      });

      it("2% closer (scale 0.98) passes τ for every hotspot", () => {
        for (const id of HOTSPOT_ORDER) {
          const d = legacyHomePose(w, h).position.distanceTo(legacyHomePose(w, h).target);
          const pose = homePoseAtDistance(w, h, d * 0.98);
          expect(relativeTouchAgainstLegacy(id, w, h, pose)).toBe(true);
        }
      });

      it("records window metrics: legacy vs 0.97× candidate", () => {
        const { legacy, candidate } = metricsAtDistance(w, h, "window", 0.97);
        const pass = relativeTouchPasses(candidate, legacy);
        expect({
          legacyArea: Math.round(legacy.area),
          candidateArea: Math.round(candidate.area),
          legacyMin: Math.round(legacy.minDimension * 10) / 10,
          candidateMin: Math.round(candidate.minDimension * 10) / 10,
          pass,
        }).toMatchSnapshot();
      });
    });
  }
});