import { describe, expect, it } from "vitest";
import { CELESTIAL_DOME_MESSAGE_ID } from "@/lib/celestialDomeMessage";
import { DEFAULT_WINDOW_ATMOSPHERE, type WindowAtmosphereId } from "@/lib/windowAtmospheres";
import { initialNavState, navReducer, type NavAction, type NavState } from "@/lib/navigation";

const AT_REST: NavState = { ...initialNavState, moving: false };

const run = (start: NavState, ...actions: NavAction[]) => actions.reduce(navReducer, start);

const atWindow = (start: NavState = AT_REST) => run(start, { type: "select", id: "window" }, { type: "arrive", at: "window" });
const atDesk = (start: NavState = AT_REST) => run(start, { type: "select", id: "desk" }, { type: "arrive", at: "desk" });

const leaveWindow = (start: NavState) =>
  run(start, { type: "back" }, { type: "arrive", at: null });

const ATMOSPHERES: WindowAtmosphereId[] = ["snowy", "rainy", "sunset", "starry"];

describe("initialNavState", () => {
  it("defaults window atmosphere to Snowy Night", () => {
    expect(initialNavState.window.atmosphere).toBe(DEFAULT_WINDOW_ATMOSPHERE);
    expect(initialNavState.window.atmosphere).toBe("snowy");
  });
});

describe("navReducer: celestial dome on desk", () => {
  it("starts dome focus from home without changing selected", () => {
    let s = run(AT_REST, { type: "focusDome" });
    expect(s.selected).toBeNull();
    expect(s.desk.domeFocus).toBe("entering");

    s = run(s, { type: "domeFocusArrived" });
    expect(s.desk.domeFocus).toBe("active");
    expect(s.desk.domeMessage).toBe(CELESTIAL_DOME_MESSAGE_ID);
  });

  it("returns to the desk hotspot after leaving dome focus", () => {
    let s = run(atDesk(), { type: "focusDome" }, { type: "domeFocusArrived" });
    expect(s.selected).toBe("desk");

    s = run(s, { type: "back" });
    expect(s.desk.domeFocus).toBe("leaving");
    expect(s.desk.domeMessage).toBeNull();
    expect(s.selected).toBe("desk");

    s = run(s, { type: "domeFocusLeft" });
    expect(s.desk.domeFocus).toBe("off");
    expect(s.selected).toBe("desk");
  });
});

describe("navReducer: window atmosphere persistence", () => {
  it.each(ATMOSPHERES)("preserves %s after leaving and re-entering the window", (id) => {
    let s = atWindow();
    if (id !== "snowy") s = run(s, { type: "windowAtmosphere", id });
    expect(s.window.atmosphere).toBe(id);

    s = leaveWindow(s);
    expect(s.window.atmosphere).toBe(id);

    s = atWindow(s);
    expect(s.window.atmosphere).toBe(id);
  });

  it("changes atmosphere only via windowAtmosphere while at the window", () => {
    const s = atWindow();
    expect(navReducer(s, { type: "windowAtmosphere", id: "rainy" }).window.atmosphere).toBe("rainy");
    expect(navReducer(s, { type: "windowAtmosphere", id: "sunset" }).window.atmosphere).toBe("sunset");
    expect(navReducer(s, { type: "windowAtmosphere", id: "starry" }).window.atmosphere).toBe("starry");
    expect(navReducer(s, { type: "windowAtmosphere", id: "snowy" }).window.atmosphere).toBe("snowy");

    const once = navReducer(s, { type: "windowAtmosphere", id: "rainy" });
    expect(navReducer(once, { type: "windowAtmosphere", id: "rainy" })).toBe(once);
  });

  it("ignores invalid or mistimed windowAtmosphere", () => {
    const home = AT_REST;
    expect(navReducer(home, { type: "windowAtmosphere", id: "rainy" })).toBe(home);

    const moving = run(AT_REST, { type: "select", id: "window" });
    expect(navReducer(moving, { type: "windowAtmosphere", id: "rainy" })).toBe(moving);
  });

  it("does not change atmosphere when opening or closing notes", () => {
    let s = atWindow();
    s = run(s, { type: "windowAtmosphere", id: "starry" });

    s = run(s, { type: "openWindowMessage", id: "quiet-moment" });
    expect(s.window.atmosphere).toBe("starry");
    expect(s.window.message).toBe("quiet-moment");

    s = run(s, { type: "back" });
    expect(s.window.atmosphere).toBe("starry");
    expect(s.window.message).toBeNull();
    expect(s.window.messageClosing).toBe("quiet-moment");

    s = run(s, { type: "windowMessageSettled", id: "quiet-moment" });
    expect(s.window.atmosphere).toBe("starry");
    expect(s.window.messageClosing).toBeNull();
  });

  it("clears stale notes when re-entering the window without resetting atmosphere", () => {
    const home: NavState = {
      ...AT_REST,
      window: { atmosphere: "sunset", message: "rainy-days", messageClosing: null },
    };

    const s = run(home, { type: "select", id: "window" });
    expect(s.window.atmosphere).toBe("sunset");
    expect(s.window.message).toBeNull();
    expect(s.window.messageClosing).toBeNull();
  });
});