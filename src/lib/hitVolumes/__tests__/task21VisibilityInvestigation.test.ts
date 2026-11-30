import { Matrix4, PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { ROOM } from "@/components/scene/room/dimensions";
import { PHASE3_PHONE_PORTRAIT_VIEWPORTS } from "@/lib/viewportTier";
import { resolvePose } from "@/components/scene/cameraPose";
import { HOME_VIEW } from "@/lib/hotspots";
import {
  BOOKSHELF_CONSERVATIVE_LOCAL,
  BOOKSHELF_GROUP,
  BOOKSHELF_ROTATION_Y,
  PHOTO_WALL_GROUP,
  aabbFromLocalHitBox,
  cornersFromAabb,
  localHitBox,
  localToWorldMatrix,
  transformAabb,
  worldAabbForHomeHotspot,
} from "../overview";
import { legacyHomePose, perspectiveCameraFromPose, projectWorldPoint } from "../projection";
import { cornerViolations, maxEdgeOverflow } from "../visibilityDiagnostics";

const round = (n: number) => Math.round(n * 100) / 100;

/** Matches `cameraPose.test.ts` — cross-check for photo investigation. */
function inlineCameraPoseProject(pose: ReturnType<typeof resolvePose>, w: number, h: number, p: Vector3) {
  const cam = new PerspectiveCamera(pose.fov, w / h, 0.05, 40);
  cam.position.copy(pose.position);
  cam.lookAt(pose.target);
  cam.setViewOffset(w, h, pose.shift.x * w, pose.shift.y * h, w, h);
  cam.updateMatrixWorld();
  cam.updateProjectionMatrix();
  const v = p.clone().project(cam);
  return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h };
}

describe("Task 2.1: bookshelf visibility root cause", () => {
  const world = worldAabbForHomeHotspot("bookshelf");
  const local = aabbFromLocalHitBox(BOOKSHELF_CONSERVATIVE_LOCAL);

  it("group transform matches Bookshelf.tsx constants", () => {
    expect(BOOKSHELF_GROUP).toEqual([ROOM.minX + 0.32 / 2 + 0.02, 0, -1.0]);
    expect(BOOKSHELF_ROTATION_Y).toBeCloseTo(Math.PI / 2, 10);
  });

  it("world AABB is rotated carcass (not an axis-aligned local copy)", () => {
    const matrix = localToWorldMatrix(BOOKSHELF_GROUP, BOOKSHELF_ROTATION_Y);
    const manual = transformAabb(local, matrix);
    expect(world.min.toArray().map(round)).toEqual(manual.min.toArray().map(round));
    expect(world.max.toArray().map(round)).toEqual(manual.max.toArray().map(round));
    // Y spans full 2 m height; X/Z swap due to π/2 rotation.
    expect(world.max.y - world.min.y).toBeCloseTo(2.0, 3);
    expect(world.max.x - world.min.x).toBeCloseTo(0.32, 3);
    expect(world.max.z - world.min.z).toBeCloseTo(1.1, 3);
  });

  it("legacy home fails on every phone viewport due to left-edge overflow (not projection mismatch)", () => {
    const results: Record<string, ReturnType<typeof cornerViolations>["overflow"]> = {};
    for (const [w, h] of PHASE3_PHONE_PORTRAIT_VIEWPORTS) {
      const pose = legacyHomePose(w, h);
      const report = cornerViolations(pose, w, h, world, false);
      results[`${w}x${h}`] = {
        left: round(report.overflow.left),
        right: round(report.overflow.right),
        top: round(report.overflow.top),
        bottom: round(report.overflow.bottom),
      };
      expect(maxEdgeOverflow(report.overflow)).toBeGreaterThan(0);
      // Dominant failure: projected bbox extends past the left safe margin.
      expect(report.overflow.left).toBeGreaterThan(report.overflow.right);
      expect(report.overflow.left).toBeGreaterThan(0);
    }
    expect(results).toMatchSnapshot();
  });

  it("hero-shelf band alone would be smaller but is NOT adopted (no proven full Interactive containment)", () => {
    // HERO shelf y ≈ SHELVES[2]=0.88 → band ~0.45 m tall — illustrative only, not used for guard.
    const heroOnlyLocal = aabbFromLocalHitBox({
      position: [0, 1.06, 0],
      size: [1.1, 0.45, 0.32],
    });
    const matrix = localToWorldMatrix(BOOKSHELF_GROUP, BOOKSHELF_ROTATION_Y);
    const heroWorld = transformAabb(heroOnlyLocal, matrix);
    const [w, h] = [390, 844] as const;
    const pose = legacyHomePose(w, h);
    const carcass = cornerViolations(pose, w, h, world, false);
    const hero = cornerViolations(pose, w, h, heroWorld, false);
    expect(maxEdgeOverflow(hero.overflow)).toBeLessThan(maxEdgeOverflow(carcass.overflow));
    // Full bookshelf Interactive wraps all shelves; shrinking without mesh-by-mesh proof is out of scope.
  });
});

describe("Task 2.1: photo wall visibility (exact HitArea)", () => {
  const world = worldAabbForHomeHotspot("photos");

  it("shared local box + group reproduces pre-refactor world corners", () => {
    const local = aabbFromLocalHitBox(localHitBox("photos"));
    const matrix = localToWorldMatrix(PHOTO_WALL_GROUP, 0);
    const manual = transformAabb(local, matrix);
    expect(cornersFromAabb(world).map((v) => v.toArray().map(round))).toEqual(
      cornersFromAabb(manual).map((v) => v.toArray().map(round)),
    );
  });

  for (const [w, h] of PHASE3_PHONE_PORTRAIT_VIEWPORTS) {
    it(`${w}x${h} overflow(px) and setViewOffset parity`, () => {
      const pose = legacyHomePose(w, h);
      const report = cornerViolations(pose, w, h, world, false);

      const worstCorner = report.corners.reduce(
        (best, c) => {
          const m = Math.max(c.outside.left, c.outside.right, c.outside.top, c.outside.bottom);
          return m > best.max ? { corner: c, max: m } : best;
        },
        { corner: report.corners[0], max: 0 },
      );

      const sample = cornersFromAabb(world)[worstCorner.corner.index];
      const viaRig = projectWorldPoint(pose, w, h, sample);
      const viaInline = inlineCameraPoseProject(pose, w, h, sample);
      expect(viaRig.x).toBeCloseTo(viaInline.x, 4);
      expect(viaRig.y).toBeCloseTo(viaInline.y, 4);

      const cam = perspectiveCameraFromPose(pose, w, h);
      expect(cam.view).not.toBeNull();

      expect({
        overflow: {
          left: round(report.overflow.left),
          right: round(report.overflow.right),
          top: round(report.overflow.top),
          bottom: round(report.overflow.bottom),
        },
        worstCorner: {
          world: worstCorner.corner.world,
          screen: [round(worstCorner.corner.screenX), round(worstCorner.corner.screenY)],
          outside: worstCorner.corner.outside,
        },
        visible: maxEdgeOverflow(report.overflow) <= 0,
      }).toMatchSnapshot();
    });
  }
});

describe("Task 2.1: short vs tall photo wall visibility", () => {
  it("320×568 passes; 390×844 fails on right safe edge (~0.4px), not projection mismatch", () => {
    const world = worldAabbForHomeHotspot("photos");
    const short = cornerViolations(legacyHomePose(320, 568), 320, 568, world, false);
    const tall = cornerViolations(legacyHomePose(390, 844), 390, 844, world, false);
    expect(maxEdgeOverflow(short.overflow)).toBeLessThanOrEqual(0);
    expect(maxEdgeOverflow(tall.overflow)).toBeGreaterThan(0);
    expect(tall.overflow.right).toBeGreaterThan(0);
    expect(tall.overflow.right).toBeLessThan(1);
  });
});