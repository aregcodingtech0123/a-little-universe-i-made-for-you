import { Vector3 } from "three";
import type { Pose } from "@/components/scene/cameraPose";
import { ROOM } from "@/components/scene/room/dimensions";
import { screenBboxFromWorldAabb, safeScreenRect, type ScreenBbox } from "./projection";
import type { AxisAlignedBounds } from "./overview";

/** Cut-away room shell used for home overview coverage metrics (not physics). */
export const HOME_ROOM_OVERVIEW_BOUNDS: AxisAlignedBounds = {
  min: new Vector3(ROOM.minX, 0, ROOM.backZ),
  max: new Vector3(ROOM.maxX, ROOM.height, 2.5),
};

export type RoomScreenCoverage = {
  readonly bbox: ScreenBbox;
  readonly safeHeightPx: number;
  readonly verticalFill: number;
  readonly horizontalFill: number;
};

export function roomScreenCoverage(
  pose: Pose,
  width: number,
  height: number,
): RoomScreenCoverage {
  const bbox = screenBboxFromWorldAabb(pose, width, height, HOME_ROOM_OVERVIEW_BOUNDS);
  const safe = safeScreenRect(width, height, false);
  const safeHeightPx = safe.bottom - safe.top;
  const safeWidthPx = safe.right - safe.left;
  const verticalFill = bbox.height / Math.max(safeHeightPx, 1);
  const horizontalFill = bbox.width / Math.max(safeWidthPx, 1);
  return { bbox, safeHeightPx, verticalFill, horizontalFill };
}