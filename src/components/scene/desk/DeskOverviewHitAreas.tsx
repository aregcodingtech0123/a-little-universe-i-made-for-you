import { HitArea } from "../Interactive";

/** Must match `Desk.tsx` `SURFACE`. */
const DESK_Y = 0.75 + 0.045 / 2;

/**
 * Desk selection from the room overview: two boxes that omit the celestial dome
 * footprint (see `DOME_DESK_LOCAL` + dome `HitArea`).
 */
export function DeskOverviewHitAreas() {
  // Omit the dome footprint (≈ x ∈ [-0.44, -0.12], z ∈ [-0.31, -0.03] in desk space).
  return (
    <HitArea position={[0.16, DESK_Y, 0.02]} size={[0.94, 0.14, 0.62]} />
  );
}