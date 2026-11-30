import { describe, expect, it } from "vitest";
import { initialNavState, navReducer, type DrawerStage, type NavAction, type NavState } from "@/lib/navigation";

/**
 * Task 4.6.7 — the little drawer's ladder in `navReducer`: 0 closed, 1 open, 2 envelope held,
 * 3 note. Back and Escape share one action (`{ type: "back" }`, see RoomExperience), so the
 * Back cases below are also the Escape cases. Every case is pure reducer behaviour: no timers,
 * no browser, no 3D scene.
 */

const AT_REST: NavState = { ...initialNavState, moving: false };
const run = (start: NavState, ...actions: NavAction[]) => actions.reduce(navReducer, start);

const up: NavAction = { type: "drawerUp" };
const back: NavAction = { type: "back" };
const settled = (stage: DrawerStage): NavAction => ({ type: "drawerSettled", stage });

/** In the drawer close-up with the camera arrived and the scene at level 0. */
const atDrawer = (start: NavState = AT_REST) =>
  run(start, { type: "select", id: "drawer" }, { type: "arrive", at: "drawer" });

/** Asks for a level and lets the scene report that it got there. */
const climb = (s: NavState, to: DrawerStage) => run(s, up, settled(to));

const atStage = (stage: DrawerStage) => {
  let s = atDrawer();
  for (let level = 1; level <= stage; level++) s = climb(s, level as DrawerStage);
  return s;
};

describe("drawer: initial state", () => {
  it("starts closed and settled, with nothing selected", () => {
    expect(initialNavState.drawer).toEqual({ stage: 0, settled: 0 });
    expect(initialNavState.selected).toBeNull();
  });

  it("arrives at the drawer view still closed", () => {
    const s = atDrawer();
    expect(s.selected).toBe("drawer");
    expect(s.moving).toBe(false);
    expect(s.drawer).toEqual({ stage: 0, settled: 0 });
  });
});

describe("drawer: going up one level at a time", () => {
  it("opens the drawer (0 → 1): the level is asked for first, settled once the scene reports it", () => {
    const asked = run(atDrawer(), up);
    expect(asked.drawer).toEqual({ stage: 1, settled: 0 });
    expect(run(asked, settled(1)).drawer).toEqual({ stage: 1, settled: 1 });
  });

  it("takes the envelope out (1 → 2)", () => {
    const asked = run(atStage(1), up);
    expect(asked.drawer).toEqual({ stage: 2, settled: 1 });
    expect(run(asked, settled(2)).drawer).toEqual({ stage: 2, settled: 2 });
  });

  it("breaks the seal and unfolds the note (2 → 3)", () => {
    const asked = run(atStage(2), up);
    expect(asked.drawer).toEqual({ stage: 3, settled: 2 });
    expect(run(asked, settled(3)).drawer).toEqual({ stage: 3, settled: 3 });
  });

  it("never skips a level, however many presses arrive before the scene reports", () => {
    const s = run(atDrawer(), up, up, up, up);
    expect(s.drawer).toEqual({ stage: 1, settled: 0 });
  });

  it("stops at the note: a further press at level 3 is a no-op", () => {
    const s = atStage(3);
    expect(navReducer(s, up)).toBe(s);
  });
});

describe("drawer: drawerUp guards", () => {
  it("ignores drawerUp while the camera is still flying to the drawer", () => {
    const flying = run(AT_REST, { type: "select", id: "drawer" });
    expect(flying.moving).toBe(true);
    expect(navReducer(flying, up)).toBe(flying);
  });

  it("ignores drawerUp when the drawer is not the selected object", () => {
    expect(navReducer(AT_REST, up)).toBe(AT_REST);
    const atDesk = run(AT_REST, { type: "select", id: "desk" }, { type: "arrive", at: "desk" });
    expect(navReducer(atDesk, up)).toBe(atDesk);
  });

  it("ignores drawerUp while the scene is still mid-step", () => {
    const midStep = run(atDrawer(), up);
    expect(midStep.drawer.stage).not.toBe(midStep.drawer.settled);
    expect(navReducer(midStep, up)).toBe(midStep);
  });
});

describe("drawer: scene settlement reports", () => {
  it("ignores a report for a level that was not asked for", () => {
    const s = atDrawer();
    expect(navReducer(s, settled(1))).toBe(s);
    expect(navReducer(s, settled(3))).toBe(s);
  });

  it("ignores a stale report from an earlier level once a newer one is asked for", () => {
    const asked = run(atStage(1), up); // asks for 2, scene is at 1
    expect(navReducer(asked, settled(1))).toBe(asked);
    expect(navReducer(asked, settled(0))).toBe(asked);
  });

  it("ignores a duplicate report for a level that is already settled", () => {
    const s = atStage(2);
    expect(navReducer(s, settled(2))).toBe(s);
  });

  it("ignores a premature report for a later level than the one asked for", () => {
    const asked = run(atDrawer(), up); // asks for 1
    expect(navReducer(asked, settled(2))).toBe(asked);
  });
});

describe("drawer: Back / Escape goes down one level at a time", () => {
  it("note → envelope (3 → 2)", () => {
    expect(navReducer(atStage(3), back).drawer).toEqual({ stage: 2, settled: 3 });
  });

  it("envelope → open drawer (2 → 1)", () => {
    expect(navReducer(atStage(2), back).drawer).toEqual({ stage: 1, settled: 2 });
  });

  it("open drawer → closed drawer (1 → 0), still inside the close-up", () => {
    const s = navReducer(atStage(1), back);
    expect(s.drawer).toEqual({ stage: 0, settled: 1 });
    expect(s.selected).toBe("drawer");
    expect(s.moving).toBe(false);
  });

  it("leaves the close-up only from level 0, and only once the scene has settled there", () => {
    const closing = navReducer(atStage(1), back);
    const closed = navReducer(closing, settled(0));
    expect(closed.drawer).toEqual({ stage: 0, settled: 0 });
    expect(closed.selected).toBe("drawer");

    const leaving = navReducer(closed, back);
    expect(leaving.selected).toBeNull();
    expect(leaving.moving).toBe(true);
    expect(leaving.drawer).toEqual({ stage: 0, settled: 0 });
  });

  it("walks the whole ladder 3 → 2 → 1 → 0 → home, one Back per level", () => {
    let s = atStage(3);
    for (const level of [2, 1, 0] as DrawerStage[]) {
      s = run(s, back, settled(level));
      expect(s.selected).toBe("drawer");
      expect(s.drawer).toEqual({ stage: level, settled: level });
    }
    s = run(s, back, { type: "arrive", at: null });
    expect(s.selected).toBeNull();
    expect(s.moving).toBe(false);
    expect(s.drawer).toEqual({ stage: 0, settled: 0 });
  });
});

describe("drawer: Back / Escape while the scene is unsettled", () => {
  it("is ignored mid-step on the way up, so it cannot skip or undo a level", () => {
    const midStep = run(atStage(1), up); // asked for 2, scene still at 1
    expect(navReducer(midStep, back)).toBe(midStep);
  });

  it("is ignored mid-step on the way down, so two presses cannot skip a level", () => {
    const once = navReducer(atStage(3), back); // asked for 2, scene still at 3
    expect(navReducer(once, back)).toBe(once);
    expect(run(once, back, back).drawer).toEqual({ stage: 2, settled: 3 });
  });

  it("takes the next Back only after the scene reports the level it was sent to", () => {
    const once = navReducer(atStage(3), back);
    const twice = run(once, settled(2), back);
    expect(twice.drawer).toEqual({ stage: 1, settled: 2 });
  });

  it("does not double-back when a settlement report is delivered twice", () => {
    const once = run(atStage(3), back, settled(2));
    const dup = navReducer(once, settled(2));
    expect(dup).toBe(once);
    // the single Back that follows still moves exactly one level
    expect(navReducer(dup, back).drawer).toEqual({ stage: 1, settled: 2 });
  });

  it("does not let a stale report, arriving after a Back, trigger a further move", () => {
    const once = navReducer(atStage(3), back); // asks for 2
    expect(navReducer(once, settled(3))).toBe(once); // stale: the scene was already at 3
    expect(once.drawer).toEqual({ stage: 2, settled: 3 });
  });
});

describe("drawer: Back during the camera approach", () => {
  it("leaves the close-up without touching the drawer's levels", () => {
    const flying = run(AT_REST, { type: "select", id: "drawer" });
    const s = navReducer(flying, back);
    expect(s.selected).toBeNull();
    expect(s.drawer).toEqual({ stage: 0, settled: 0 });
  });

  it("is a no-op with nothing selected", () => {
    expect(navReducer(AT_REST, back)).toBe(AT_REST);
  });
});

describe("drawer: repeats and invalid transitions", () => {
  it("ignores select while another object is already selected", () => {
    const s = atDrawer();
    expect(navReducer(s, { type: "select", id: "desk" })).toBe(s);
  });

  it("ignores an arrival for a different object", () => {
    const flying = run(AT_REST, { type: "select", id: "drawer" });
    expect(navReducer(flying, { type: "arrive", at: "desk" })).toBe(flying);
  });

  it("re-entering the drawer after leaving starts closed again", () => {
    let s = atStage(2);
    s = run(s, back, settled(1), back, settled(0), back, { type: "arrive", at: null });
    expect(s.selected).toBeNull();
    const again = atDrawer(s);
    expect(again.drawer).toEqual({ stage: 0, settled: 0 });
  });
});

describe("drawer: unrelated navigation state is preserved", () => {
  const OTHER: NavState = {
    ...AT_REST,
    window: { atmosphere: "sunset", message: null, messageClosing: null },
  };

  it("leaves desk, library, photos and the window atmosphere untouched through a full drawer visit", () => {
    let s = atDrawer(OTHER);
    s = climb(s, 1);
    s = climb(s, 2);
    s = climb(s, 3);
    s = run(s, back, settled(2), back, settled(1), back, settled(0), back, { type: "arrive", at: null });

    expect(s.desk).toEqual(OTHER.desk);
    expect(s.library).toEqual(OTHER.library);
    expect(s.photos).toEqual(OTHER.photos);
    expect(s.window).toEqual(OTHER.window);
  });

  it("changes only the drawer slice on drawerUp and drawerSettled", () => {
    const base = atDrawer(OTHER);
    const asked = navReducer(base, up);
    expect(asked).toEqual({ ...base, drawer: { stage: 1, settled: 0 } });
    expect(navReducer(asked, settled(1))).toEqual({ ...base, drawer: { stage: 1, settled: 1 } });
  });

  it("changes only the drawer slice on Back between levels", () => {
    const base = atStage(2);
    expect(navReducer(base, back)).toEqual({ ...base, drawer: { stage: 1, settled: 2 } });
  });
});
