import type { Gesture } from "./types";

/**
 * Tap reactions for the slime mascot. One place for weights and anti-repeat rules.
 */

export const SLIME_PHYSICAL: readonly Gesture[] = ["bounce", "wobble", "happyJump", "curiousLook"];
export const SLIME_HEART: Gesture = "heartEyes";

/** Chance that a tap picks heart eyes instead of a physical reaction. */
export const SLIME_HEART_PROB = 0.25;

export const SLIME_STILL: readonly Gesture[] = ["curiousLook", "heartEyes"];

export interface SlimeReactionState {
  last: Gesture | null;
}

export const freshSlimeReactions = (): SlimeReactionState => ({ last: null });

export interface SlimePickResult {
  gesture: Gesture;
  state: SlimeReactionState;
}

const choose = <T>(pool: readonly T[], rng: () => number): T =>
  pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];

/**
 * Picks the next click reaction. Physical pool is 75%; heart eyes 25%.
 * Avoids repeating the same gesture when the filtered pool still has choices.
 */
export function pickSlimeReaction(
  prev: SlimeReactionState,
  reducedMotion: boolean,
  rng: () => number = Math.random,
): SlimePickResult {
  let gesture: Gesture;
  if (reducedMotion) {
    const pool = SLIME_STILL.filter((g) => g !== prev.last);
    gesture = choose(pool.length > 0 ? pool : SLIME_STILL, rng);
  } else if (rng() < SLIME_HEART_PROB && prev.last !== SLIME_HEART) {
    gesture = SLIME_HEART;
  } else {
    const pool = SLIME_PHYSICAL.filter((g) => g !== prev.last);
    gesture = choose(pool.length > 0 ? pool : SLIME_PHYSICAL, rng);
  }
  return { gesture, state: { last: gesture } };
}