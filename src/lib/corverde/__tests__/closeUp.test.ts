import { describe, expect, it } from "vitest";
import type { HotspotId } from "@/lib/hotspots";
import { SPOTS } from "../anchors";
import {
  CLOSE_UP_OFF,
  closeUpDuration,
  closeUpReducer,
  canEngage,
  CORVERDE_VIEW,
  corverdeViewForSpot,
  hitShiftFor,
  isLocked,
  rigCloseUp,
  type CloseUpAction,
  type CloseUpState,
  type EngageContext,
  type Mode,
  type Phase,
} from "../closeUp";

const PHASES: Phase[] = ["off", "entering", "active", "leaving"];
const MODES: Mode[] = ["travel", "still"];
const ACTIONS: CloseUpAction[] = [
  { type: "enter", mode: "travel" },
  { type: "enter", mode: "still" },
  { type: "arrived" },
  { type: "leave" },
  { type: "left" },
  { type: "abort" },
];

const run = (start: CloseUpState, ...actions: CloseUpAction[]) => actions.reduce(closeUpReducer, start);
const travel = (phase: Phase): CloseUpState => ({ phase, mode: "travel" });
const still = (phase: Phase): CloseUpState => ({ phase, mode: "still" });

describe("closeUpReducer: travel session", () => {
  it("walks off → entering → active → leaving → off", () => {
    let s = closeUpReducer(CLOSE_UP_OFF, { type: "enter", mode: "travel" });
    expect(s).toEqual(travel("entering"));
    s = closeUpReducer(s, { type: "arrived" });
    expect(s).toEqual(travel("active"));
    s = closeUpReducer(s, { type: "leave" });
    expect(s).toEqual(travel("leaving"));
    s = closeUpReducer(s, { type: "left" });
    expect(s).toBe(CLOSE_UP_OFF);
  });

  it("can leave while the camera is still flying in", () => {
    expect(run(CLOSE_UP_OFF, { type: "enter", mode: "travel" }, { type: "leave" })).toEqual(travel("leaving"));
  });

  it("accepts enter only from off (a double press or a press mid-flight changes nothing)", () => {
    for (const phase of ["entering", "active", "leaving"] as const) {
      for (const mode of MODES) {
        const s: CloseUpState = { phase, mode };
        expect(closeUpReducer(s, { type: "enter", mode: "travel" })).toBe(s);
        expect(closeUpReducer(s, { type: "enter", mode: "still" })).toBe(s);
      }
    }
  });

  it("ignores stale camera reports", () => {
    const active = travel("active");
    expect(closeUpReducer(active, { type: "arrived" })).toBe(active);
    expect(closeUpReducer(active, { type: "left" })).toBe(active);
    const entering = travel("entering");
    expect(closeUpReducer(entering, { type: "left" })).toBe(entering);
    const leaving = travel("leaving");
    expect(closeUpReducer(leaving, { type: "arrived" })).toBe(leaving);
    expect(closeUpReducer(leaving, { type: "leave" })).toBe(leaving);
  });

  it("returns the identical object for every no-op", () => {
    expect(closeUpReducer(CLOSE_UP_OFF, { type: "leave" })).toBe(CLOSE_UP_OFF);
    expect(closeUpReducer(CLOSE_UP_OFF, { type: "arrived" })).toBe(CLOSE_UP_OFF);
    expect(closeUpReducer(CLOSE_UP_OFF, { type: "left" })).toBe(CLOSE_UP_OFF);
    expect(closeUpReducer(CLOSE_UP_OFF, { type: "abort" })).toBe(CLOSE_UP_OFF);
  });

  it("abort drops any session at once", () => {
    for (const phase of PHASES) for (const mode of MODES) expect(closeUpReducer({ phase, mode }, { type: "abort" }).phase).toBe("off");
  });

  it("never leaves an invalid phase for any action sequence", () => {
    // exhaustive over all sequences up to length 4
    const walk = (s: CloseUpState, depth: number) => {
      expect(PHASES).toContain(s.phase);
      expect(MODES).toContain(s.mode);
      if (s.mode === "still") expect(["off", "active"]).toContain(s.phase);
      if (depth === 0) return;
      for (const a of ACTIONS) walk(closeUpReducer(s, a), depth - 1);
    };
    walk(CLOSE_UP_OFF, 4);
  });
});

describe("closeUpReducer: stationary (reduced motion) session", () => {
  it("starts active at once, with no flight", () => {
    expect(closeUpReducer(CLOSE_UP_OFF, { type: "enter", mode: "still" })).toEqual(still("active"));
  });

  it("ends immediately on leave (Esc), and can be started again", () => {
    const ended = run(CLOSE_UP_OFF, { type: "enter", mode: "still" }, { type: "leave" });
    expect(ended).toBe(CLOSE_UP_OFF);
    expect(closeUpReducer(ended, { type: "enter", mode: "still" })).toEqual(still("active"));
  });

  it("ignores camera reports", () => {
    const s = still("active");
    expect(closeUpReducer(s, { type: "arrived" })).toBe(s);
    expect(closeUpReducer(s, { type: "left" })).toBe(s);
  });
});

describe("derived flags: the camera and the lock", () => {
  it("raises the camera only for a travel session that is entering or active", () => {
    expect(rigCloseUp(travel("entering"), null)).toBe(true);
    expect(rigCloseUp(travel("active"), null)).toBe(true);
    expect(rigCloseUp(travel("leaving"), null)).toBe(false);
    expect(rigCloseUp(CLOSE_UP_OFF, null)).toBe(false);
    expect(rigCloseUp(still("active"), null)).toBe(false);
  });

  it("flies to Corverde during a travel session even when a hotspot is selected", () => {
    const hotspots: HotspotId[] = ["desk", "bookshelf", "window", "photos", "drawer"];
    for (const id of hotspots) {
      expect(rigCloseUp(travel("entering"), id)).toBe(true);
      expect(rigCloseUp(travel("active"), id)).toBe(true);
      expect(rigCloseUp(travel("leaving"), id)).toBe(false);
    }
  });

  it("locks hotspots during a travel session but never in a stationary one", () => {
    for (const phase of PHASES) expect(isLocked(travel(phase))).toBe(phase !== "off");
    expect(isLocked(still("active"))).toBe(false);
    expect(isLocked(CLOSE_UP_OFF)).toBe(false);
  });
});

describe("canEngage", () => {
  const ok: EngageContext = {
    selected: null,
    moving: false,
    reading: false,
    introActive: false,
    visible: true,
    reducedMotion: false,
    phase: "off",
  };

  it("is travel at the overview at rest, and still under reduced motion", () => {
    expect(canEngage(ok)).toBe("travel");
    expect(canEngage({ ...ok, reducedMotion: true })).toBe("still");
  });

  it("is null in every other situation", () => {
    const hotspots: (HotspotId | null)[] = [null, "desk", "bookshelf", "window", "photos", "drawer"];
    for (const selected of hotspots)
      for (const moving of [false, true])
        for (const reading of [false, true])
          for (const introActive of [false, true])
            for (const visible of [false, true])
              for (const reducedMotion of [false, true])
                for (const phase of PHASES) {
                  const result = canEngage({ selected, moving, reading, introActive, visible, reducedMotion, phase });
                  const free = !moving && !reading && !introActive && visible && phase === "off";
                  expect(result).toBe(free ? (reducedMotion ? "still" : "travel") : null);
                }
  });
});

describe("close-up camera data", () => {
  it("frames each contextual spot at its body centre, not always home", () => {
    const home = corverdeViewForSpot("home", 1280, 720);
    const desk = corverdeViewForSpot("desk", 1280, 720);
    expect(desk.target[0]).not.toBeCloseTo(home.target[0]!, 1);
    expect(desk.target[2]).not.toBeCloseTo(home.target[2]!, 1);
  });

  it("is anchored on Corverde's home spot, which is unchanged", () => {
    const home = SPOTS.home;
    expect(home.kind).toBe("world");
    if (home.kind !== "world") return;
    expect(home.position).toEqual([0.84, 1.46, -2.3]);
    expect([...CORVERDE_VIEW.target]).toEqual([...home.position]);
  });

  it("uses a dedicated duration of about one to one and a half seconds", () => {
    for (const d of [4.9, 5.75, 6.14, 7.47, 8]) {
      expect(closeUpDuration(d, "in")).toBeGreaterThanOrEqual(1);
      expect(closeUpDuration(d, "in")).toBeLessThanOrEqual(1.5);
      expect(closeUpDuration(d, "out")).toBeLessThanOrEqual(1.4);
    }
  });

  it("shortens an interrupted leg instead of crawling, but never below 0.8 s", () => {
    expect(closeUpDuration(0, "in")).toBe(0.8);
    expect(closeUpDuration(2, "out")).toBeCloseTo(0.8);
    expect(closeUpDuration(3, "out")).toBeCloseTo(0.8, 1);
  });
});

describe("hitShiftFor", () => {
  const shift = [-7.5, 0] as const;

  it("does nothing on fine pointers", () => {
    expect(hitShiftFor(shift, 30, 8, 30)).toEqual([0, 0]);
  });

  it("applies the full offset at the 44 px minimum", () => {
    expect(hitShiftFor(shift, 44, 3, 44)).toEqual([-7.5, 0]);
  });

  it("fades out as the target grows and is gone in the close-up", () => {
    const mid = hitShiftFor(shift, 44 + 44 * 0.175, 3, 44)[0];
    expect(mid).toBeLessThan(0);
    expect(mid).toBeGreaterThan(-7.5);
    expect(hitShiftFor(shift, 60, 20, 44)).toEqual([0, 0]);
    expect(hitShiftFor(shift, 240, 60, 44)).toEqual([0, 0]);
  });

  it("never lets the figure leave the target", () => {
    for (const r of [3, 8, 14, 18]) {
      const [x, y] = hitShiftFor(shift, 44, r, 44);
      expect(Math.hypot(x, y) + r).toBeLessThanOrEqual(44 / 2 - 2 + 1e-9);
    }
  });

  it("has no offset to apply for a zero shift", () => {
    expect(hitShiftFor([0, 0], 44, 3, 44)).toEqual([0, 0]);
  });
});
