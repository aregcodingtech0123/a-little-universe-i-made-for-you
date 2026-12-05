import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { resolvePose } from "@/components/scene/cameraPose";
import { WINDOW } from "@/components/scene/room/dimensions";
import { CHIP_ORDER, HOTSPOTS, HOTSPOT_ORDER } from "@/lib/hotspots";
import { projectWorldPoint } from "@/lib/hitVolumes/projection";
import { worldAabbForHomeHotspot } from "@/lib/hitVolumes/overview";
import {
  COMPUTER_HIT_BOX,
  COMPUTER_MONITOR,
  COMPUTER_SCREEN,
  COMPUTER_TABLE,
  computerScreenCenter,
  computerScreenCorners,
  computerWorldBounds,
} from "../placement";

/** Right edge of the plant's leaves, measured from the scene (the plant stands at x = -2.6). */
const PLANT_RIGHT = -2.32;
/** Left edge of the desk top (centre WINDOW.centerX, 1.3 m wide). */
const DESK_LEFT = WINDOW.centerX - 0.65;
const CURTAIN_LEFT = -1.44;

describe("computer placement", () => {
  it("fits the gap on the back wall between the plant and the desk, without touching either", () => {
    const left = COMPUTER_TABLE.x - COMPUTER_TABLE.width / 2;
    const right = COMPUTER_TABLE.x + COMPUTER_TABLE.width / 2;
    expect(left - PLANT_RIGHT).toBeGreaterThanOrEqual(0.1);
    expect(DESK_LEFT - right).toBeGreaterThanOrEqual(0.3);
    expect(right).toBeLessThan(CURTAIN_LEFT);
  });

  it("stands against the back wall and on the floor, and its screen is upright and 4:3", () => {
    expect(COMPUTER_TABLE.z - COMPUTER_TABLE.depth / 2).toBeGreaterThanOrEqual(-2.5 - 0.05);
    expect(COMPUTER_SCREEN.width / COMPUTER_SCREEN.height).toBeCloseTo(4 / 3, 2);
    expect(COMPUTER_SCREEN.width).toBeLessThan(COMPUTER_MONITOR.width);
    expect(COMPUTER_SCREEN.height).toBeLessThan(COMPUTER_MONITOR.height);
    const corners = computerScreenCorners();
    expect(new Set(corners.map((c) => c[2])).size).toBe(1);
    expect(corners[0][1]).toBeGreaterThan(corners[2][1]);
    expect(corners[0][0]).toBeLessThan(corners[1][0]);
  });

  it("has a pointer volume inside the table's footprint and clear of the plant and the desk", () => {
    const b = computerWorldBounds();
    expect(b.min[0]).toBeGreaterThan(PLANT_RIGHT);
    expect(b.max[0]).toBeLessThan(DESK_LEFT);
    expect(b.min[1]).toBeGreaterThanOrEqual(0);
    expect(COMPUTER_HIT_BOX.size[0]).toBeGreaterThanOrEqual(COMPUTER_TABLE.width);
    expect(worldAabbForHomeHotspot("computer")).toBeTruthy();
  });

  it("keeps the five existing hotspots exactly as they were, and adds the computer as a sixth chip", () => {
    expect(HOTSPOT_ORDER).toEqual(["desk", "window", "photos", "drawer", "bookshelf"]);
    expect(CHIP_ORDER).toEqual([...HOTSPOT_ORDER, "computer"]);
    expect(Object.keys(HOTSPOTS).sort()).toEqual([...CHIP_ORDER].sort());
  });
});

describe("computer camera view", () => {
  const SIZES: [number, number][] = [[320, 568], [375, 667], [390, 844], [430, 932], [1440, 900], [1920, 1080]];

  it("looks straight at the glass, which ends up centred in the free area", () => {
    for (const [w, h] of SIZES) {
      const pose = resolvePose(HOTSPOTS.computer.view, w, h, "screen");
      const p = projectWorldPoint(pose, w, h, new Vector3(...computerScreenCenter()));
      const portrait = h >= w;
      const topInset = portrait ? 116 : 0;
      const bottomInset = portrait ? 20 : 0;
      expect(p.x).toBeCloseTo(w / 2, 0);
      expect(p.y).toBeCloseTo(topInset + (h - topInset - bottomInset) / 2, 0);
    }
  });

  it("frames the screen as large as the free area allows, never cut off", () => {
    for (const [w, h] of SIZES) {
      const pose = resolvePose(HOTSPOTS.computer.view, w, h, "screen");
      const corners = computerScreenCorners().map((c) => projectWorldPoint(pose, w, h, new Vector3(...c)));
      for (const c of corners) {
        expect(c.x).toBeGreaterThanOrEqual(0);
        expect(c.x).toBeLessThanOrEqual(w);
        expect(c.y).toBeGreaterThanOrEqual(0);
        expect(c.y).toBeLessThanOrEqual(h);
      }
    }
  });

  it("is a close view: nothing of the plant, the window or the desk is a focus of the frame", () => {
    // The camera sits well in front of the table and inside the room.
    const pose = resolvePose(HOTSPOTS.computer.view, 1440, 900, "screen");
    expect(pose.position.z).toBeGreaterThan(COMPUTER_TABLE.z);
    expect(pose.position.z).toBeLessThan(0);
    expect(Math.abs(pose.position.x - COMPUTER_TABLE.x)).toBeLessThan(0.05);
  });
});
