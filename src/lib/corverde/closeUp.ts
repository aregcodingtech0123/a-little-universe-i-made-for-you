import { MathUtils } from "three";
import type { CameraView, HotspotId } from "../hotspots";
import { SPOTS } from "./anchors";

/**
 * The temporary "visitor tapped Corverde" interaction. It is deliberately separate from the
 * room's navigation state: it never changes `selected`, and navigation always wins over it.
 *
 *   travel (normal motion): off → entering → active → leaving → off, the camera flies in and out
 *   still  (reduced motion): off → active → off, the camera never moves
 */
export type Mode = "travel" | "still";
export type Phase = "off" | "entering" | "active" | "leaving";

export interface CloseUpState {
  phase: Phase;
  mode: Mode;
}

export const CLOSE_UP_OFF: CloseUpState = { phase: "off", mode: "travel" };

export type CloseUpAction =
  | { type: "enter"; mode: Mode }
  /** The camera reached the close-up view. */
  | { type: "arrived" }
  /** Back, Esc, or the inactivity timer. */
  | { type: "leave" }
  /** The camera is back at the overview. */
  | { type: "left" }
  /** Navigation (or anything else) took over: drop the session at once. */
  | { type: "abort" };

/**
 * Every (phase, action) pair that is not listed returns the *same* state object, so a stale
 * camera report or a double press changes nothing and re-renders nothing.
 */
export function closeUpReducer(state: CloseUpState, action: CloseUpAction): CloseUpState {
  switch (action.type) {
    case "enter":
      if (state.phase !== "off") return state;
      return action.mode === "travel" ? { phase: "entering", mode: "travel" } : { phase: "active", mode: "still" };
    case "arrived":
      return state.phase === "entering" && state.mode === "travel" ? { phase: "active", mode: "travel" } : state;
    case "leave":
      if (state.phase !== "entering" && state.phase !== "active") return state;
      // a stationary session has no camera to bring back: it simply ends
      return state.mode === "travel" ? { phase: "leaving", mode: "travel" } : CLOSE_UP_OFF;
    case "left":
      return state.phase === "leaving" ? CLOSE_UP_OFF : state;
    case "abort":
      return state.phase === "off" ? state : CLOSE_UP_OFF;
  }
}

export interface EngageContext {
  selected: HotspotId | null;
  /** A navigation camera move is running. */
  moving: boolean;
  /** A letter, book, photo, envelope or note is open. */
  reading: boolean;
  /** Corverde's first-arrival choreography is still playing. */
  introActive: boolean;
  /** "Show Corverde" is on (not the settings menu, and not speech bubbles). */
  visible: boolean;
  reducedMotion: boolean;
  phase: Phase;
}

/** What a tap on Corverde starts, or null when it should only get today's small reaction. */
export function canEngage(c: EngageContext): Mode | null {
  if (c.phase !== "off") return null;
  if (c.selected !== null || c.moving || c.reading || c.introActive || !c.visible) return null;
  return c.reducedMotion ? "still" : "travel";
}

/** The camera is at, or flying to, Corverde. Navigation always wins. */
export const rigCloseUp = (s: CloseUpState, selected: HotspotId | null) =>
  s.mode === "travel" && (s.phase === "entering" || s.phase === "active") && selected === null;

/** Hotspots and the object chips are inert while the camera is (or is returning from) a close-up. */
export const isLocked = (s: CloseUpState) => s.mode === "travel" && s.phase !== "off";

// ------------------------------------------------------------------ camera

const home = SPOTS.home;
if (home.kind !== "world") throw new Error("SPOTS.home must be a world spot");

/**
 * Corverde up close. Same declarative shape as `HOME_VIEW`; the target follows Corverde's home
 * spot so the two can never drift apart. The values are tuned in visual QA.
 */
export const CORVERDE_VIEW: CameraView = {
  target: [home.position[0], home.position[1], home.position[2]],
  direction: [0.16, 0.06, 1],
  fitWidth: 0.6,
  fitHeight: 0.5,
  portrait: { fitWidth: 0.42 },
};

/**
 * Duration of the camera legs to and from Corverde: shorter than a hotspot move, same ease.
 * Existing hotspot moves never call this. `distance` is the straight-line camera travel in metres.
 */
export function closeUpDuration(distance: number, leg: "in" | "out"): number {
  return MathUtils.clamp(distance * 0.22, 0.8, leg === "in" ? 1.5 : 1.4);
}

// --------------------------------------------------------------- hit target

/** Coarse-pointer minimum for Corverde's touch target, in px. */
export const COARSE_MIN_HIT = 44;
export const HIT_MAX = 120;
/** The figure is much bigger on screen once the camera is close. */
export const HIT_MAX_CLOSE_UP = 240;

/**
 * Screen-space offset (px) of the invisible hit target relative to the figure. It keeps a
 * 44 px target clear of a neighbouring hotspot without moving the figure. Applies only on
 * coarse pointers while the target sits at its minimum size, fades out as the target grows
 * (so a close-up is centred), and never lets the figure leave the target.
 * `d` is the target's diameter and `r` the figure's radius, both in px.
 */
export function hitShiftFor(
  shift: readonly [number, number],
  d: number,
  r: number,
  minHit: number,
): [number, number] {
  const length = Math.hypot(shift[0], shift[1]);
  if (minHit < COARSE_MIN_HIT || length === 0) return [0, 0];
  const grow = MathUtils.clamp((d - minHit) / (minHit * 0.35), 0, 1);
  const cap = Math.max(0, d / 2 - r - 2);
  const k = Math.min(1, cap / length) * (1 - grow);
  // `+ 0` turns a negative zero into a plain zero
  return [shift[0] * k + 0, shift[1] * k + 0];
}
