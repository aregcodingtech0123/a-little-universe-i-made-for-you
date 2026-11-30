import { describe, expect, it } from "vitest";
import { HOTSPOTS, HOTSPOT_ORDER, HOME_VIEW } from "@/lib/hotspots";
import {
  PHASE3_FROZEN_DESKTOP,
  PHASE3_FROZEN_LANDSCAPE_PHONE,
  PHASE3_FROZEN_TABLET_PORTRAIT,
  PHASE3_PHONE_PORTRAIT_VIEWPORTS,
  isPhonePortrait,
} from "@/lib/viewportTier";
import { resolvePose, resolvePoseLegacy } from "../cameraPose";
import { readCameraPoseHomeSnapshot } from "./cameraPoseSnapshotHarness";

const round = (n: number) => Math.round(n * 1e6) / 1e6;
const flat = (p: ReturnType<typeof resolvePose>) => ({
  position: p.position.toArray().map(round),
  target: p.target.toArray().map(round),
  fov: round(p.fov),
  shift: p.shift.toArray().map(round),
});

/**
 * Pre–Phase 3 camera baseline. Snapshots in this file are frozen from Task 1 onward.
 * Phone portrait entries record legacy output before Task 3 camera (compare after Task 3).
 */
describe("Phase 3 baseline: frozen desktop", () => {
  for (const [w, h] of PHASE3_FROZEN_DESKTOP) {
    describe(`${w}x${h}`, () => {
      it("home overview", () => {
        expect(flat(resolvePose(HOME_VIEW, w, h, false))).toMatchSnapshot();
      });
      for (const id of HOTSPOT_ORDER) {
        it(`${id} close-up`, () => {
          expect(flat(resolvePose(HOTSPOTS[id].view, w, h, true))).toMatchSnapshot();
        });
      }
    });
  }
});

describe("Phase 3 baseline: frozen tablet portrait", () => {
  for (const [w, h] of PHASE3_FROZEN_TABLET_PORTRAIT) {
    it(`home at ${w}x${h}`, () => {
      expect(flat(resolvePose(HOME_VIEW, w, h, false))).toMatchSnapshot();
    });
    for (const id of HOTSPOT_ORDER) {
      it(`${id} at ${w}x${h}`, () => {
        expect(flat(resolvePose(HOTSPOTS[id].view, w, h, true))).toMatchSnapshot();
      });
    }
  }
});

describe("Phase 3 baseline: frozen landscape phone", () => {
  for (const [w, h] of PHASE3_FROZEN_LANDSCAPE_PHONE) {
    it(`home at ${w}x${h}`, () => {
      expect(flat(resolvePose(HOME_VIEW, w, h, false))).toMatchSnapshot();
    });
    for (const id of HOTSPOT_ORDER) {
      it(`${id} at ${w}x${h}`, () => {
        expect(flat(resolvePose(HOTSPOTS[id].view, w, h, true))).toMatchSnapshot();
      });
    }
  }
});

/**
 * Legacy phone portrait home/c close-ups at Task 1 (before phone-only home camera in Task 3).
 * Overlapping sizes may duplicate `cameraPose.test.ts`; both must stay identical where both exist.
 */
describe("Phase 3 baseline: phone portrait legacy (pre Task 3 camera)", () => {
  for (const [w, h] of PHASE3_PHONE_PORTRAIT_VIEWPORTS) {
    describe(`${w}x${h}`, () => {
      it("home overview", () => {
        expect(flat(resolvePoseLegacy(HOME_VIEW, w, h, false))).toMatchSnapshot();
      });
      for (const id of HOTSPOT_ORDER) {
        it(`${id} close-up`, () => {
          expect(flat(resolvePose(HOTSPOTS[id].view, w, h, true))).toMatchSnapshot();
        });
      }
    });
  }
});

/**
 * Viewports present in both this file and cameraPose.test.ts must produce identical poses
 * (guards against drift between harness and legacy snapshots).
 */
describe("Phase 3 baseline: overlap with cameraPose.test.ts", () => {
  const overlapping: [number, number][] = [
    [320, 568],
    [360, 640],
    [375, 667],
    [390, 844],
    [412, 915],
    [768, 1024],
    [844, 390],
    [1280, 800],
    [1920, 1080],
  ];

  for (const [w, h] of overlapping) {
    it(`home ${w}x${h} matches cameraPose.test.ts.snap`, () => {
      const snap = readCameraPoseHomeSnapshot(w, h);
      if (isPhonePortrait(w, h)) {
        expect(flat(resolvePose(HOME_VIEW, w, h, false))).toEqual(snap);
      } else {
        const legacy = flat(resolvePoseLegacy(HOME_VIEW, w, h, false));
        expect(legacy).toEqual(snap);
        expect(flat(resolvePose(HOME_VIEW, w, h, false))).toEqual(legacy);
      }
    });
  }
});