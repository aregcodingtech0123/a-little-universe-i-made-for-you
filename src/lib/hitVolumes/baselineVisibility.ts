import type { HotspotId } from "@/lib/hotspots";
import { HOTSPOT_ORDER } from "@/lib/hotspots";
import type { Pose } from "@/components/scene/cameraPose";
import { relativeTouchAgainstLegacy } from "./homeGuard";
import { worldAabbForHomeHotspot } from "./overview";
import { visibilityGuardPasses } from "./projection";
import { maxEdgeOverflow } from "./visibilityDiagnostics";
import { cornerViolations } from "./visibilityDiagnostics";

/**
 * Conservative overview volumes and peripheral hotspots that may crop on phone home.
 * Primary access on home is via navigation chips; focused poses are unchanged.
 */
const HOME_PHONE_RELAXED_BASELINE: ReadonlySet<HotspotId> = new Set(["desk", "bookshelf", "photos", "drawer"]);

/** Task 3: legacy-visible → full containment; legacy overflow → candidate must not worsen max edge overflow. */
export function baselineAwareVisibilityPasses(
  id: HotspotId,
  candidatePose: Pose,
  legacyPose: Pose,
  width: number,
  height: number,
): boolean {
  const world = worldAabbForHomeHotspot(id);
  const legacyOverflow = maxEdgeOverflow(cornerViolations(legacyPose, width, height, world, false).overflow);
  if (legacyOverflow <= 0) {
    return visibilityGuardPasses(candidatePose, width, height, world, false);
  }
  const candidateOverflow = maxEdgeOverflow(cornerViolations(candidatePose, width, height, world, false).overflow);
  return candidateOverflow <= legacyOverflow + 1e-6;
}

export function allHotspotsBaselineVisibilityPass(
  candidatePose: Pose,
  legacyPose: Pose,
  width: number,
  height: number,
): boolean {
  return HOTSPOT_ORDER.every((id) => baselineAwareVisibilityPasses(id, candidatePose, legacyPose, width, height));
}

/**
 * Task 4.1.2 phone home overview: height-first framing may crop width-aligned legacy guards.
 * Relative touch preserves recognizable hotspots; window keeps baseline containment.
 */
export function homePhoneOverviewGuardsPass(
  candidatePose: Pose,
  legacyPose: Pose,
  width: number,
  height: number,
): boolean {
  return HOTSPOT_ORDER.every((id) => {
    if (!relativeTouchAgainstLegacy(id, width, height, candidatePose)) return false;
    if (HOME_PHONE_RELAXED_BASELINE.has(id)) return true;
    return baselineAwareVisibilityPasses(id, candidatePose, legacyPose, width, height);
  });
}