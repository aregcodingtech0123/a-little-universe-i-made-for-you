import { MathUtils, Vector3 } from "three";
import type { Pose } from "./cameraPose";
import { getPhoneHomeSafeLookBounds } from "./homePhoneLookBounds";
import { ROOM } from "./room/dimensions";

/**
 * Phone portrait home: fixed-position first-person look-around (Task 4.1.2).
 * Camera stays at the authored home position; only view direction (yaw/pitch) changes.
 */
export const PHONE_HOME_EXPLORE = {
  tapDragThresholdPx: 10,
  /** Radians per horizontal pixel (finger right → decrease yaw / look right). */
  yawPerPx: 0.0045,
  /** Radians per vertical pixel (finger up → increase pitch). */
  pitchPerPx: 0.0035,
  /**
   * Legacy symmetric caps (superseded on phone home by geometry-based bounds in
   * `homePhoneLookBounds.ts`). Kept for gesture scale / tap threshold only.
   */
  yawMaxRad: Math.PI,
  pitchDownMaxRad: 1.05,
  pitchUpMaxRad: 0.95,
} as const;

/** Head rotation relative to the authored home viewing direction. */
export type HomeExploreOffsets = {
  yaw: number;
  pitch: number;
};

export const HOME_EXPLORE_ZERO: HomeExploreOffsets = { yaw: 0, pitch: 0 };

/** QA look directions (radians offset from home forward). */
export const HOME_EXPLORE_FRAMING_EXAMPLES: Readonly<Record<string, HomeExploreOffsets>> = {
  default: HOME_EXPLORE_ZERO,
  lookLeft: { yaw: 0.85, pitch: 0.05 },
  lookRight: { yaw: -0.9, pitch: 0 },
  lookUp: { yaw: 0, pitch: 0.55 },
  lookDown: { yaw: 0, pitch: -0.45 },
  towardBookshelf: { yaw: 1.1, pitch: 0.08 },
  towardBedPhotos: { yaw: -1.15, pitch: -0.05 },
};

export const HOME_ROOM_LANDMARKS = {
  desk: new Vector3(-0.6, 0.85, ROOM.backZ + 0.5),
  bookshelf: new Vector3(ROOM.minX + 0.45, 1.15, -1.0),
  window: new Vector3(-0.6, 1.7, ROOM.backZ + 0.1),
  photos: new Vector3(2.08, 1.88, ROOM.backZ + 0.05),
  bed: new Vector3(2.12, 0.75, ROOM.backZ + 1.1),
  drawer: new Vector3(0.72, 0.55, ROOM.backZ + 0.45),
} as const;

const worldUp = new Vector3(0, 1, 0);
const baseDir = new Vector3();
const right = new Vector3();
const toLandmark = new Vector3();

export function clampHomeExploreOffsets(o: HomeExploreOffsets, width: number, height: number): HomeExploreOffsets {
  const safe = getPhoneHomeSafeLookBounds(width, height);
  return {
    yaw: MathUtils.clamp(o.yaw, safe.yawMin, safe.yawMax),
    pitch: MathUtils.clamp(o.pitch, safe.pitchMin, safe.pitchMax),
  };
}

/** View direction after yaw (world Y) then pitch (camera right). */
export function lookDirectionFromOffsets(
  base: Pose,
  offsets: HomeExploreOffsets,
  width: number,
  height: number,
): Vector3 {
  const clamped = clampHomeExploreOffsets(offsets, width, height);
  baseDir.subVectors(base.target, base.position).normalize();
  baseDir.applyAxisAngle(worldUp, clamped.yaw);
  right.crossVectors(baseDir, worldUp).normalize();
  if (right.lengthSq() > 1e-8) {
    baseDir.applyAxisAngle(right, clamped.pitch);
  }
  return baseDir.clone().normalize();
}

/**
 * Fixed position; target placed at constant distance along the rotated view ray.
 */
/** Same rotation as exploration, without interior clamp (offline bound search only). */
export function lookDirectionFromOffsetsUnchecked(base: Pose, offsets: HomeExploreOffsets): Vector3 {
  baseDir.subVectors(base.target, base.position).normalize();
  baseDir.applyAxisAngle(worldUp, offsets.yaw);
  right.crossVectors(baseDir, worldUp).normalize();
  if (right.lengthSq() > 1e-8) {
    baseDir.applyAxisAngle(right, offsets.pitch);
  }
  return baseDir.clone().normalize();
}

export function applyHomePhoneExplorationUnchecked(base: Pose, explore: HomeExploreOffsets): Pose {
  const distance = base.position.distanceTo(base.target);
  const dir = lookDirectionFromOffsetsUnchecked(base, explore);
  return {
    position: base.position.clone(),
    target: base.position.clone().addScaledVector(dir, distance),
    fov: base.fov,
    shift: base.shift.clone(),
  };
}

export function applyHomePhoneExploration(
  base: Pose,
  explore: HomeExploreOffsets,
  width: number,
  height: number,
): Pose {
  const distance = base.position.distanceTo(base.target);
  const dir = lookDirectionFromOffsets(base, explore, width, height);
  return {
    position: base.position.clone(),
    target: base.position.clone().addScaledVector(dir, distance),
    fov: base.fov,
    shift: base.shift.clone(),
  };
}

export function poseViewDirection(pose: Pose): Vector3 {
  return new Vector3().subVectors(pose.target, pose.position).normalize();
}

export function fixedPositionUnchanged(base: Pose, derived: Pose, eps = 1e-5): boolean {
  return base.position.distanceTo(derived.position) < eps;
}

export function constantLookDistance(base: Pose, derived: Pose, eps = 1e-4): boolean {
  const d0 = base.position.distanceTo(base.target);
  const d1 = derived.position.distanceTo(derived.target);
  return Math.abs(d0 - d1) < eps;
}

/** Spherical angles to aim from `origin` toward `point` (for reports). */
export function aimAnglesToward(origin: Vector3, point: Vector3): { yaw: number; pitch: number } {
  toLandmark.subVectors(point, origin);
  const horiz = Math.hypot(toLandmark.x, toLandmark.z);
  return {
    yaw: Math.atan2(toLandmark.x, toLandmark.z),
    pitch: Math.atan2(toLandmark.y, horiz),
  };
}

export function landmarkProjectsInView(
  pose: Pose,
  width: number,
  height: number,
  project: (pose: Pose, w: number, h: number, p: Vector3) => { x: number; y: number },
  point: Vector3,
  ndcMargin = 0.95,
): boolean {
  const { x, y } = project(pose, width, height, point);
  const nx = (x / width) * 2 - 1;
  const ny = 1 - (y / height) * 2;
  const camFwd = poseViewDirection(pose);
  toLandmark.subVectors(point, pose.position).normalize();
  if (camFwd.dot(toLandmark) < 0.12) return false;
  return Math.abs(nx) <= ndcMargin && Math.abs(ny) <= ndcMargin;
}