import { describe, expect, it } from "vitest";
import {
  SLIME_HEART_PROB,
  SLIME_PHYSICAL,
  SLIME_HEART,
  freshSlimeReactions,
  pickSlimeReaction,
} from "../slimeReactions";
import type { Gesture } from "../types";

function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("pickSlimeReaction", () => {
  it("exposes five distinct gestures across physical and heart", () => {
    const set = new Set<Gesture>([...SLIME_PHYSICAL, SLIME_HEART]);
    expect(set.size).toBe(5);
  });

  it("never repeats the same gesture twice in a row when alternatives exist", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const rng = seeded(seed);
      let state = freshSlimeReactions();
      for (let i = 0; i < 400; i++) {
        const r = pickSlimeReaction(state, false, rng);
        if (state.last) expect(r.gesture).not.toBe(state.last);
        state = r.state;
      }
    }
  });

  it("can return each of the five reactions", () => {
    const seen = new Set<Gesture>();
    for (let seed = 1; seed < 500; seed++) {
      const r = pickSlimeReaction(freshSlimeReactions(), false, seeded(seed));
      seen.add(r.gesture);
      if (seen.size === 5) break;
    }
    expect(seen).toEqual(new Set([...SLIME_PHYSICAL, SLIME_HEART]));
  });

  it("uses only still gestures under reduced motion", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const r = pickSlimeReaction(freshSlimeReactions(), true, seeded(seed));
      expect(["curiousLook", "heartEyes"]).toContain(r.gesture);
    }
  });

  it("documents heart probability constant", () => {
    expect(SLIME_HEART_PROB).toBe(0.25);
  });

  it("does not mutate prior state object", () => {
    const prev = freshSlimeReactions();
    const copy = { ...prev };
    pickSlimeReaction(prev, false, seeded(1));
    expect(prev).toEqual(copy);
  });
});