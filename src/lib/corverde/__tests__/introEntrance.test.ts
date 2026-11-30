import { describe, expect, it } from "vitest";
import { initialIntroSpot, readEntranceSeen, shouldRunDeskEntrance } from "../introEntrance";

describe("introEntrance", () => {
  it("starts hidden until the session entrance has played", () => {
    expect(initialIntroSpot(false)).toBe("intro.hide");
    expect(initialIntroSpot(true)).toBeNull();
  });

  it("reads session entrance flag", () => {
    const map = new Map<string, string>();
    expect(readEntranceSeen((k) => map.get(k) ?? null)).toBe(false);
    map.set("corverde.entrance", "1");
    expect(readEntranceSeen((k) => map.get(k) ?? null)).toBe(true);
  });

  it("gates desk entrance on load, visibility and motion", () => {
    const base = {
      entranceSeen: false,
      visible: true,
      reducedMotion: false,
      loaded: true,
      moving: false,
      selected: null as string | null,
      introStarted: false,
    };
    expect(shouldRunDeskEntrance(base)).toBe(true);
    expect(shouldRunDeskEntrance({ ...base, entranceSeen: true })).toBe(false);
    expect(shouldRunDeskEntrance({ ...base, visible: false })).toBe(false);
    expect(shouldRunDeskEntrance({ ...base, reducedMotion: true })).toBe(false);
    expect(shouldRunDeskEntrance({ ...base, moving: true })).toBe(false);
    expect(shouldRunDeskEntrance({ ...base, selected: "desk" })).toBe(false);
    expect(shouldRunDeskEntrance({ ...base, loaded: false })).toBe(false);
    expect(shouldRunDeskEntrance({ ...base, introStarted: true })).toBe(false);
  });
});