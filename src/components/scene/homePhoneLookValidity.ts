import { PerspectiveCamera, Vector3 } from "three";
import type { Pose } from "./cameraPose";
import { uiInsets } from "./cameraPose";
import { ROOM, WINDOW } from "./room/dimensions";
import { perspectiveCameraFromPose } from "@/lib/hitVolumes/projection";
import { applyHomePhoneExplorationUnchecked, type HomeExploreOffsets } from "./homePhoneExploration";

/** Solid surfaces of the cutaway diorama (not void air inside the open shell). */
/** Thin solid sheets (wall/floor/ceiling/trim depth), not room air volume. */
export const HOME_ROOM_SURFACE_VOLUMES: readonly AxisAlignedBox[] = [
  {
    min: new Vector3(ROOM.minX, -0.04, ROOM.backZ),
    max: new Vector3(ROOM.maxX, 0.05, ROOM.depth / 2),
  },
  {
    min: new Vector3(ROOM.minX, ROOM.height - 0.02, ROOM.backZ),
    max: new Vector3(ROOM.maxX, ROOM.height + 0.14, ROOM.depth / 2),
  },
  {
    min: new Vector3(ROOM.minX - 0.06, 0, ROOM.backZ - 0.22),
    max: new Vector3(ROOM.maxX + 0.06, ROOM.height, ROOM.backZ + 0.12),
  },
  {
    min: new Vector3(ROOM.minX - 0.2, 0, ROOM.backZ),
    max: new Vector3(ROOM.minX + 0.04, ROOM.height, ROOM.depth / 2),
  },
  {
    min: new Vector3(ROOM.maxX - 0.04, 0, ROOM.backZ),
    max: new Vector3(ROOM.maxX + 0.2, ROOM.height, ROOM.depth / 2),
  },
  {
    min: new Vector3(ROOM.minX - 0.12, 0, ROOM.depth / 2 - 0.03),
    max: new Vector3(ROOM.maxX + 0.12, ROOM.height, ROOM.depth / 2 + 0.06),
  },
];

/** Legitimate view through the window opening (intentional exterior). */
export const WINDOW_VIEW_VOLUME = {
  min: new Vector3(WINDOW.left - 0.05, WINDOW.bottom - 0.05, ROOM.backZ - 4),
  max: new Vector3(WINDOW.right + 0.05, WINDOW.top + 0.05, ROOM.backZ + 0.2),
};

export const LOOK_BOUNDARY_SAFETY_RAD = 0.045;
/** Extra inset after rectangle tightening so frustum edges never graze cutaway void. */
export const LOOK_BOUNDARY_POST_MARGIN_RAD = 0.055;

const rayDir = new Vector3();
const unproj = new Vector3();

export type AxisAlignedBox = {
  readonly min: Vector3;
  readonly max: Vector3;
};

/** Slab method; returns farthest positive entry distance along dir, or -1 if miss. */
export function rayAabbEntryDistance(origin: Vector3, dir: Vector3, box: AxisAlignedBox): number {
  let tmin = -Infinity;
  let tmax = Infinity;
  const axes: ("x" | "y" | "z")[] = ["x", "y", "z"];
  for (const a of axes) {
    const o = origin[a];
    const d = dir[a];
    if (Math.abs(d) < 1e-9) {
      if (o < box.min[a] || o > box.max[a]) return -1;
      continue;
    }
    const t1 = (box.min[a] - o) / d;
    const t2 = (box.max[a] - o) / d;
    const lo = Math.min(t1, t2);
    const hi = Math.max(t1, t2);
    tmin = Math.max(tmin, lo);
    tmax = Math.min(tmax, hi);
    if (tmax < tmin) return -1;
  }
  if (tmax < 0) return -1;
  return tmin > 0 ? tmin : tmax > 0 ? 0 : -1;
}

export function rayHitsValidBedroomContent(origin: Vector3, dir: Vector3): boolean {
  for (const box of HOME_ROOM_SURFACE_VOLUMES) {
    const t = rayAabbEntryDistance(origin, dir, box);
    if (t > 0 && t < 40) return true;
  }
  const win = rayAabbEntryDistance(origin, dir, WINDOW_VIEW_VOLUME);
  return win > 0 && win < 40;
}

function pixelToRay(cam: PerspectiveCamera, px: number, py: number, width: number, height: number): Vector3 {
  unproj.set((px / width) * 2 - 1, -(py / height) * 2 + 1, 0.5);
  unproj.unproject(cam);
  rayDir.subVectors(unproj, cam.position).normalize();
  return rayDir;
}

/** Sample the visible safe viewport; every sample ray must hit room or window volume. */
export function viewportRoomLookValid(pose: Pose, width: number, height: number, edgeMarginPx = 18): boolean {
  const cam = perspectiveCameraFromPose(pose, width, height);
  const inset = uiInsets(width, height, false);
  const x0 = edgeMarginPx;
  const x1 = width - edgeMarginPx;
  const y0 = inset.top + edgeMarginPx;
  const y1 = height - inset.bottom - edgeMarginPx;
  if (x1 <= x0 || y1 <= y0) return false;

  const samples: [number, number][] = [];
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 5; col++) {
      const u = col / 4;
      const v = row / 4;
      samples.push([x0 + (x1 - x0) * u, y0 + (y1 - y0) * v]);
    }
  }

  const origin = cam.position;
  for (const [px, py] of samples) {
  const dir = pixelToRay(cam, px, py, width, height);
    if (!rayHitsValidBedroomContent(origin, dir)) return false;
  }
  return true;
}

export type AsymmetricLookBounds = {
  readonly yawMin: number;
  readonly yawMax: number;
  readonly pitchMin: number;
  readonly pitchMax: number;
};

/** Offline search — not for production per frame. */
export function computeSafeLookBounds(
  base: Pose,
  width: number,
  height: number,
  safetyRad = LOOK_BOUNDARY_SAFETY_RAD,
): AsymmetricLookBounds {
  const probe = (yaw: number, pitch: number) => {
    const pose = applyHomePhoneExplorationUnchecked(base, { yaw, pitch });
    return viewportRoomLookValid(pose, width, height);
  };

  const searchYaw = (sign: 1 | -1): number => {
    let lo = 0;
    let hi = Math.PI;
    if (!probe(0, 0)) return 0;
    while (hi - lo > 0.004) {
      const mid = (lo + hi) / 2;
      if (probe(sign * mid, 0)) lo = mid;
      else hi = mid;
    }
    return sign * Math.max(0, lo - safetyRad);
  };

  const searchPitch = (sign: 1 | -1): number => {
    let lo = 0;
    let hi = 1.25;
    while (hi - lo > 0.004) {
      const mid = (lo + hi) / 2;
      if (probe(0, sign * mid)) lo = mid;
      else hi = mid;
    }
    return sign * Math.max(0, lo - safetyRad);
  };

  let bounds: AsymmetricLookBounds = {
    yawMax: searchYaw(1),
    yawMin: searchYaw(-1),
    pitchMax: searchPitch(1),
    pitchMin: searchPitch(-1),
  };

  const rectangleValid = (b: AsymmetricLookBounds) => {
    for (let row = 0; row <= 5; row++) {
      for (let col = 0; col <= 5; col++) {
        const t = col / 5;
        const s = row / 5;
        const yaw = b.yawMin + (b.yawMax - b.yawMin) * t;
        const pitch = b.pitchMin + (b.pitchMax - b.pitchMin) * s;
        if (!probe(yaw, pitch)) return false;
      }
    }
    return true;
  };

  const tighten = 0.006;
  for (let i = 0; i < 220 && !rectangleValid(bounds); i++) {
    bounds = {
      yawMax: Math.max(0, bounds.yawMax - tighten),
      yawMin: Math.min(0, bounds.yawMin + tighten),
      pitchMax: Math.max(0, bounds.pitchMax - tighten),
      pitchMin: Math.min(0, bounds.pitchMin + tighten),
    };
  }

  const m = LOOK_BOUNDARY_POST_MARGIN_RAD;
  return {
    yawMax: Math.max(0, bounds.yawMax - m),
    yawMin: Math.min(0, bounds.yawMin + m),
    pitchMax: Math.max(0, bounds.pitchMax - m),
    pitchMin: Math.min(0, bounds.pitchMin + m),
  };
}