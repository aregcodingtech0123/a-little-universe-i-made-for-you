import type { Pose } from "@/components/scene/cameraPose";
import type { AxisAlignedBounds } from "./overview";
import { cornersFromAabb } from "./overview";
import {
  projectWorldPoint,
  safeScreenRect,
  screenBboxFromWorldAabb,
  type ScreenBounds,
  type ScreenBbox,
} from "./projection";

export type EdgeOverflowPx = {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
};

/** Positive values mean the projected bbox extends outside the safe rectangle on that edge. */
export function screenBboxOverflow(bbox: ScreenBbox, safe: ScreenBounds): EdgeOverflowPx {
  return {
    left: safe.left - bbox.minX,
    right: bbox.maxX - safe.right,
    top: safe.top - bbox.minY,
    bottom: bbox.maxY - safe.bottom,
  };
}

export type CornerViolation = {
  readonly index: number;
  readonly world: [number, number, number];
  readonly screenX: number;
  readonly screenY: number;
  readonly outside: { left: number; right: number; top: number; bottom: number };
};

export function cornerViolations(
  pose: Pose,
  width: number,
  height: number,
  worldAabb: AxisAlignedBounds,
  focused = false,
): { safe: ScreenBounds; bbox: ScreenBbox; overflow: EdgeOverflowPx; corners: CornerViolation[] } {
  const safe = safeScreenRect(width, height, focused);
  const bbox = screenBboxFromWorldAabb(pose, width, height, worldAabb);
  const overflow = screenBboxOverflow(bbox, safe);
  const corners = cornersFromAabb(worldAabb).map((p, index) => {
    const { x, y } = projectWorldPoint(pose, width, height, p);
    return {
      index,
      world: p.toArray().map((n) => Math.round(n * 1e6) / 1e6) as [number, number, number],
      screenX: x,
      screenY: y,
      outside: {
        left: Math.max(0, safe.left - x),
        right: Math.max(0, x - safe.right),
        top: Math.max(0, safe.top - y),
        bottom: Math.max(0, y - safe.bottom),
      },
    };
  });
  return { safe, bbox, overflow, corners };
}

export function maxEdgeOverflow(overflow: EdgeOverflowPx): number {
  return Math.max(overflow.left, overflow.right, overflow.top, overflow.bottom);
}