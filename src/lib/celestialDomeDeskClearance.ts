/**
 * Desk-local footprints for placement checks (metres, X/Z on the desktop, origin = desk centre).
 *
 * Each entry is an oriented rectangle derived from the real item dimensions; the unit test
 * (`celestialDomeDeskClearance.test.ts`) re-reads the source constants so these cannot drift.
 */

export interface DeskFootprint {
  id: string;
  x: number;
  z: number;
  /** Full extent along local x / z before rotation. */
  w: number;
  d: number;
  /** Rotation about +y (radians). */
  yaw: number;
}

/** Glass (r 0.068), pedestal (r 0.067) and square base plate (half-diagonal 0.061) all fit in this. */
export const DOME_FOOTPRINT_RADIUS = 0.07;

/** Invisible pointer volume of the dome, in the dome group's local space (it yaws with the dome). */
export const DOME_HIT_BOX = {
  centre: [0, 0.04, 0] as const,
  size: [0.17, 0.12, 0.17] as const,
};

export const DOME_DESK_OBJECTS: readonly DeskFootprint[] = [
  // envelope stack under the letter: 0.22 × 0.15 each, turned up to 0.24 rad; the letter itself is 0.24 × 0.16
  { id: "letter", x: -0.28, z: 0.06, w: 0.24, d: 0.16, yaw: 0.14 },
  { id: "envelopes", x: -0.28, z: 0.06, w: 0.22, d: 0.15, yaw: 0.24 },
  // notebook cover 0.17 × 0.235, resting turn 0.16
  { id: "notebook", x: 0.08, z: 0.1, w: 0.17, d: 0.235, yaw: 0.16 },
  // pen lies along z: ~0.11 long, 0.03 across (its pointer volume is 0.11 × 0.2)
  { id: "pen", x: 0.27, z: 0.1, w: 0.11, d: 0.2, yaw: 0 },
  // paper crane, scaled 1.25 (pointer volume 0.16 × 0.16)
  { id: "crane", x: 0.46, z: 0.13, w: 0.16, d: 0.16, yaw: 0 },
  // lamp base r 0.09 (the shade hangs over x 0.3 – 0.5, far from the dome)
  { id: "lamp", x: 0.46, z: -0.14, w: 0.18, d: 0.18, yaw: 0 },
  // mug r 0.035 + handle
  { id: "mug", x: 0.12, z: -0.16, w: 0.12, d: 0.07, yaw: 0 },
  // book stack 0.2 × 0.14, books turned up to 0.15 rad
  { id: "books", x: -0.5, z: -0.12, w: 0.2, d: 0.14, yaw: 0.15 },
  // Corverde's desk perch (world -1.13, -1.97 → desk-local x = -1.13 - WINDOW.centerX)
  { id: "corverde", x: -0.53, z: 0, w: 0.15, d: 0.15, yaw: 0 },
];

/** Desktop top: 1.3 × 0.62. */
export const DESK_TOP_HALF = { halfW: 0.65, halfD: 0.31 } as const;

/** Distance from point (px, pz) to the oriented rectangle (0 when inside). */
export function distanceToFootprint(px: number, pz: number, f: DeskFootprint): number {
  const dx = px - f.x;
  const dz = pz - f.z;
  const c = Math.cos(f.yaw);
  const s = Math.sin(f.yaw);
  // world → rectangle-local (rotation about y by yaw maps local x → (c, -s))
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  const ox = Math.max(0, Math.abs(lx) - f.w / 2);
  const oz = Math.max(0, Math.abs(lz) - f.d / 2);
  return Math.hypot(ox, oz);
}

/** Do two oriented rectangles overlap? (separating-axis test) */
export function footprintsOverlap(a: DeskFootprint, b: DeskFootprint): boolean {
  const axes = [a.yaw, a.yaw + Math.PI / 2, b.yaw, b.yaw + Math.PI / 2].map((t) => [Math.cos(t), -Math.sin(t)] as const);
  const corners = (f: DeskFootprint) => {
    const c = Math.cos(f.yaw);
    const s = Math.sin(f.yaw);
    return [
      [-f.w / 2, -f.d / 2],
      [f.w / 2, -f.d / 2],
      [f.w / 2, f.d / 2],
      [-f.w / 2, f.d / 2],
    ].map(([lx, lz]) => [f.x + lx * c + lz * s, f.z - lx * s + lz * c] as const);
  };
  const ca = corners(a);
  const cb = corners(b);
  for (const [ax, az] of axes) {
    const pa = ca.map(([x, z]) => x * ax + z * az);
    const pb = cb.map(([x, z]) => x * ax + z * az);
    if (Math.max(...pa) < Math.min(...pb) || Math.max(...pb) < Math.min(...pa)) return false;
  }
  return true;
}

/** First desk object the dome (a circle of `radius` at the centre) would touch, or the desk edge. */
export function domeFootprintOverlaps(
  centerX: number,
  centerZ: number,
  radius = DOME_FOOTPRINT_RADIUS,
): { id: string } | null {
  for (const o of DOME_DESK_OBJECTS) {
    if (distanceToFootprint(centerX, centerZ, o) < radius) return { id: o.id };
  }
  if (
    Math.abs(centerX) > DESK_TOP_HALF.halfW - radius ||
    Math.abs(centerZ) > DESK_TOP_HALF.halfD - radius
  ) {
    return { id: "desk-edge" };
  }
  return null;
}

/** Smallest gap (metres) between the dome circle and any desk object or the desk edge. */
export function domeClearance(centerX: number, centerZ: number, radius = DOME_FOOTPRINT_RADIUS) {
  let best = { id: "desk-edge", gap: Math.min(DESK_TOP_HALF.halfW - Math.abs(centerX), DESK_TOP_HALF.halfD - Math.abs(centerZ)) - radius };
  for (const o of DOME_DESK_OBJECTS) {
    const gap = distanceToFootprint(centerX, centerZ, o) - radius;
    if (gap < best.gap) best = { id: o.id, gap };
  }
  return best;
}

/** The dome's pointer volume as a footprint in desk space (for overlap checks with other pointer volumes). */
export function domeHitFootprint(x: number, z: number, yaw: number): DeskFootprint {
  return { id: "dome-hit", x, z, w: DOME_HIT_BOX.size[0], d: DOME_HIT_BOX.size[2], yaw };
}
