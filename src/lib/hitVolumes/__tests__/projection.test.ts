import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { HOME_VIEW } from "@/lib/hotspots";
import { PHASE3_PHONE_PORTRAIT_VIEWPORTS } from "@/lib/viewportTier";
import { resolvePose, uiInsets } from "@/components/scene/cameraPose";
import { CORVERDE_VIEW } from "@/lib/corverde/closeUp";
import { worldAabbForHomeHotspot } from "../overview";
import {
  RELATIVE_TOUCH_TAU,
  homePoseAtDistance,
  legacyHomePose,
  perspectiveCameraFromPose,
  projectWithViewOffset,
  projectWorldPoint,
  relativeTouchPasses,
  safeScreenRect,
  screenBboxFromWorldAabb,
  shiftMatchesUiInsets,
  visibilityGuardPasses,
} from "../projection";

/** Inline duplicate of legacy `cameraPose.test.ts` `project()` for consistency checks. */
function legacyTestProject(pose: ReturnType<typeof resolvePose>, w: number, h: number, p: Vector3) {
  const cam = new PerspectiveCamera(pose.fov, w / h, 0.05, 40);
  cam.position.copy(pose.position);
  cam.lookAt(pose.target);
  cam.setViewOffset(w, h, pose.shift.x * w, pose.shift.y * h, w, h);
  cam.updateMatrixWorld();
  cam.updateProjectionMatrix();
  const v = p.clone().project(cam);
  return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h };
}

describe("perspective + setViewOffset consistency", () => {
  it("matches cameraPose.test.ts project helper", () => {
    const pose = resolvePose(HOME_VIEW, 390, 844, false);
    const point = new Vector3(-0.6, 0.86, -2.15);
    const a = legacyTestProject(pose, 390, 844, point);
    const b = projectWorldPoint(pose, 390, 844, point);
    expect(b.x).toBeCloseTo(a.x, 5);
    expect(b.y).toBeCloseTo(a.y, 5);
  });

  it("shift aligns with uiInsets for home", () => {
    const pose = legacyHomePose(375, 667);
    expect(shiftMatchesUiInsets(pose, 375, 667)).toBe(true);
  });

  it("eight corners produce a non-degenerate screen bbox", () => {
    const pose = legacyHomePose(390, 844);
    const bbox = screenBboxFromWorldAabb(pose, 390, 844, worldAabbForHomeHotspot("window"));
    expect(bbox.width).toBeGreaterThan(10);
    expect(bbox.height).toBeGreaterThan(10);
    expect(bbox.area).toBeGreaterThan(100);
    expect(bbox.minDimension).toBeGreaterThan(5);
  });
});

describe("safe-rectangle containment", () => {
  it("uses uiInsets + 8px margins", () => {
    const safe = safeScreenRect(390, 844, false);
    const inset = uiInsets(390, 844, false);
    expect(safe.left).toBe(8);
    expect(safe.right).toBe(390 - 8);
    expect(safe.top).toBe(inset.top + 8);
    expect(safe.bottom).toBe(844 - inset.bottom - 8);
  });

  it("legacy home passes visibility for window on phone matrix sample", () => {
    const pose = legacyHomePose(390, 844);
    expect(visibilityGuardPasses(pose, 390, 844, worldAabbForHomeHotspot("window"), false)).toBe(true);
  });
});

describe("relative touch comparison", () => {
  it(`rejects shrink beyond τ=${RELATIVE_TOUCH_TAU}`, () => {
    expect(relativeTouchPasses({ area: 80, minDimension: 20 }, { area: 100, minDimension: 100 })).toBe(false);
    expect(relativeTouchPasses({ area: 86, minDimension: 86 }, { area: 100, minDimension: 100 })).toBe(true);
  });

  it("legacy pose is the reference for relativeTouchAgainstLegacy (see relativeTouchCandidate.test.ts)", () => {
    expect(RELATIVE_TOUCH_TAU).toBe(0.15);
  });
});

describe("homePoseAtDistance", () => {
  it("preserves target, fov, shift; moves only along view ray", () => {
    const legacy = legacyHomePose(390, 844);
    const closer = homePoseAtDistance(390, 844, legacy.position.distanceTo(legacy.target) * 0.9);
    expect(closer.target.toArray()).toEqual(legacy.target.toArray());
    expect(closer.fov).toBe(legacy.fov);
    expect(closer.shift.toArray()).toEqual(legacy.shift.toArray());
    expect(closer.position.distanceTo(legacy.target)).toBeLessThan(legacy.position.distanceTo(legacy.target));
  });
});

describe("camera pose behavior unchanged", () => {
  it("resolvePose phone home uses height-first cinematic distance", () => {
    const pose = resolvePose(HOME_VIEW, 390, 844, false);
    const legacy = legacyHomePose(390, 844);
    expect(pose.fov).toBe(82);
    expect(pose.position.distanceTo(legacy.target)).toBeLessThan(
      legacy.position.distanceTo(legacy.target),
    );
  });

  it("corverde project still uses same NDC path", () => {
    const pose = resolvePose(CORVERDE_VIEW, 390, 844, "companion");
    const p = new Vector3(...CORVERDE_VIEW.target);
    const viaHelper = projectWithViewOffset(pose, 390, 844, p);
    const cam = perspectiveCameraFromPose(pose, 390, 844);
    const ndc = p.clone().project(cam);
    expect(viaHelper.x).toBeCloseTo(ndc.x, 8);
    expect(viaHelper.y).toBeCloseTo(ndc.y, 8);
  });
});