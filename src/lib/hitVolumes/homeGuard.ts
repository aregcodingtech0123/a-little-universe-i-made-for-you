import type { HotspotId } from "@/lib/hotspots";
import { HOTSPOT_ORDER } from "@/lib/hotspots";
import type { Pose } from "@/components/scene/cameraPose";
import { worldAabbForHomeHotspot } from "./overview";
import {
  legacyHomePose,
  relativeTouchPasses,
  screenBboxFromWorldAabb,
  visibilityGuardPasses,
  type RelativeTouchMetrics,
  type ScreenBbox,
} from "./projection";

export type HotspotProjectionBaseline = {
  readonly hotspot: HotspotId;
  readonly viewport: readonly [number, number];
  readonly screen: ScreenBbox;
  readonly visible: boolean;
};

export function projectHotspotAtPose(
  id: HotspotId,
  pose: Pose,
  width: number,
  height: number,
): { screen: ScreenBbox; visible: boolean } {
  const world = worldAabbForHomeHotspot(id);
  const screen = screenBboxFromWorldAabb(pose, width, height, world);
  const visible = visibilityGuardPasses(pose, width, height, world, false);
  return { screen, visible };
}

export function legacyHomeHotspotBaselines(width: number, height: number): HotspotProjectionBaseline[] {
  const pose = legacyHomePose(width, height);
  return HOTSPOT_ORDER.map((hotspot) => {
    const { screen, visible } = projectHotspotAtPose(hotspot, pose, width, height);
    return { hotspot, viewport: [width, height] as const, screen, visible };
  });
}

export function relativeTouchAgainstLegacy(
  id: HotspotId,
  width: number,
  height: number,
  candidatePose: Pose,
): boolean {
  const legacyPose = legacyHomePose(width, height);
  const world = worldAabbForHomeHotspot(id);
  const legacyMetrics: RelativeTouchMetrics = screenBboxFromWorldAabb(legacyPose, width, height, world);
  const candidateMetrics: RelativeTouchMetrics = screenBboxFromWorldAabb(candidatePose, width, height, world);
  return relativeTouchPasses(candidateMetrics, legacyMetrics);
}