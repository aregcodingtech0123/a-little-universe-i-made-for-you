import { describe, expect, it } from "vitest";
import {
  createLightingStore,
  INITIAL_LIGHTS,
  LIGHT_IDS,
  masterState,
  setAllLights,
  toggleLight,
  toggleMaster,
} from "../lighting";

describe("lighting state", () => {
  it("starts with every light on, as the room was designed", () => {
    expect(LIGHT_IDS.every((id) => INITIAL_LIGHTS[id])).toBe(true);
    expect(masterState(INITIAL_LIGHTS)).toBe("on");
  });

  it("lists the five real switches", () => {
    expect([...LIGHT_IDS]).toEqual(["ceiling", "desk", "floor", "fairy", "candle"]);
  });

  it("toggles one light without touching the others, and never mutates", () => {
    const next = toggleLight(INITIAL_LIGHTS, "desk");
    expect(next.desk).toBe(false);
    expect(LIGHT_IDS.filter((id) => id !== "desk").every((id) => next[id])).toBe(true);
    expect(INITIAL_LIGHTS.desk).toBe(true);
  });

  it("derives the master from the lights: on, off, mixed", () => {
    expect(masterState(setAllLights(false))).toBe("off");
    expect(masterState(toggleLight(INITIAL_LIGHTS, "floor"))).toBe("mixed");
    expect(masterState(toggleLight(setAllLights(false), "candle"))).toBe("mixed");
  });

  it("master: all on → all off; off or mixed → all on", () => {
    const off = toggleMaster(INITIAL_LIGHTS);
    expect(masterState(off)).toBe("off");
    expect(masterState(toggleMaster(off))).toBe("on");
    expect(masterState(toggleMaster(toggleLight(INITIAL_LIGHTS, "ceiling")))).toBe("on");
  });

  it("survives repeated toggling", () => {
    let s = INITIAL_LIGHTS;
    for (let i = 0; i < 101; i++) s = toggleLight(s, "fairy");
    expect(s.fairy).toBe(false);
    // fairy is off (mixed) → master turns all on, then alternates on/off
    for (let i = 0; i < 100; i++) s = toggleMaster(s);
    expect(masterState(s)).toBe("off");
  });
});

describe("lighting store", () => {
  it("notifies subscribers once per real change and keeps master in sync", () => {
    const store = createLightingStore();
    let calls = 0;
    const off = store.subscribe(() => calls++);
    store.toggle("candle");
    expect(calls).toBe(1);
    expect(masterState(store.get())).toBe("mixed");
    store.set("candle", false); // already off: no change
    store.setAll(false);
    expect(calls).toBe(2);
    store.setAll(false); // already all off
    expect(calls).toBe(2);
    store.toggleMaster();
    expect(masterState(store.get())).toBe("on");
    expect(calls).toBe(3);
    off();
    store.toggle("desk");
    expect(calls).toBe(3);
  });

  it("keeps individual lights and the master consistent after mixed sequences", () => {
    const store = createLightingStore();
    store.toggleMaster(); // all off
    store.toggle("ceiling");
    expect(store.get()).toMatchObject({ ceiling: true, desk: false, floor: false, fairy: false, candle: false });
    expect(masterState(store.get())).toBe("mixed");
    store.toggleMaster(); // mixed → all on
    expect(LIGHT_IDS.every((id) => store.get()[id])).toBe(true);
  });

  it("stores are independent of each other", () => {
    const a = createLightingStore();
    const b = createLightingStore();
    a.setAll(false);
    expect(masterState(b.get())).toBe("on");
  });
});
