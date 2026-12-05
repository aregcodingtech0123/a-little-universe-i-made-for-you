import type { Vec3 } from "./anchors";

/** Established default wall transform (must match `SPOTS.home`). */
export const HOME_WALL_POSITION: Vec3 = [0.84, 1.46, -2.3];

/** How far the mascot sits into the wall before it emerges (world metres, −Z = into wall). */
export const INTRO_WALL_RECESS_Z = 0.1;
/** Brief shift to the right before returning home (world metres). */
export const INTRO_NUDGE_X = 0.085;

export function introRecessPosition(home: Vec3 = HOME_WALL_POSITION): Vec3 {
  return [home[0], home[1] - 0.01, home[2] - INTRO_WALL_RECESS_Z];
}

export function introNudgePosition(home: Vec3 = HOME_WALL_POSITION): Vec3 {
  return [home[0] + INTRO_NUDGE_X, home[1], home[2]];
}