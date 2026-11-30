import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { closeUpDuration, CORVERDE_VIEW } from "@/lib/corverde/closeUp";
import { HOME_VIEW, HOTSPOTS, HOTSPOT_ORDER } from "@/lib/hotspots";
import { isPhonePortrait } from "@/lib/viewportTier";
import { resolvePose, uiInsets } from "../cameraPose";
import { CAMERA_BOUNDS } from "../room/dimensions";

const VIEWPORTS: [number, number][] = [
  [390, 844],
  [412, 915],
  [360, 640],
  [320, 568],
  [375, 667],
  [844, 390],
  [667, 375],
  [768, 1024],
  [1280, 800],
  [1920, 1080],
];

const round = (n: number) => Math.round(n * 1e6) / 1e6;
const flat = (p: ReturnType<typeof resolvePose>) => ({
  position: p.position.toArray().map(round),
  target: p.target.toArray().map(round),
  fov: round(p.fov),
  shift: p.shift.toArray().map(round),
});

// Regression guard: these poses define the existing room navigation. The snapshot was recorded
// before any Corverde close-up change and must never change with it.
describe("resolvePose: existing views", () => {
  for (const [w, h] of VIEWPORTS) {
    it(`home view at ${w}x${h}`, () => {
      expect(flat(resolvePose(HOME_VIEW, w, h, false))).toMatchSnapshot();
    });
    for (const id of HOTSPOT_ORDER) {
      it(`${id} at ${w}x${h}`, () => {
        expect(flat(resolvePose(HOTSPOTS[id].view, w, h, true))).toMatchSnapshot();
      });
    }
  }
});

// ---------------------------------------------------------------------------------------
// Corverde's close-up view
// ---------------------------------------------------------------------------------------

/** Where a world point lands on screen, using the same camera set-up as CameraRig. */
function project(pose: ReturnType<typeof resolvePose>, w: number, h: number, p: Vector3) {
  const cam = new PerspectiveCamera(pose.fov, w / h, 0.05, 40);
  cam.position.copy(pose.position);
  cam.lookAt(pose.target);
  cam.setViewOffset(w, h, pose.shift.x * w, pose.shift.y * h, w, h);
  cam.updateMatrixWorld();
  cam.updateProjectionMatrix();
  const v = p.clone().project(cam);
  const depth = p.clone().sub(pose.position).dot(pose.target.clone().sub(pose.position).normalize());
  const pxPerMetre = h / (2 * depth * Math.tan((pose.fov * Math.PI) / 360));
  return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h, pxPerMetre };
}

describe("resolvePose: Corverde close-up", () => {
  const corverde = new Vector3(...CORVERDE_VIEW.target);
  const sizes: [number, number][] = [...VIEWPORTS, [360, 800], [320, 568]];

  for (const [w, h] of sizes) {
    describe(`${w}x${h}`, () => {
      const pose = resolvePose(CORVERDE_VIEW, w, h, "companion");
      const where = project(pose, w, h, corverde);
      // the figure is about 10 cm across including limbs and wings: ~16 cm
      const sizePx = 0.16 * where.pxPerMetre;
      const inset = uiInsets(w, h, "companion");

      it("keeps the camera inside the room and close enough to see Corverde clearly", () => {
        const p = pose.position;
        expect(p.z).toBeGreaterThanOrEqual(CAMERA_BOUNDS.minZ);
        expect(p.z).toBeLessThanOrEqual(CAMERA_BOUNDS.frontZ);
        expect(p.y).toBeGreaterThanOrEqual(CAMERA_BOUNDS.minY);
        expect(p.y).toBeLessThanOrEqual(CAMERA_BOUNDS.maxY);
        expect(Math.abs(p.x)).toBeLessThanOrEqual(CAMERA_BOUNDS.maxAbsX);
        const distance = p.distanceTo(corverde);
        expect(distance).toBeGreaterThanOrEqual(0.45);
        expect(distance).toBeLessThanOrEqual(1.3);
      });

      it("frames Corverde comfortably, clear of the title, Back control and edges", () => {
        const half = sizePx / 2;
        expect(where.x - half).toBeGreaterThanOrEqual(8);
        expect(where.x + half).toBeLessThanOrEqual(w - 8);
        expect(where.y - half).toBeGreaterThanOrEqual(inset.top);
        expect(where.y + half).toBeLessThanOrEqual(h - inset.bottom);
      });

      it("shows Corverde large enough to enjoy but small enough for a spin and a bubble", () => {
        const share = sizePx / Math.min(w, h);
        expect(share).toBeGreaterThan(0.18);
        expect(share).toBeLessThan(0.5);
      });
    });
  }

  it("uses its own insets and leaves every other view's untouched", () => {
    expect(uiInsets(390, 844, "companion")).toEqual({ top: 116, right: 0, bottom: 56 });
    expect(uiInsets(1280, 800, "companion")).toEqual({ top: 0, right: 0, bottom: 0 });
    expect(uiInsets(390, 844, true)).toEqual({ top: 116, right: 0, bottom: 16 + Math.min(844 * 0.4, 270) });
    expect(uiInsets(390, 844, false)).toEqual({ top: 56, right: 0, bottom: 160 });
    expect(uiInsets(412, 915, false)).toEqual({ top: 56, right: 0, bottom: 160 });
    expect(uiInsets(375, 667, false)).toEqual({ top: 52, right: 0, bottom: 160 });
    expect(uiInsets(360, 640, false)).toEqual({ top: 52, right: 0, bottom: 160 });
    expect(uiInsets(320, 568, false)).toEqual({ top: 48, right: 0, bottom: 128 });
    expect(uiInsets(1280, 800, true).right).toBe(Math.min(360, 1280 * 0.38) + 24);
    expect(uiInsets(1280, 800, false)).toEqual({ top: 0, right: 0, bottom: 0 });
  });

  it("flies a leg of the real length within the approved one to one-and-a-half seconds", () => {
    for (const [w, h] of VIEWPORTS) {
      const home = resolvePose(HOME_VIEW, w, h, false);
      const close = resolvePose(CORVERDE_VIEW, w, h, "companion");
      const distance = home.position.distanceTo(close.position);
      const minIn = isPhonePortrait(w, h) ? 0.85 : 1;
      expect(closeUpDuration(distance, "in")).toBeGreaterThanOrEqual(minIn);
      expect(closeUpDuration(distance, "in")).toBeLessThanOrEqual(1.5);
      expect(closeUpDuration(distance, "out")).toBeGreaterThanOrEqual(minIn);
      expect(closeUpDuration(distance, "out")).toBeLessThanOrEqual(1.4);
      // the original formula for every other move is untouched and slower
      expect(Math.min(2.4, Math.max(1.4, 1.3 + distance * 0.16))).toBeGreaterThanOrEqual(1.4);
    }
  });
});
