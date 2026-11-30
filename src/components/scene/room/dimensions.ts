/** Room is a 6 × 5 × 3 m box, open towards +z like a cut-away diorama. */
export const ROOM = {
  width: 6,
  depth: 5,
  height: 3,
  wall: 0.14,
  get minX() {
    return -this.width / 2;
  },
  get maxX() {
    return this.width / 2;
  },
  get backZ() {
    return -this.depth / 2;
  },
} as const;

/**
 * Where the camera may be while it is inside the room's footprint. Outside the
 * open front (z > frontZ) it is free, which is what the diorama home view uses.
 */
export const CAMERA_BOUNDS = {
  frontZ: 2.5,
  maxY: 2.75,
  minY: 0.25,
  maxAbsX: 2.8,
  minZ: -2.3,
} as const;

/** Window opening in the back wall (above the desk). */
export const WINDOW = {
  centerX: -0.6,
  centerY: 1.7,
  width: 1.2,
  height: 1.3,
  get left() {
    return this.centerX - this.width / 2;
  },
  get right() {
    return this.centerX + this.width / 2;
  },
  get bottom() {
    return this.centerY - this.height / 2;
  },
  get top() {
    return this.centerY + this.height / 2;
  },
} as const;
