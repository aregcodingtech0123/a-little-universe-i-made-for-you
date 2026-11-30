import { DIALOGUE_TIMING, type DialogueTopic } from "./dialogue";
import type { Mode, Phase } from "./closeUp";
import { GESTURE_TIME, type Expression, type Gesture } from "./types";

/**
 * What Corverde does when tapped while the close-up interaction is running. All of it is pure
 * (randomness is injected), so the rules can be tested without a browser.
 */

/** Everyday reactions of a normal-motion close-up. */
export const COMMON_REACTIONS: readonly Gesture[] = [
  "bounce",
  "hop",
  "wave",
  "eyesSmile",
  "sparkle",
  "heartLight",
  "flutter",
  "tiltShy",
];
/** The occasional special moments. */
export const SPECIAL_REACTIONS: readonly Gesture[] = ["spin", "somersault"];
/** Reduced motion: nothing that travels, spins, flips or flaps. */
export const STILL_GESTURES: readonly Gesture[] = ["eyesSmile", "heartLight"];
export const STILL_EXPRESSIONS: readonly Expression[] = ["happy", "shy", "surprised"];

/** Specials need this many ordinary taps in between, then happen on about a third of the rest. */
export const SPECIAL_AFTER = 3;
export const SPECIAL_CHANCE = 0.35;

export interface ReactionState {
  /** Reactions given so far in this session. */
  count: number;
  last: Gesture | null;
  lastSpecial: Gesture | null;
  tapsSinceSpecial: number;
  lastExpression: Expression | null;
  /** Taps since a line was spoken (the tap being handled included). */
  tapsSinceLine: number;
}

export const freshReactions = (): ReactionState => ({
  count: 0,
  last: null,
  lastSpecial: null,
  tapsSinceSpecial: 0,
  lastExpression: null,
  tapsSinceLine: 99,
});

export interface Reaction {
  gesture: Gesture;
  special: boolean;
  expression: Expression;
  state: ReactionState;
}

const choose = <T>(pool: readonly T[], rng: () => number): T => pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];

/**
 * The next reaction. Never the same one twice in a row; a special (spin, somersault) only after
 * a few ordinary ones, never as the very first reaction, and never the same special twice
 * running. In still mode the pool has no motion at all.
 */
export function nextReaction(prev: ReactionState, mode: Mode, rng: () => number = Math.random): Reaction {
  let gesture: Gesture;
  let special = false;
  let expression: Expression;

  if (mode === "still") {
    gesture = choose(STILL_GESTURES.filter((g) => g !== prev.last), rng);
    expression = choose(STILL_EXPRESSIONS.filter((e) => e !== prev.lastExpression), rng);
  } else {
    const eligible = prev.count > 0 && prev.tapsSinceSpecial >= SPECIAL_AFTER && rng() < SPECIAL_CHANCE;
    if (eligible) {
      special = true;
      const pool = SPECIAL_REACTIONS.filter((g) => g !== prev.last && g !== prev.lastSpecial);
      gesture = choose(pool.length > 0 ? pool : SPECIAL_REACTIONS.filter((g) => g !== prev.last), rng);
    } else {
      gesture = choose(COMMON_REACTIONS.filter((g) => g !== prev.last), rng);
    }
    expression = gesture === "tiltShy" ? "shy" : "happy";
  }

  return {
    gesture,
    special,
    expression,
    state: {
      count: prev.count + 1,
      last: gesture,
      lastSpecial: special ? gesture : prev.lastSpecial,
      tapsSinceSpecial: special ? 0 : prev.tapsSinceSpecial + 1,
      lastExpression: expression,
      tapsSinceLine: prev.tapsSinceLine + 1,
    },
  };
}

/** Which line goes with a reaction. */
export function topicFor(gesture: Gesture): DialogueTopic {
  switch (gesture) {
    case "spin":
      return "closeUp.spin";
    case "somersault":
      return "closeUp.somersault";
    case "sparkle":
      return "closeUp.sparkle";
    default:
      return "closeUp.react";
  }
}

/**
 * Whether to *try* to say something after this reaction. Corverde never talks on every tap:
 * at least three taps pass between lines (two in still mode, where there is no motion to
 * reward), and then it is a matter of chance. The actual line still has to pass `say()`.
 */
export function shouldTryLine(
  reaction: Pick<Reaction, "gesture" | "special">,
  mode: Mode,
  tapsSinceLine: number,
  rng: () => number = Math.random,
): boolean {
  if (mode === "still") return tapsSinceLine >= 2;
  if (tapsSinceLine < 3) return false;
  const lively = reaction.special || reaction.gesture === "sparkle";
  return rng() < (lively ? 0.7 : 0.4);
}

// ---------------------------------------------------------------- tap policy

/** Pause after a reaction before the next may start. */
export const SETTLE_MS = 250;
/** A tap in the last stretch of a busy window is kept and runs when it ends. */
export const BUFFER_WINDOW_MS = 300;

/** When Corverde is free again after starting `gesture` at `now` (ms). */
export const busyUntilFor = (now: number, gesture: Gesture) => now + GESTURE_TIME[gesture] * 1000 + SETTLE_MS;

export type TapDecision = "run" | "buffer" | "drop";

/**
 * Rapid tapping policy. The animator replaces a running gesture outright, so the behaviour layer
 * must never start one while another plays: a tap while busy is dropped, except one tap that
 * lands in the last stretch, which is buffered and run when the reaction ends. Taps while the
 * camera is flying in or out, or outside a session, are ignored.
 */
export function acceptTap(c: { now: number; busyUntil: number; phase: Phase; buffered: boolean }): TapDecision {
  if (c.phase !== "active") return "drop";
  if (c.now >= c.busyUntil) return "run";
  if (!c.buffered && c.busyUntil - c.now <= BUFFER_WINDOW_MS) return "buffer";
  return "drop";
}

// ---------------------------------------------------------------- auto-exit

export type AutoExit = "wait" | "sayGoodbye" | "leave";

/**
 * What to do when the visitor has been quiet for a while. Back and Esc never come through here:
 * they leave at once and in silence. In order: never cut a bubble short; then, in a travel
 * session with speech on, say goodbye once; then wait for that line to finish; then leave.
 * A stationary session has no return flight for a goodbye to precede, so it just ends.
 */
export function autoExitDecision(c: {
  mode: Mode;
  bubbleVisible: boolean;
  talk: boolean;
  goodbyeAvailable: boolean;
  goodbyeShown: boolean;
}): AutoExit {
  if (c.bubbleVisible) return "wait";
  if (c.mode === "still" || c.goodbyeShown) return "leave";
  return c.talk && c.goodbyeAvailable ? "sayGoodbye" : "leave";
}

/** How long a visitor may be quiet before the close-up ends by itself (ms). */
export const IDLE_RETURN_MS = DIALOGUE_TIMING.closeUpIdleReturn;
