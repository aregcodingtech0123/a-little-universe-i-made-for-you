/**
 * Session-scoped Corverde desk entrance: whether it should play and where the figure starts.
 * Desk top is at y ≈ 0.7725, group at x = −0.6, z = ROOM.backZ + 0.33.
 */

export const INTRO_ENTRANCE_KEY = "corverde.entrance";

/** Corverde stays off-screen at `intro.hide` until the entrance sequence runs (or is skipped). */
export function initialIntroSpot(entranceSeen: boolean): "intro.hide" | null {
  return entranceSeen ? null : "intro.hide";
}

export function readEntranceSeen(get: (key: string) => string | null): boolean {
  return get(INTRO_ENTRANCE_KEY) === "1";
}

export interface DeskEntranceGate {
  entranceSeen: boolean;
  visible: boolean;
  reducedMotion: boolean;
  loaded: boolean;
  moving: boolean;
  selected: string | null;
  introStarted: boolean;
}

/** True when the desk peek-and-rise choreography should be scheduled. */
export function shouldRunDeskEntrance(c: DeskEntranceGate): boolean {
  if (c.introStarted || !c.loaded || c.moving || c.selected !== null) return false;
  if (c.entranceSeen) return false;
  if (!c.visible || c.reducedMotion) return false;
  return true;
}