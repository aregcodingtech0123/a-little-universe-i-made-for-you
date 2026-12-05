import { describe, expect, it } from "vitest";
import { Vector3 } from "three";
import { resolvePose } from "@/components/scene/cameraPose";
import { HOME_VIEW } from "@/lib/hotspots";
import { perspectiveCameraFromPose } from "@/lib/hitVolumes/projection";
import { SPOTS } from "../anchors";
import {
  ENTRANCE_ANTICIPATION_MS,
  closeUpReferenceRadiusPx,
  corverdeApparentRadiusPx,
  entranceSchedule,
  initialIntroSpot,
  introGreetWorldPosition,
  introNudgePosition,
  introRecessPosition,
  readEntranceSeen,
  shouldRunEntrance,
  HOME_WALL_POSITION,
} from "../introEntrance";
import { GESTURE_TIME } from "../types";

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

  it("runs once the room has opened, and only once", () => {
    const base = { entranceSeen: false, loaded: true, moving: false, selected: null as string | null, introStarted: false };
    expect(shouldRunEntrance(base)).toBe(true);
    expect(shouldRunEntrance({ ...base, entranceSeen: true })).toBe(false);
    expect(shouldRunEntrance({ ...base, moving: true })).toBe(false);
    expect(shouldRunEntrance({ ...base, selected: "desk" })).toBe(false);
    expect(shouldRunEntrance({ ...base, loaded: false })).toBe(false);
    expect(shouldRunEntrance({ ...base, introStarted: true })).toBe(false);
  });

  it("hides recessed from home and returns to the exact home transform", () => {
    const hide = SPOTS["intro.hide"];
    const home = SPOTS.home;
    if (hide.kind !== "world" || home.kind !== "world") throw new Error("expected world spots");
    expect(hide.hidden).toBe(true);
    expect(hide.position).toEqual(introRecessPosition(HOME_WALL_POSITION));
    expect(home.position).toEqual(HOME_WALL_POSITION);
    expect(introNudgePosition(HOME_WALL_POSITION)[0]).toBeGreaterThan(HOME_WALL_POSITION[0]);
    expect(SPOTS["intro.nudge"].kind).toBe("world");
  });

  const viewports: [number, number][] = [
    [1280, 720],
    [390, 844],
  ];

  for (const [w, h] of viewports) {
    it(`${w}x${h} intro greet matches click-to-focus apparent radius`, () => {
      const overviewPose = resolvePose(HOME_VIEW, w, h, false);
      const overviewCam = perspectiveCameraFromPose(overviewPose, w, h);
      const greet = new Vector3();
      introGreetWorldPosition(w, h, false, overviewCam, greet);
      const ref = closeUpReferenceRadiusPx(w, h);
      const got = corverdeApparentRadiusPx(greet, 1.15, overviewCam, h);
      expect(got / ref).toBeGreaterThan(0.94);
      expect(got / ref).toBeLessThan(1.06);
      expect(greet.distanceTo(overviewCam.position)).toBeGreaterThan(0.4);
    });
  }

  it("speaks only after the pop has landed", () => {
    const motion = entranceSchedule(false);
    expect(motion.popAt).toBe(ENTRANCE_ANTICIPATION_MS);
    expect(motion.speakAt).toBeGreaterThan(motion.popAt + GESTURE_TIME.popIn * 1000);
    const reduced = entranceSchedule(true);
    expect(reduced.popAt).toBeLessThan(motion.popAt);
    expect(reduced.speakAt).toBeGreaterThan(reduced.popAt);
  });
});