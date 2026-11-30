import { describe, expect, it } from "vitest";
import {
  COMMON_REACTIONS,
  freshReactions,
  nextReaction,
  SPECIAL_AFTER,
  SPECIAL_REACTIONS,
  STILL_EXPRESSIONS,
  STILL_GESTURES,
  shouldTryLine,
  topicFor,
  type ReactionState,
} from "../reactions";
import { GESTURE_TIME, type Gesture } from "../types";

/** Small seeded generator so the property runs are repeatable. */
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

describe("nextReaction (normal motion)", () => {
  it("never repeats a reaction twice in a row", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const run = simulate("travel", 500, seed);
      for (let i = 1; i < run.length; i++) expect(run[i].gesture).not.toBe(run[i - 1].gesture);
    }
  });

  it("only uses the controlled set", () => {
    const allowed = new Set<Gesture>([...COMMON_REACTIONS, ...SPECIAL_REACTIONS]);
    for (const r of simulate("travel", 1000, 7)) expect(allowed.has(r.gesture)).toBe(true);
  });

  it("starts with an ordinary reaction", () => {
    for (let seed = 1; seed <= 200; seed++) expect(simulate("travel", 1, seed)[0].special).toBe(false);
  });

  it("keeps specials occasional: spaced out, never back to back, a modest share overall", () => {
    let specials = 0;
    let total = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const run = simulate("travel", 500, seed);
      let since = 99;
      for (const r of run) {
        total++;
        if (r.special) {
          specials++;
          expect(since).toBeGreaterThanOrEqual(SPECIAL_AFTER);
          since = 0;
        } else since++;
      }
    }
    const share = specials / total;
    expect(share).toBeGreaterThan(0.1);
    expect(share).toBeLessThan(0.25);
  });

  it("never gives the same special twice running", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const specials = simulate("travel", 500, seed).filter((r) => r.special);
      for (let i = 1; i < specials.length; i++) expect(specials[i].gesture).not.toBe(specials[i - 1].gesture);
    }
  });

  it("reaches both specials", () => {
    const seen = new Set<Gesture>();
    for (const r of simulate("travel", 2000, 3)) if (r.special) seen.add(r.gesture);
    expect(seen).toEqual(new Set(SPECIAL_REACTIONS));
  });

  it("shows a shy face with the shy reaction and a happy one otherwise", () => {
    for (const r of simulate("travel", 500, 11)) expect(r.expression).toBe(r.gesture === "tiltShy" ? "shy" : "happy");
  });

  it("does not mutate the state it was given", () => {
    const s = freshReactions();
    const copy = { ...s };
    nextReaction(s, "travel", seeded(1));
    expect(s).toEqual(copy);
  });
});

describe("nextReaction (reduced motion)", () => {
  it("only picks reactions that stay in place", () => {
    const allowed = new Set<Gesture>(STILL_GESTURES);
    for (const r of simulate("still", 1000, 5)) {
      expect(allowed.has(r.gesture)).toBe(true);
      expect(r.special).toBe(false);
    }
  });

  it("alternates and never repeats, in gesture or in expression", () => {
    const run = simulate("still", 500, 9);
    for (let i = 1; i < run.length; i++) {
      expect(run[i].gesture).not.toBe(run[i - 1].gesture);
      expect(run[i].expression).not.toBe(run[i - 1].expression);
    }
    for (const r of run) expect(STILL_EXPRESSIONS).toContain(r.expression);
  });

  it("contains no flight, spin, flip, flutter or particle burst", () => {
    const forbidden: Gesture[] = ["spin", "somersault", "flutter", "sparkle", "bounce", "hop", "excitedSpin", "celebrate"];
    for (const g of STILL_GESTURES) expect(forbidden).not.toContain(g);
  });
});

describe("shouldTryLine", () => {
  const common = { gesture: "bounce" as Gesture, special: false };
  const special = { gesture: "spin" as Gesture, special: true };

  it("never speaks until three taps have passed since the last line", () => {
    for (const taps of [0, 1, 2]) {
      for (const r of [common, special, { gesture: "sparkle" as Gesture, special: false }])
        expect(shouldTryLine(r, "travel", taps, () => 0)).toBe(false);
    }
  });

  it("is a matter of chance after that, likelier for special moments", () => {
    expect(shouldTryLine(common, "travel", 3, () => 0.39)).toBe(true);
    expect(shouldTryLine(common, "travel", 3, () => 0.41)).toBe(false);
    expect(shouldTryLine(special, "travel", 3, () => 0.69)).toBe(true);
    expect(shouldTryLine(special, "travel", 3, () => 0.71)).toBe(false);
  });

  it("speaks on about every second tap in a stationary session", () => {
    expect(shouldTryLine(common, "still", 1, () => 0.99)).toBe(false);
    expect(shouldTryLine(common, "still", 2, () => 0.99)).toBe(true);
  });

  it("does not talk on every tap over a long run", () => {
    const rng = seeded(21);
    let state = freshReactions();
    let lines = 0;
    for (let i = 0; i < 1000; i++) {
      const r = nextReaction(state, "travel", rng);
      state = r.state;
      if (shouldTryLine(r, "travel", state.tapsSinceLine, rng)) {
        lines++;
        state = { ...state, tapsSinceLine: 0 };
      }
    }
    expect(lines / 1000).toBeLessThan(0.25);
  });
});

describe("topicFor and durations", () => {
  it("maps the special reactions to their own lines", () => {
    expect(topicFor("spin")).toBe("closeUp.spin");
    expect(topicFor("somersault")).toBe("closeUp.somersault");
    expect(topicFor("sparkle")).toBe("closeUp.sparkle");
    expect(topicFor("bounce")).toBe("closeUp.react");
  });

  it("has a duration for every reaction Corverde can give", () => {
    for (const g of [...COMMON_REACTIONS, ...SPECIAL_REACTIONS, ...STILL_GESTURES]) {
      expect(GESTURE_TIME[g]).toBeGreaterThan(0);
      expect(GESTURE_TIME[g]).toBeLessThan(3);
    }
  });
});
