import { Matrix4, Vector3 } from "three";
import type { HotspotId } from "@/lib/hotspots";
import { ROOM, WINDOW } from "@/components/scene/room/dimensions";
import { COMPUTER_HIT_BOX, COMPUTER_TABLE } from "@/lib/computer/placement";

/** Matches `frame.tsx` `GLASS_Z` (not imported to keep this module server-testable). */
const GLASS_Z = ROOM.backZ - ROOM.wall / 2;

export type Vec3Tuple = readonly [number, number, number];

export type LocalHitBox = {
  readonly position: Vec3Tuple;
  readonly size: Vec3Tuple;
};

export type AxisAlignedBounds = {
  readonly min: Vector3;
  readonly max: Vector3;
};

/** Nightstand footprint (matches `Nightstand.tsx`). */
export const NIGHTSTAND_W = 0.5;
export const NIGHTSTAND_D = 0.42;

/** Photo wall group origin (matches `PhotoWall.tsx`). */
export const PHOTO_WALL_GROUP: Vec3Tuple = [2.08, 1.88, ROOM.backZ];

/** Nightstand root group (matches `Nightstand.tsx`). */
export const NIGHTSTAND_GROUP: Vec3Tuple = [0.72, 0, ROOM.backZ + NIGHTSTAND_D / 2 + 0.03];

/** Desk root group (matches `Desk.tsx`). */
export const DESK_GROUP: Vec3Tuple = [WINDOW.centerX, 0, ROOM.backZ + 0.33];

/** Bookshelf root group (matches `Bookshelf.tsx`). */
export const BOOKSHELF_GROUP: Vec3Tuple = [ROOM.minX + 0.32 / 2 + 0.02, 0, -1.0];
export const BOOKSHELF_ROTATION_Y = Math.PI / 2;

const exactHit: Record<"window" | "photos" | "drawer", LocalHitBox> = {
  window: {
    position: [WINDOW.centerX, WINDOW.centerY, GLASS_Z],
    size: [WINDOW.width + 0.15, WINDOW.height + 0.2, 0.08],
  },
  photos: {
    position: [0, 0.1, 0.01],
    size: [1.8, 1.1, 0.02],
  },
  drawer: {
    position: [0, 0.34, 0.06],
    size: [NIGHTSTAND_W + 0.12, 0.7, NIGHTSTAND_D + 0.2],
  },
};

/**
 * Conservative axis-aligned envelope in **desk group** space.
 * Superset of desk top (1.3 × 0.62), legs (y ∈ [0, TOP_Y]), and chair reach (+z ≈ 0.9).
 * Not an exact HitArea — desk uses mesh raycasts without overview HitArea.
 */
export const DESK_CONSERVATIVE_LOCAL: LocalHitBox & { readonly conservative: true } = {
  conservative: true,
  position: [0, 0.45, 0.295],
  size: [1.3, 0.9, 1.21],
};

/**
 * Conservative bookshelf carcass in **bookshelf group** space (WIDTH × HEIGHT × DEPTH).
 * Not an exact HitArea.
 */
export const BOOKSHELF_CONSERVATIVE_LOCAL: LocalHitBox & { readonly conservative: true } = {
  conservative: true,
  position: [0, 1.0, 0],
  size: [1.1, 2.0, 0.32],
};

export function localHitBox(id: "window" | "photos" | "drawer"): LocalHitBox {
  return exactHit[id];
}

export function localToWorldMatrix(position: Vec3Tuple, rotationY = 0): Matrix4 {
  const m = new Matrix4();
  m.makeRotationY(rotationY);
  m.setPosition(...position);
  return m;
}

/** Local HitArea box (centered mesh) → axis-aligned min/max in the box's parent space. */
export function aabbFromLocalHitBox(box: LocalHitBox): AxisAlignedBounds {
  const h = new Vector3(box.size[0] / 2, box.size[1] / 2, box.size[2] / 2);
  const c = new Vector3(...box.position);
  return { min: c.clone().sub(h), max: c.clone().add(h) };
}

const CORNER_SIGNS: readonly [number, number, number][] = [
  [-1, -1, -1],
  [-1, -1, 1],
  [-1, 1, -1],
  [-1, 1, 1],
  [1, -1, -1],
  [1, -1, 1],
  [1, 1, -1],
  [1, 1, 1],
];

export function cornersFromAabb(bounds: AxisAlignedBounds): Vector3[] {
  const center = bounds.min.clone().add(bounds.max).multiplyScalar(0.5);
  const half = bounds.max.clone().sub(bounds.min).multiplyScalar(0.5);
  return CORNER_SIGNS.map(([sx, sy, sz]) =>
    center.clone().add(new Vector3(sx * half.x, sy * half.y, sz * half.z)),
  );
}

export function transformAabb(bounds: AxisAlignedBounds, matrix: Matrix4): AxisAlignedBounds {
  const corners = cornersFromAabb(bounds).map((p) => p.applyMatrix4(matrix));
  const min = new Vector3(Infinity, Infinity, Infinity);
  const max = new Vector3(-Infinity, -Infinity, -Infinity);
  for (const p of corners) {
    min.min(p);
    max.max(p);
  }
  return { min, max };
}

function groupForHotspot(id: HotspotId): { position: Vec3Tuple; rotationY: number } {
  switch (id) {
    case "window":
      return { position: [0, 0, 0], rotationY: 0 };
    case "photos":
      return { position: PHOTO_WALL_GROUP, rotationY: 0 };
    case "drawer":
      return { position: NIGHTSTAND_GROUP, rotationY: 0 };
    case "desk":
      return { position: DESK_GROUP, rotationY: 0 };
    case "computer":
      return { position: [COMPUTER_TABLE.x, 0, COMPUTER_TABLE.z], rotationY: 0 };
    case "bookshelf":
      return { position: BOOKSHELF_GROUP, rotationY: BOOKSHELF_ROTATION_Y };
  }
}

/** World-space AABB used by the Phase 3 home visibility guard. */
export function worldAabbForHomeHotspot(id: HotspotId): AxisAlignedBounds {
  const { position, rotationY } = groupForHotspot(id);
  const matrix = localToWorldMatrix(position, rotationY);

  let local: AxisAlignedBounds;
  if (id === "desk") {
    local = aabbFromLocalHitBox(DESK_CONSERVATIVE_LOCAL);
  } else if (id === "bookshelf") {
    local = aabbFromLocalHitBox(BOOKSHELF_CONSERVATIVE_LOCAL);
  } else if (id === "computer") {
    local = aabbFromLocalHitBox(COMPUTER_HIT_BOX);
  } else {
    local = aabbFromLocalHitBox(localHitBox(id));
  }

  return transformAabb(local, matrix);
}