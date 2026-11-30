import { describe, expect, it } from "vitest";
import { ROOM, WINDOW } from "@/components/scene/room/dimensions";
import {
  BOOKSHELF_CONSERVATIVE_LOCAL,
  DESK_CONSERVATIVE_LOCAL,
  NIGHTSTAND_D,
  NIGHTSTAND_W,
  aabbFromLocalHitBox,
  cornersFromAabb,
  localHitBox,
  localToWorldMatrix,
  transformAabb,
  worldAabbForHomeHotspot,
} from "../overview";

const GLASS_Z = ROOM.backZ - ROOM.wall / 2;

describe("exact HitArea parity (pre-refactor literals)", () => {
  it("window", () => {
    expect(localHitBox("window")).toEqual({
      position: [WINDOW.centerX, WINDOW.centerY, GLASS_Z],
      size: [WINDOW.width + 0.15, WINDOW.height + 0.2, 0.08],
    });
  });

  it("photos", () => {
    expect(localHitBox("photos")).toEqual({
      position: [0, 0.1, 0.01],
      size: [1.8, 1.1, 0.02],
    });
  });

  it("drawer", () => {
    expect(localHitBox("drawer")).toEqual({
      position: [0, 0.34, 0.06],
      size: [NIGHTSTAND_W + 0.12, 0.7, NIGHTSTAND_D + 0.2],
    });
  });
});

describe("world AABB from shared localHitBox + group transform", () => {
  for (const id of ["window", "photos", "drawer"] as const) {
    it(`${id} corners match manual compose`, () => {
      const manual = worldAabbForHomeHotspot(id);
      const corners = cornersFromAabb(manual).map((v) => v.toArray().map((n) => Math.round(n * 1e6) / 1e6));
      expect(corners).toMatchSnapshot();
    });
  }
});

function containsPoint(
  bounds: ReturnType<typeof worldAabbForHomeHotspot>,
  p: [number, number, number],
): boolean {
  const [x, y, z] = p;
  return x >= bounds.min.x && x <= bounds.max.x && y >= bounds.min.y && y <= bounds.max.y && z >= bounds.min.z && z <= bounds.max.z;
}

describe("desk conservative envelope", () => {
  it("is marked conservative", () => {
    expect(DESK_CONSERVATIVE_LOCAL.conservative).toBe(true);
  });

  it("contains desk top corners in desk group space", () => {
    const local = aabbFromLocalHitBox(DESK_CONSERVATIVE_LOCAL);
    const TOP_Y = 0.75;
    const TOP_H = 0.045;
    const surface = TOP_Y + TOP_H / 2;
    const probes: [number, number, number][] = [
      [-0.65, surface, -0.31],
      [0.65, surface, 0.31],
      [-0.6, 0, -0.26],
      [0.6, 0, 0.26],
    ];
    for (const p of probes) {
      expect(containsPoint(local, p)).toBe(true);
    }
  });

  it("contains representative interactive offsets in world space (sanity)", () => {
    const world = worldAabbForHomeHotspot("desk");
    const gx = -0.6;
    const gz = ROOM.backZ + 0.33;
    const surface = 0.7725;
    const probes: [number, number, number][] = [
      [gx - 0.65, surface, gz - 0.31],
      [gx + 0.65, surface, gz + 0.31],
      [gx + 0.27, surface + 0.1, gz + 0.1],
      [gx + 0.32, 0.45, gz + 0.66],
    ];
    for (const p of probes) {
      expect(containsPoint(world, p)).toBe(true);
    }
  });
});

describe("bookshelf conservative envelope", () => {
  it("is marked conservative", () => {
    expect(BOOKSHELF_CONSERVATIVE_LOCAL.conservative).toBe(true);
  });

  it("contains carcass corners in local space", () => {
    const local = aabbFromLocalHitBox(BOOKSHELF_CONSERVATIVE_LOCAL);
    const halfW = 0.55;
    const depth = 0.16;
    const probes: [number, number, number][] = [
      [-halfW, 0, -depth],
      [halfW, 2.0, depth],
      [0, 1.0, 0],
    ];
    for (const p of probes) {
      expect(containsPoint(local, p)).toBe(true);
    }
  });

  it("world envelope matches rotated group transform", () => {
    const fromApi = worldAabbForHomeHotspot("bookshelf");
    const local = aabbFromLocalHitBox(BOOKSHELF_CONSERVATIVE_LOCAL);
    const matrix = localToWorldMatrix([-2.82, 0, -1.0], Math.PI / 2);
    const manual = transformAabb(local, matrix);
    expect(fromApi.min.toArray().map((n) => Math.round(n * 1e6) / 1e6)).toEqual(
      manual.min.toArray().map((n) => Math.round(n * 1e6) / 1e6),
    );
    expect(fromApi.max.toArray().map((n) => Math.round(n * 1e6) / 1e6)).toEqual(
      manual.max.toArray().map((n) => Math.round(n * 1e6) / 1e6),
    );
  });
});