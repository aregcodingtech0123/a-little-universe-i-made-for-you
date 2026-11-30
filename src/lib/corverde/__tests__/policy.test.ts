import { describe, expect, it } from "vitest";
import type { Mode } from "../closeUp";
import { acceptTap, autoExitDecision, BUFFER_WINDOW_MS, busyUntilFor, SETTLE_MS, type AutoExit } from "../reactions";
import { GESTURE_TIME } from "../types";

describe("busyUntilFor", () => {
  it("covers the gesture plus a short settle", () => {
    expect(busyUntilFor(1000, "spin")).toBe(1000 + GESTURE_TIME.spin * 1000 + SETTLE_MS);
    expect(busyUntilFor(0, "somersault")).toBeCloseTo(1150 + SETTLE_MS);
  });
});

describe("acceptTap (rapid tapping policy)", () => {
  const busyUntil = 5000;

  it("runs a tap when Corverde is free", () => {
    expect(acceptTap({ now: 5000, busyUntil, phase: "active", buffered: false })).toBe("run");
    expect(acceptTap({ now: 9000, busyUntil, phase: "active", buffered: false })).toBe("run");
  });

  it("drops taps while a reaction is clearly still playing", () => {
    expect(acceptTap({ now: 4000, busyUntil, phase: "active", buffered: false })).toBe("drop");
    expect(acceptTap({ now: 4000 - 1, busyUntil, phase: "active", buffered: false })).toBe("drop");
  });

  it("buffers one tap that lands in the last stretch, and drops the next", () => {
    const now = busyUntil - BUFFER_WINDOW_MS;
    expect(acceptTap({ now, busyUntil, phase: "active", buffered: false })).toBe("buffer");
    expect(acceptTap({ now: now + 10, busyUntil, phase: "active", buffered: true })).toBe("drop");
  });

  it("ignores taps while the camera is flying in or out, and outside a session", () => {
    for (const phase of ["off", "entering", "leaving"] as const)
      for (const now of [0, 4900, 9000]) expect(acceptTap({ now, busyUntil, phase, buffered: false })).toBe("drop");
  });

  it("cannot be flooded: mashing starts one reaction per busy window", () => {
    let now = 0;
    let busy = 0;
    let buffered = false;
    let started = 0;
    // 50 taps, 80 ms apart, the way a nervous thumb would
    for (let i = 0; i < 50; i++) {
      now += 80;
      const d = acceptTap({ now, busyUntil: busy, phase: "active", buffered });
      if (d === "run") {
        started++;
        busy = busyUntilFor(now, "bounce");
        buffered = false;
      } else if (d === "buffer") buffered = true;
      if (buffered && now >= busy) {
        // the buffered tap runs as soon as the window ends
        started++;
        busy = busyUntilFor(now, "bounce");
        buffered = false;
      }
    }
    const windowMs = GESTURE_TIME.bounce * 1000 + SETTLE_MS;
    expect(started).toBeLessThanOrEqual(Math.ceil((50 * 80) / windowMs) + 1);
    expect(started).toBeGreaterThanOrEqual(2);
  });
});

describe("autoExitDecision", () => {
  const base = { mode: "travel" as Mode, bubbleVisible: false, talk: true, goodbyeAvailable: true, goodbyeShown: false };
  const decide = (over: Partial<typeof base> = {}): AutoExit => autoExitDecision({ ...base, ...over });

  it("never cuts a visible bubble short, in either mode", () => {
    expect(decide({ bubbleVisible: true })).toBe("wait");
    expect(decide({ bubbleVisible: true, mode: "still" })).toBe("wait");
    expect(decide({ bubbleVisible: true, goodbyeShown: true })).toBe("wait");
  });

  it("says goodbye once the bubble is gone, then waits for it, then leaves", () => {
    expect(decide()).toBe("sayGoodbye");
    // the goodbye is showing
    expect(decide({ bubbleVisible: true, goodbyeShown: true })).toBe("wait");
    // and has finished
    expect(decide({ goodbyeShown: true })).toBe("leave");
  });

  it("skips the goodbye when speech bubbles are off", () => {
    expect(decide({ talk: false })).toBe("leave");
  });

  it("skips the goodbye when it was already used this session", () => {
    expect(decide({ goodbyeAvailable: false })).toBe("leave");
  });

  it("ends a stationary session silently", () => {
    expect(decide({ mode: "still" })).toBe("leave");
    expect(decide({ mode: "still", talk: true, goodbyeAvailable: true })).toBe("leave");
  });

  it("covers every combination without ever speaking while a bubble is up or in still mode", () => {
    for (const mode of ["travel", "still"] as const)
      for (const bubbleVisible of [false, true])
        for (const talk of [false, true])
          for (const goodbyeAvailable of [false, true])
            for (const goodbyeShown of [false, true]) {
              const r = decide({ mode, bubbleVisible, talk, goodbyeAvailable, goodbyeShown });
              if (r === "sayGoodbye") {
                expect(bubbleVisible).toBe(false);
                expect(mode).toBe("travel");
                expect(talk).toBe(true);
              }
              if (bubbleVisible) expect(r).toBe("wait");
            }
  });
});
