import type { WindowAtmosphereId } from "../windowAtmospheres";
import type { SpotKey } from "./anchors";

export type Expression = "happy" | "curious" | "shy" | "sleepy" | "surprised" | "thoughtful";

/** One-off actions. The behaviour layer asks; the 3D animator plays (or tones down) them. */
export type Gesture =
  // reactions to a click / tap / key press
  | "wave"
  | "bounce"
  | "wobble"
  | "happyJump"
  | "curiousLook"
  | "heartEyes"
  | "spin"
  | "eyesSmile"
  | "sparkle"
  | "heartLight"
  // the first-visit entrance
  | "popIn"
  // discoveries and moments
  | "hop"
  | "excitedSpin"
  | "celebrate"
  | "stretch"
  // close-up reactions
  | "somersault"
  | "flutter"
  | "tiltShy";

/**
 * How long each gesture runs, in seconds. Shared by the animator (which plays them) and the
 * behaviour layer (which must never start a new one while one is still playing).
 * `land` is the automatic settle after a flight, never requested by the behaviour layer.
 */
export const GESTURE_TIME: Record<Gesture | "land", number> = {
  wave: 1.4,
  bounce: 0.85,
  wobble: 1.1,
  happyJump: 0.75,
  curiousLook: 1.35,
  heartEyes: 2.1,
  spin: 0.95,
  eyesSmile: 1.5,
  sparkle: 0.7,
  heartLight: 1.8,
  popIn: 1.05,
  hop: 0.55,
  excitedSpin: 1.15,
  celebrate: 2.6,
  stretch: 1.5,
  somersault: 1.15,
  flutter: 0.8,
  tiltShy: 1.5,
  land: 0.4,
};

/** @deprecated Use `pickSlimeReaction` from `slimeReactions.ts`. */
export const POKE_REACTIONS: readonly Gesture[] = ["bounce", "wobble", "happyJump", "curiousLook", "heartEyes"];
/** @deprecated Use `pickSlimeReaction` with reduced motion. */
export const STILL_REACTIONS: readonly Gesture[] = ["curiousLook", "heartEyes"];

export interface Cue {
  gesture: Gesture;
  /** Increments on every request, so the same gesture can be asked for twice. */
  seq: number;
}

/** Everything the 3D character needs to know. Changes only on events, never per frame. */
export interface CorverdeDirective {
  spot: SpotKey;
  expression: Expression;
  cue: Cue | null;
  /** No reading, navigation or choreography in progress: small idle variations may play. */
  calm: boolean;
  /** A page is open: hold still, no idle variations, eyes on the page. */
  reading: boolean;
  /** The atmosphere beyond the window while Corverde is there, for its window behaviours. */
  atmosphere: WindowAtmosphereId | null;
  /** 0 = its usual green glow, 1 = noticeably warmer (snow, sunset). */
  warmth: number;
  /** The camera is at (or flying to) Corverde: bigger hit target, only calm idle variations. */
  closeUp: boolean;
  /** First-visit choreography owns motion and pointer hit testing until it finishes. */
  introLock?: boolean;
  /** Intro greeting: hold heart eyes until the first dialogue bubble is dismissed (see `holdIntroHeartEyes`). */
  holdIntroHeartEyes?: boolean;
}

export interface CorverdeMessage {
  id: string;
  text: string;
  seq: number;
}

/**
 * The 3D character and its DOM layer share this mutable object. The animator writes
 * screen positions into the DOM elements every frame, so neither side re-renders React
 * on a frame.
 */
export interface CorverdeLink {
  /** The focusable control laid over the character. */
  button: HTMLButtonElement | null;
  /** The speech bubble. */
  bubble: HTMLDivElement | null;
  /** Measured by the DOM layer when a message appears. */
  bubbleSize: { width: number; height: number };
  /** Pointer over the control (desktop hover). */
  hover: boolean;
  /** Last pointer position over the control, in client px. */
  pointer: { x: number; y: number };
  /** Whether the control may be used right now (on screen and not tucked away). */
  reachable: boolean;
  /** A speech bubble is up: keep it visible even if the figure left the frustum (phone look-around). */
  speechActive: boolean;
  /** Smallest hit target in px: 30 for a mouse, 44 on coarse pointers. Set by the DOM layer. */
  minHit: number;
  /** The entrance pop has finished (set by the animator, so speech never starts mid-pop). */
  popLanded: boolean;
  /** No spot flight in progress (used to sequence approach / return). */
  flightIdle: boolean;
}

export const createLink = (): CorverdeLink => ({
  button: null,
  bubble: null,
  bubbleSize: { width: 0, height: 0 },
  hover: false,
  pointer: { x: 0, y: 0 },
  reachable: false,
  speechActive: false,
  minHit: 30,
  popLanded: false,
  flightIdle: true,
});
