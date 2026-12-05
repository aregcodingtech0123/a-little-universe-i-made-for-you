/**
 * Where the retro computer stands, and the size of its screen. One source for the 3D object
 * (`components/scene/objects/Computer.tsx`), its camera view (`lib/hotspots.ts`), its pointer
 * volume and the DOM window that lies over the glass (`windowLayout.ts`).
 *
 * The side table fills the gap on the back wall between the plant (right edge of its leaves at
 * x ≈ -2.32) and the left curtain (x ≈ -1.44). The plant, the desk and the window are not moved.
 */
export type Vec3 = readonly [number, number, number];

/** Side table: `x`/`z` are the centre of its footprint on the floor. */
export const COMPUTER_TABLE = {
  x: -1.92,
  z: -2.2,
  width: 0.52,
  depth: 0.48,
  /** Height of the table top's upper face. */
  topY: 0.64,
  topThickness: 0.03,
} as const;

/** The monitor stands on the table, its back to the wall. Sizes in metres, in table-local space. */
export const COMPUTER_MONITOR = {
  width: 0.38,
  height: 0.34,
  /** Local z of the monitor's front face. */
  frontZ: 0.1,
  bodyBottomY: COMPUTER_TABLE.topY + 0.025,
} as const;

/** The phosphor glass (4:3). */
export const COMPUTER_SCREEN = {
  width: 0.264,
  height: 0.198,
  /** Local y of the glass centre. */
  centerY: COMPUTER_MONITOR.bodyBottomY + COMPUTER_MONITOR.height / 2 + 0.01,
  /** Local z of the glass face. */
  z: COMPUTER_MONITOR.frontZ + 0.0015,
} as const;

/** World-space centre of the glass. */
export function computerScreenCenter(): Vec3 {
  return [COMPUTER_TABLE.x, COMPUTER_SCREEN.centerY, COMPUTER_TABLE.z + COMPUTER_SCREEN.z];
}

/** The four corners of the glass in world space (the monitor faces +z). */
export function computerScreenCorners(): Vec3[] {
  const [cx, cy, cz] = computerScreenCenter();
  const hw = COMPUTER_SCREEN.width / 2;
  const hh = COMPUTER_SCREEN.height / 2;
  return [
    [cx - hw, cy + hh, cz],
    [cx + hw, cy + hh, cz],
    [cx + hw, cy - hh, cz],
    [cx - hw, cy - hh, cz],
  ];
}

/** Generous pointer volume (table + monitor + keyboard), in the computer group's local space. */
export const COMPUTER_HIT_BOX = {
  position: [0, 0.53, 0] as Vec3,
  size: [COMPUTER_TABLE.width + 0.06, 1.06, COMPUTER_TABLE.depth + 0.02] as Vec3,
} as const;

/** World-space AABB of everything the computer occupies (table, monitor, keyboard). */
export function computerWorldBounds() {
  return {
    min: [COMPUTER_TABLE.x - COMPUTER_TABLE.width / 2, 0, COMPUTER_TABLE.z - COMPUTER_TABLE.depth / 2] as Vec3,
    max: [COMPUTER_TABLE.x + COMPUTER_TABLE.width / 2, COMPUTER_MONITOR.bodyBottomY + COMPUTER_MONITOR.height, COMPUTER_TABLE.z + COMPUTER_TABLE.depth / 2] as Vec3,
  };
}
