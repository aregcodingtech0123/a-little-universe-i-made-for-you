import { PerspectiveCamera, Vector2, Vector3 } from "three";
import type { Pose } from "@/components/scene/cameraPose";
import { uiInsets } from "@/components/scene/cameraPose";
import { HOME_VIEW } from "@/lib/hotspots";
import { resolvePoseLegacy } from "@/components/scene/cameraPose";
import type { AxisAlignedBounds } from "./overview";
import { cornersFromAabb } from "./overview";

export const SAFE_EDGE_PX = 8;

export type ScreenBounds = {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
};

export type ScreenBbox = {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
  readonly width: number;
  readonly height: number;
  readonly area: number;
  readonly minDimension: number;
};

/** Same model as `CameraRig` and `cameraPose.test.ts` `project()`. */
export function perspectiveCameraFromPose(pose: Pose, width: number, height: number): PerspectiveCamera {
  const cam = new PerspectiveCamera(pose.fov, width / height, 0.05, 40);
  cam.position.copy(pose.position);
  cam.lookAt(pose.target);
  cam.setViewOffset(width, height, pose.shift.x * width, pose.shift.y * height, width, height);
  cam.updateMatrixWorld();
  cam.updateProjectionMatrix();
  return cam;
}

export function projectWorldPoint(pose: Pose, width: number, height: number, point: Vector3): { x: number; y: number } {
  const cam = perspectiveCameraFromPose(pose, width, height);
  const v = point.clone().project(cam);
  return { x: ((v.x + 1) / 2) * width, y: ((1 - v.y) / 2) * height };
}

export function screenBboxFromWorldAabb(
  pose: Pose,
  width: number,
  height: number,
  worldAabb: AxisAlignedBounds,
): ScreenBbox {
  const corners = cornersFromAabb(worldAabb);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const c of corners) {
    const { x, y } = projectWorldPoint(pose, width, height, c);
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  const w = maxX - minX;
  const h = maxY - minY;
  return {
    minX,
    minY,
    maxX,
    maxY,
    width: w,
    height: h,
    area: w * h,
    minDimension: Math.min(w, h),
  };
}

export function safeScreenRect(width: number, height: number, focused: boolean | "companion" = false): ScreenBounds {
  const inset = uiInsets(width, height, focused);
  return {
    left: SAFE_EDGE_PX,
    right: width - SAFE_EDGE_PX,
    top: inset.top + SAFE_EDGE_PX,
    bottom: height - inset.bottom - SAFE_EDGE_PX,
  };
}

/** Entire projected screen AABB must lie inside the safe rectangle. */
export function visibilityGuardPasses(
  pose: Pose,
  width: number,
  height: number,
  worldAabb: AxisAlignedBounds,
  focused: boolean | "companion" = false,
): boolean {
  const bbox = screenBboxFromWorldAabb(pose, width, height, worldAabb);
  const safe = safeScreenRect(width, height, focused);
  return (
    bbox.minX >= safe.left &&
    bbox.maxX <= safe.right &&
    bbox.minY >= safe.top &&
    bbox.maxY <= safe.bottom
  );
}

/** Legacy home overview pose (pre–Phase 3 camera path). */
export function legacyHomePose(width: number, height: number): Pose {
  return resolvePoseLegacy(HOME_VIEW, width, height, false);
}

/** Same target, fov, and shift as legacy home; distance replaced along the view ray. */
export function homePoseAtDistance(width: number, height: number, distance: number): Pose {
  const legacy = legacyHomePose(width, height);
  const dir = legacy.position.clone().sub(legacy.target).normalize();
  return {
    position: legacy.target.clone().addScaledVector(dir, distance),
    target: legacy.target.clone(),
    fov: legacy.fov,
    shift: legacy.shift.clone(),
  };
}

export const RELATIVE_TOUCH_TAU = 0.15;

export type RelativeTouchMetrics = {
  readonly area: number;
  readonly minDimension: number;
};

export function relativeTouchPasses(
  candidate: RelativeTouchMetrics,
  legacy: RelativeTouchMetrics,
  tau = RELATIVE_TOUCH_TAU,
): boolean {
  const factor = 1 - tau;
  return candidate.area >= factor * legacy.area && candidate.minDimension >= factor * legacy.minDimension;
}

/** Consistency check: `projectWorldPoint` matches inline cameraPose test helper. */
export function projectWithViewOffset(
  pose: Pose,
  width: number,
  height: number,
  point: Vector3,
): { x: number; y: number; ndcZ: number } {
  const cam = perspectiveCameraFromPose(pose, width, height);
  const v = point.clone().project(cam);
  return { x: v.x, y: v.y, ndcZ: v.z };
}

export function shiftMatchesUiInsets(pose: Pose, width: number, height: number): boolean {
  const inset = uiInsets(width, height, false);
  const expected = new Vector2(inset.right / width / 2, (inset.bottom - inset.top) / height / 2);
  return (
    Math.abs(pose.shift.x - expected.x) < 1e-9 && Math.abs(pose.shift.y - expected.y) < 1e-9
  );
}