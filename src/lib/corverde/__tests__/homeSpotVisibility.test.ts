import { describe, expect, it } from "vitest";
import { Vector3 } from "three";
import { resolvePose } from "@/components/scene/cameraPose";
import { applyHomePhoneExploration } from "@/components/scene/homePhoneExploration";
import { getPhoneHomeSafeLookBounds } from "@/components/scene/homePhoneLookBounds";
import { HOME_VIEW } from "@/lib/hotspots";
import { PHASE3_PHONE_PORTRAIT_VIEWPORTS } from "@/lib/viewportTier";
import { perspectiveCameraFromPose } from "@/lib/hitVolumes/projection";
import { SPOTS } from "../anchors";

const home = SPOTS.home;
if (home.kind !== "world") throw new Error("expected world home spot");
const corverde = new Vector3(...home.position);

function onScreenNdC(pose: ReturnType<typeof resolvePose>, w: number, h: number, p: Vector3) {
  const cam = perspectiveCameraFromPose(pose, w, h);
  const v = p.clone().project(cam);
  return v.x >= -1.05 && v.x <= 1.05 && v.y >= -1.05 && v.y <= 1.05 && v.z >= 0 && v.z <= 1;
}

describe("Corverde home spot on phone overview after Task 4.1.2", () => {
  for (const [w, h] of PHASE3_PHONE_PORTRAIT_VIEWPORTS) {
    it(`${w}x${h} default home keeps Corverde in the frustum`, () => {
      const base = resolvePose(HOME_VIEW, w, h, false);
      const pose = applyHomePhoneExploration(base, { yaw: 0, pitch: 0 }, w, h);
      expect(onScreenNdC(pose, w, h, corverde)).toBe(true);
    });

    it(`${w}x${h} explore extremes may hide Corverde (bubble follows on-screen rule)`, () => {
      const base = resolvePose(HOME_VIEW, w, h, false);
      const b = getPhoneHomeSafeLookBounds(w, h);
      const corners = [
        { yaw: b.yawMax, pitch: 0 },
        { yaw: b.yawMin, pitch: 0 },
        { yaw: 0, pitch: b.pitchMax },
        { yaw: 0, pitch: b.pitchMin },
      ];
      const visible = corners.map((off) => onScreenNdC(applyHomePhoneExploration(base, off, w, h), w, h, corverde));
      // at least home default stays visible; some corners may legitimately look away
      expect(visible.some(Boolean)).toBe(true);
    });
  }
});