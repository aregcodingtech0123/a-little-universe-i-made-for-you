import { describe, expect, it } from "vitest";
import { HOME_VIEW } from "@/lib/hotspots";
import { PHASE3_PHONE_PORTRAIT_VIEWPORTS } from "@/lib/viewportTier";
import { resolvePose } from "../cameraPose";
import { PHONE_HOME_SAFE_LOOK_BOUNDS, getPhoneHomeSafeLookBounds } from "../homePhoneLookBounds";
import {
  applyHomePhoneExploration,
  applyHomePhoneExplorationUnchecked,
  clampHomeExploreOffsets,
} from "../homePhoneExploration";
import {
  LOOK_BOUNDARY_POST_MARGIN_RAD,
  LOOK_BOUNDARY_SAFETY_RAD,
  computeSafeLookBounds,
  viewportRoomLookValid,
} from "../homePhoneLookValidity";

describe("Task 4.1.2.2 interior look bounds", () => {
  it("stored bounds match offline geometry search", () => {
    for (const [w, h] of PHASE3_PHONE_PORTRAIT_VIEWPORTS) {
      const base = resolvePose(HOME_VIEW, w, h, false);
      const computed = computeSafeLookBounds(base, w, h);
      const stored = PHONE_HOME_SAFE_LOOK_BOUNDS[`${w}x${h}`];
      expect(stored).toEqual(computed);
    }
  });

  for (const [w, h] of PHASE3_PHONE_PORTRAIT_VIEWPORTS) {
    const key = `${w}x${h}`;
    const stored = PHONE_HOME_SAFE_LOOK_BOUNDS[key] ?? getPhoneHomeSafeLookBounds(w, h);

    it(`viewport ${key} stays inside room at stored bounds`, () => {
      const base = resolvePose(HOME_VIEW, w, h, false);
      const b = stored;
      const corners: { yaw: number; pitch: number }[] = [
        { yaw: b.yawMax, pitch: 0 },
        { yaw: b.yawMin, pitch: 0 },
        { yaw: 0, pitch: b.pitchMax },
        { yaw: 0, pitch: b.pitchMin },
      ];
      for (const off of corners) {
        const pose = applyHomePhoneExplorationUnchecked(base, off);
        expect(viewportRoomLookValid(pose, w, h)).toBe(true);
      }
      const clamped = applyHomePhoneExploration(base, clampHomeExploreOffsets({ yaw: 99, pitch: -99 }, w, h), w, h);
      expect(viewportRoomLookValid(clamped, w, h)).toBe(true);
    });
  }

  it("documents safety margin", () => {
    expect(LOOK_BOUNDARY_SAFETY_RAD).toBeCloseTo(0.045, 5);
    expect(LOOK_BOUNDARY_POST_MARGIN_RAD).toBeCloseTo(0.055, 5);
  });

  it("resolves fractional canvas sizes to nearest phone tier", () => {
    expect(getPhoneHomeSafeLookBounds(390.4, 844)).toEqual(PHONE_HOME_SAFE_LOOK_BOUNDS["390x844"]);
  });
});