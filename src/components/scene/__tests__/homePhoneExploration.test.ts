import { describe, expect, it } from "vitest";
import { HOME_VIEW } from "@/lib/hotspots";
import { PHASE3_PHONE_PORTRAIT_VIEWPORTS } from "@/lib/viewportTier";
import { resolvePose } from "../cameraPose";
import { getPhoneHomeSafeLookBounds } from "../homePhoneLookBounds";
import {
  HOME_EXPLORE_ZERO,
  PHONE_HOME_EXPLORE,
  applyHomePhoneExploration,
  clampHomeExploreOffsets,
  constantLookDistance,
  fixedPositionUnchanged,
  lookDirectionFromOffsets,
  poseViewDirection,
} from "../homePhoneExploration";

describe("Task 4.1.2 fixed-position first-person look", () => {
  const base = resolvePose(HOME_VIEW, 390, 844, false);

  it("documents yaw/pitch only (no rail/pan)", () => {
    expect(PHONE_HOME_EXPLORE.tapDragThresholdPx).toBe(10);
    expect(PHONE_HOME_EXPLORE.yawMaxRad).toBe(Math.PI);
    expect("railHMaxM" in PHONE_HOME_EXPLORE).toBe(false);
  });

  it("never moves camera position", () => {
    const looked = applyHomePhoneExploration(base, { yaw: 1.2, pitch: -0.4 }, 390, 844);
    expect(fixedPositionUnchanged(base, looked)).toBe(true);
    expect(looked.position.toArray()).toEqual(base.position.toArray());
  });

  it("changes orientation but keeps distance and fov", () => {
    const looked = applyHomePhoneExploration(base, { yaw: 0.5, pitch: 0.2 }, 390, 844);
    expect(constantLookDistance(base, looked)).toBe(true);
    expect(looked.fov).toBe(base.fov);
    expect(poseViewDirection(base).dot(poseViewDirection(looked))).toBeLessThan(0.99);
  });

  it("restores authored direction at zero offset", () => {
    const pose = applyHomePhoneExploration(base, HOME_EXPLORE_ZERO, 390, 844);
    expect(poseViewDirection(pose).dot(poseViewDirection(base))).toBeCloseTo(1, 5);
  });

  for (const [w, h] of PHASE3_PHONE_PORTRAIT_VIEWPORTS) {
    it(`position fixed ${w}x${h} at rotation extremes`, () => {
      const home = resolvePose(HOME_VIEW, w, h, false);
      const e = PHONE_HOME_EXPLORE;
      const safe = getPhoneHomeSafeLookBounds(w, h);
      for (const yaw of [safe.yawMin, safe.yawMax]) {
        for (const pitch of [safe.pitchMin, safe.pitchMax]) {
          const pose = applyHomePhoneExploration(home, { yaw, pitch }, w, h);
          expect(fixedPositionUnchanged(home, pose)).toBe(true);
          expect(constantLookDistance(home, pose)).toBe(true);
        }
      }
    });
  }

  it("horizontal and vertical offsets change direction independently", () => {
    const yawOnly = lookDirectionFromOffsets(base, { yaw: 0.4, pitch: 0 }, 390, 844);
    const pitchOnly = lookDirectionFromOffsets(base, { yaw: 0, pitch: 0.3 }, 390, 844);
    const baseDir = poseViewDirection(base);
    expect(baseDir.dot(yawOnly)).toBeLessThan(0.98);
    expect(baseDir.dot(pitchOnly)).toBeLessThan(0.98);
    expect(yawOnly.y).toBeCloseTo(baseDir.y, 2);
  });

  it("clamps extreme rotation", () => {
    const safe = getPhoneHomeSafeLookBounds(390, 844);
    const c = clampHomeExploreOffsets({ yaw: 99, pitch: -99 }, 390, 844);
    expect(c.yaw).toBe(safe.yawMax);
    expect(c.pitch).toBe(safe.pitchMin);
  });
});