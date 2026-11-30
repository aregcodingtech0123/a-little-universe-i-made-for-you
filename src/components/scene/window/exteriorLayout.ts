import { ROOM, WINDOW } from "../room/dimensions";

/**
 * World-space layout of everything beyond the glass.
 *
 * Exterior textures are authored in metres on these rectangles (never in raw canvas
 * pixels), so the composition lands where the cameras can actually see it. The
 * window opening is the aperture: from the Window camera (~3.6 m away on phones,
 * ~2.4 m on desktop) the far plane shows roughly x −1.9…0.4, y 0.5…3.0; the Desk and
 * Home cameras look further down, to about y 0.0. Keep the key subjects inside the
 * phone crop (x −1.6…0.1, y 0.9…2.7) and let only atmosphere spill beyond it.
 */
export interface PlaneRect {
  /** Centre x/y and size in metres, plus the plane's depth. */
  cx: number;
  cy: number;
  w: number;
  h: number;
  z: number;
}

/** Sky, distant houses and ground. */
export const FAR_PLANE: PlaneRect = { cx: -0.75, cy: 1.4, w: 3.0, h: 3.4, z: ROOM.backZ - 2.2 };

/** Nearer garden silhouettes (alpha), for depth between the far plane and the glass. */
export const NEAR_PLANE: PlaneRect = { cx: -0.7, cy: 1.55, w: 2.4, h: 2.4, z: ROOM.backZ - 1.05 };

/** Where the sky meets the land on the far plane (≈35 % up the window from the Window view). */
export const HORIZON_Y = 1.45;

/** Inner face of the window opening, which limits what is visible outside. */
const APERTURE_Z = ROOM.backZ;
/** Outer face of the wall; nothing exterior may come closer than this. */
export const OUTER_WALL_Z = ROOM.backZ - ROOM.wall;

/**
 * Box outside the glass that the cameras can see at depth `z` (z < OUTER_WALL_Z).
 * Slopes cover the phone and desktop Window poses, desktop parallax and the Home view.
 */
export function windowVolume(z: number) {
  const d = Math.max(0, APERTURE_Z - z);
  return {
    x0: WINDOW.left - 0.36 * d - 0.08,
    x1: WINDOW.right + 0.2 * d + 0.08,
    y0: WINDOW.bottom - 0.3 * d - 0.05,
    y1: WINDOW.top + 0.33 * d + 0.1,
  };
}

/** Depth bands of the snow tiers. Mid and foreground stay in front of the near plane. */
export const SNOW_DEPTH = {
  background: { z0: FAR_PLANE.z + 0.15, z1: NEAR_PLANE.z - 0.15 },
  midground: { z0: NEAR_PLANE.z + 0.1, z1: OUTER_WALL_Z - 0.3 },
  foreground: { z0: OUTER_WALL_Z - 0.26, z1: OUTER_WALL_Z - 0.08 },
} as const;

/**
 * Explicit draw order of the transparent exterior layers. Instanced meshes all sit at
 * the origin, so three.js cannot sort them by distance; these values do it instead.
 * Negative, so the exterior is drawn before any transparent object inside the room.
 * Room geometry still occludes everything here through the depth buffer.
 */
export const RENDER_ORDER = {
  farBase: -30,
  farOver: -29,
  stars: -28,
  snowBackground: -27,
  near: -26,
  snowMidground: -25,
  rain: -24,
  snowForeground: -23,
  glass: -22,
  glassDrops: -21,
  // Animated scenery painted onto the far plane (sunset, lake, puddles): just above it.
  skyDrift: -28.9,
  waterShimmer: -28.8,
  waterGlints: -28.7,
  puddleRipples: -28.6,
  /** Far rain tier: behind the near plane, in front of the far plane and background snow. */
  rainFar: -26.5,
} as const;

/** Maps world metres on a plane to canvas pixels (canvas y grows downwards). */
export function planeMapper(rect: PlaneRect, width: number, height: number) {
  const sx = width / rect.w;
  const sy = height / rect.h;
  const left = rect.cx - rect.w / 2;
  const top = rect.cy + rect.h / 2;
  return {
    width,
    height,
    /** px per metre (horizontal); planes are authored with square texels. */
    ppm: sx,
    x: (wx: number) => (wx - left) * sx,
    y: (wy: number) => (top - wy) * sy,
    /** A length in metres as pixels. */
    s: (m: number) => m * sx,
    left,
    right: rect.cx + rect.w / 2,
    top,
    bottom: rect.cy - rect.h / 2,
  };
}

export type PlaneMapper = ReturnType<typeof planeMapper>;
