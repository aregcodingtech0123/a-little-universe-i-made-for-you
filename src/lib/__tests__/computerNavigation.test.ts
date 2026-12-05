import { describe, expect, it, vi } from "vitest";
import { initialNavState, navReducer, type NavAction, type NavState } from "@/lib/navigation";
import { COMPUTER_AT_REST } from "@/lib/computer/screens";
import { isReadingPlace, placeFor } from "@/lib/corverde/places";

// One real-looking video, so the player level of the Back ladder can be exercised.
vi.mock("@/lib/computer/videos", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/computer/videos")>();
  const list = [
    { id: "hello", title: "Hello", src: "/computer/videos/hello/video.mp4", aspect: "16:9" as const },
  ];
  return { ...real, VIDEOS: list, findVideo: (id: string) => list.find((v) => v.id === id) };
});

const AT_REST: NavState = { ...initialNavState, moving: false };
const run = (start: NavState, ...actions: NavAction[]) => actions.reduce(navReducer, start);
const atComputer = (start: NavState = AT_REST) =>
  run(start, { type: "select", id: "computer" }, { type: "arrive", at: "computer" });
const openGarden = (s: NavState) => run(s, { type: "computerOpenApp", app: "garden" });
const openVideos = (s: NavState) => run(s, { type: "computerOpenApp", app: "videos" });
const leave = (s: NavState) => run(s, { type: "back" }, { type: "arrive", at: null });

describe("navReducer: the retro computer", () => {
  it("starts switched off, on the desktop", () => {
    expect(initialNavState.computer).toEqual(COMPUTER_AT_REST);
    expect(initialNavState.computer.on).toBe(false);
  });

  it("flies in with the screen still off, and lights it only on arrival", () => {
    const flying = run(AT_REST, { type: "select", id: "computer" });
    expect(flying.selected).toBe("computer");
    expect(flying.moving).toBe(true);
    expect(flying.computer.on).toBe(false);
    const arrived = run(flying, { type: "arrive", at: "computer" });
    expect(arrived.moving).toBe(false);
    expect(arrived.computer).toEqual({ on: true, screen: "desktop", video: null });
  });

  it("ignores a stale arrival for somewhere else, so the screen does not light early", () => {
    const flying = run(AT_REST, { type: "select", id: "computer" });
    expect(run(flying, { type: "arrive", at: "desk" }).computer.on).toBe(false);
  });

  it("opens an app from the desktop, and only from there", () => {
    const garden = openGarden(atComputer());
    expect(garden.computer.screen).toBe("garden");
    expect(openVideos(garden).computer.screen).toBe("garden"); // already in an app
    expect(run(atComputer(), { type: "computerOpenApp", app: "nope" as never }).computer.screen).toBe("desktop");
  });

  it("does not open an app while flying in, away from the computer, or with the screen off", () => {
    const flying = run(AT_REST, { type: "select", id: "computer" });
    expect(openGarden(flying).computer.screen).toBe("desktop");
    expect(openGarden(AT_REST)).toBe(AT_REST);
    const atDesk = run(AT_REST, { type: "select", id: "desk" }, { type: "arrive", at: "desk" });
    expect(openGarden(atDesk)).toBe(atDesk);
  });

  it("goes back one level per press: app → desktop → room", () => {
    let s = openGarden(atComputer());
    s = run(s, { type: "back" });
    expect(s.selected).toBe("computer");
    expect(s.computer.screen).toBe("desktop");
    expect(s.computer.on).toBe(true);
    expect(s.moving).toBe(false);

    s = run(s, { type: "back" });
    expect(s.selected).toBeNull();
    expect(s.moving).toBe(true);
    expect(s.computer.on).toBe(false); // switched off as the camera leaves
    expect(leave(run(openGarden(atComputer()), { type: "back" })).selected).toBeNull();
  });

  it("goes back from the video player to the list, then the desktop, then the room", () => {
    let s = run(openVideos(atComputer()), { type: "computerOpenVideo", id: "hello" });
    expect(s.computer).toEqual({ on: true, screen: "videos", video: "hello" });
    s = run(s, { type: "back" });
    expect(s.computer).toEqual({ on: true, screen: "videos", video: null });
    s = run(s, { type: "back" });
    expect(s.computer.screen).toBe("desktop");
    expect(s.selected).toBe("computer");
    s = run(s, { type: "back" });
    expect(s.selected).toBeNull();
  });

  it("only opens a video that exists, from the list, one at a time", () => {
    const list = openVideos(atComputer());
    expect(run(list, { type: "computerOpenVideo", id: "missing" }).computer.video).toBeNull();
    expect(run(atComputer(), { type: "computerOpenVideo", id: "hello" }).computer.video).toBeNull(); // on the desktop
    const playing = run(list, { type: "computerOpenVideo", id: "hello" });
    expect(run(playing, { type: "computerOpenVideo", id: "hello" })).toBe(playing);
  });

  it("starts from the desktop again every visit", () => {
    const left = leave(openGarden(atComputer()));
    const again = atComputer(left);
    expect(again.computer).toEqual({ on: true, screen: "desktop", video: null });
  });

  it("does not disturb the other hotspots' state", () => {
    const s = atComputer();
    expect(s.desk).toEqual(AT_REST.desk);
    expect(s.library).toEqual(AT_REST.library);
    expect(s.drawer).toEqual(AT_REST.drawer);
    expect(s.photos).toEqual(AT_REST.photos);
    expect(s.window).toEqual(AT_REST.window);
  });

  it("like every hotspot, cannot be swapped for another while it is open", () => {
    const s = openGarden(atComputer());
    expect(run(s, { type: "select", id: "desk" })).toBe(s);
  });
});

describe("Corverde and the computer", () => {
  const snapshot = (s: NavState) => ({ ...s });

  it("is perched at the computer while you fly in, and keeps still beside the lit screen", () => {
    const flying = run(AT_REST, { type: "select", id: "computer" });
    expect(placeFor(snapshot(flying))).toBe("computer");
    expect(isReadingPlace(placeFor(snapshot(flying)))).toBe(false);
    const lit = atComputer();
    expect(placeFor(snapshot(lit))).toBe("computer.screen");
    expect(isReadingPlace(placeFor(snapshot(lit)))).toBe(true);
  });
});
