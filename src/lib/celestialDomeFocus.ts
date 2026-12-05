import { MathUtils } from "three";
import { ROOM, WINDOW } from "@/components/scene/room/dimensions";
import type { CameraView } from "./hotspots";

/** Must match `Desk.tsx` top surface. */
const DESK_SURFACE = 0.75 + 0.045 / 2;
/** Must stay in sync with `CelestialDomeItem` mount on the desk. */
/** Window side, aft of the letter column — verified against desk footprints. */
export const DOME_DESK_LOCAL = { x: -0.28, z: -0.17, yaw: 0.34 } as const;
/** Centres the camera on the glass + pedestal (not the desk surface). */
const DOME_VISUAL_CENTER_Y = DESK_SURFACE + 0.048;
const DESK_ORIGIN_Z = ROOM.backZ + 0.33;

export type DomeFocusPhase = "off" | "entering" | "active" | "leaving";

/** World-space centre of the glass dome (desk group + dome rest). */
export function celestialDomeWorldTarget(): readonly [number, number, number] {
  return [
    WINDOW.centerX + DOME_DESK_LOCAL.x,
    DOME_VISUAL_CENTER_Y,
    DESK_ORIGIN_Z + DOME_DESK_LOCAL.z,
  ];
}

const FRAMING = {
  direction: [0.08, 0.05, 1] as const,
  fitWidth: 0.24,
  fitHeight: 0.34,
  portrait: { fitWidth: 0.22, fitHeight: 0.3 },
} satisfies Pick<CameraView, "direction" | "fitWidth" | "fitHeight" | "portrait">;

export function celestialDomeCameraView(): CameraView {
  const target = celestialDomeWorldTarget();
  return {
    target: [target[0], target[1], target[2]],
    ...FRAMING,
  };
}

export const rigDomeFocus = (phase: DomeFocusPhase) => phase === "entering" || phase === "active";

export function domeFocusDuration(distance: number, leg: "in" | "out"): number {
  return MathUtils.clamp(distance * 0.2, 0.85, leg === "in" ? 1.45 : 1.35);
}