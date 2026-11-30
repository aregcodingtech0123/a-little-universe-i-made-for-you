import { describe, expect, it } from "vitest";
import { HOME_VIEW } from "@/lib/hotspots";
import { PHASE3_PHONE_PORTRAIT_VIEWPORTS } from "@/lib/viewportTier";
import { projectWorldPoint } from "@/lib/hitVolumes/projection";
import { resolvePose } from "../cameraPose";
import { getPhoneHomeSafeLookBounds } from "../homePhoneLookBounds";
import {
  HOME_ROOM_LANDMARKS,
  aimAnglesToward,
  applyHomePhoneExploration,
  clampHomeExploreOffsets,
  fixedPositionUnchanged,
  landmarkProjectsInView,
  type HomeExploreOffsets,
} from "../homePhoneExploration";

const landmarkIds = Object.keys(HOME_ROOM_LANDMARKS) as (keyof typeof HOME_ROOM_LANDMARKS)[];

function rotationGrid(w: number, h: number): HomeExploreOffsets[] {
  const safe = getPhoneHomeSafeLookBounds(w, h);
  const out: HomeExploreOffsets[] = [];
  for (let yaw = safe.yawMin; yaw <= safe.yawMax + 1e-6; yaw += (safe.yawMax - safe.yawMin) / 8) {
    for (let pitch = safe.pitchMin; pitch <= safe.pitchMax + 1e-6; pitch += (safe.pitchMax - safe.pitchMin) / 4) {
      out.push(clampHomeExploreOffsets({ yaw, pitch }, w, h));
    }
  }
  return out;
}

function landmarkReachable(w: number, h: number, id: keyof typeof HOME_ROOM_LANDMARKS): boolean {
  const base = resolvePose(HOME_VIEW, w, h, false);
  const point = HOME_ROOM_LANDMARKS[id];
  for (const off of rotationGrid(w, h)) {
    const pose = applyHomePhoneExploration(base, off, w, h);
    if (!fixedPositionUnchanged(base, pose)) continue;
    if (landmarkProjectsInView(pose, w, h, projectWorldPoint, point)) return true;
  }
  return false;
}

describe("Task 4.1.2 landmark look angles from fixed home position", () => {
  const base = resolvePose(HOME_VIEW, 390, 844, false);

  for (const id of landmarkIds) {
    it(`reports aim angles toward ${id}`, () => {
      const angles = aimAnglesToward(base.position, HOME_ROOM_LANDMARKS[id]);
      expect(Number.isFinite(angles.yaw)).toBe(true);
      expect(Number.isFinite(angles.pitch)).toBe(true);
    });
  }
});

describe("Task 4.1.2 fixed-position landmark reachability", () => {
  for (const [w, h] of PHASE3_PHONE_PORTRAIT_VIEWPORTS) {
    describe(`${w}x${h}`, () => {
      for (const id of landmarkIds) {
        it(`${id} visible by head rotation without moving camera`, () => {
          expect(landmarkReachable(w, h, id)).toBe(true);
        });
      }
    });
  }
});