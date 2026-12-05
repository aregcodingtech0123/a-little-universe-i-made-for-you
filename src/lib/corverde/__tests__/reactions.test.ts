import { describe, expect, it } from "vitest";
import {
  COMMON_REACTIONS,
  freshReactions,
  nextReaction,
  shouldTryLine,
  topicFor,
  type ReactionState,
} from "../reactions";
import { SLIME_HEART, SLIME_PHYSICAL } from "../slimeReactions";
import { GESTURE_TIME, type Gesture } from "../types";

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

function simulate(mode: "travel" | "still", taps: number, seed: number) {
  const rng = seeded(seed);
  let state: ReactionState = freshReactions();
  const out = [];
  for (let i = 0; i < taps; i++) {
    const r = nextReaction(state, mode, rng);
    out.push(r);
    state = r.state;
  }
  return out;
}

describe("nextReaction (slime tap)", () => {
  it("never repeats a reaction twice in a row", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const run = simulate("travel", 400, seed);
      for (let i = 1; i < run.length; i++) expect(run[i].gesture).not.toBe(run[i - 1].gesture);
    }
  });

  it("only uses the five slime reactions in travel mode", () => {
    const allowed = new Set<Gesture>([...SLIME_PHYSICAL, SLIME_HEART]);
    for (const r of simulate("travel", 500, 7)) expect(allowed.has(r.gesture)).toBe(true);
  });

  it("marks heartEyes as special", () => {
    const hearts = simulate("travel", 800, 3).filter((r) => r.gesture === "heartEyes");
    expect(hearts.length).toBeGreaterThan(0);
    for (const r of hearts) expect(r.special).toBe(true);
  });

  it("uses curious or heart eyes in still mode", () => {
    const allowed = new Set<Gesture>(["curiousLook", "heartEyes"]);
    for (const r of simulate("still", 200, 5)) expect(allowed.has(r.gesture)).toBe(true);
  });

  it("does not mutate the state it was given", () => {
    const s = freshReactions();
    const copy = { ...s };
    nextReaction(s, "travel", seeded(1));
    expect(s).toEqual(copy);
  });
});

describe("shouldTryLine", () => {
  const common = { gesture: "bounce" as Gesture, special: false };
  const heart = { gesture: "heartEyes" as Gesture, special: true };

  it("never speaks until three taps have passed since the last line", () => {
    for (const taps of [0, 1, 2]) {
      for (const r of [common, heart]) expect(shouldTryLine(r, "travel", taps, () => 0)).toBe(false);
    }
  });

  it("is a matter of chance after that", () => {
    expect(shouldTryLine(common, "travel", 3, () => 0.39)).toBe(true);
    expect(shouldTryLine(common, "travel", 3, () => 0.41)).toBe(false);
    expect(shouldTryLine(heart, "travel", 3, () => 0.69)).toBe(true);
  });
});

describe("topicFor and durations", () => {
  it("maps bounce to generic react line", () => {
    expect(topicFor("bounce")).toBe("closeUp.react");
    expect(topicFor("heartEyes")).toBe("closeUp.react");
  });

  it("has a duration for every slime reaction", () => {
    for (const g of COMMON_REACTIONS) {
      expect(GESTURE_TIME[g]).toBeGreaterThan(0);
      expect(GESTURE_TIME[g]).toBeLessThan(3);
    }
  });
});