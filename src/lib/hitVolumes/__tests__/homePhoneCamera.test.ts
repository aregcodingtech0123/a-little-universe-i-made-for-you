import { describe, expect, it } from "vitest";
import { HOME_VIEW, HOTSPOTS, HOTSPOT_ORDER } from "@/lib/hotspots";
import {
  PHASE3_FROZEN_DESKTOP,
  PHASE3_FROZEN_LANDSCAPE_PHONE,
  PHASE3_FROZEN_TABLET_PORTRAIT,
  PHASE3_PHONE_PORTRAIT_VIEWPORTS,
  isPhonePortrait,
} from "@/lib/viewportTier";
import { resolvePose, resolvePoseLegacy } from "@/components/scene/cameraPose";
import { homePhoneOverviewGuardsPass } from "../baselineVisibility";
import {
  PRECOMPUTED_PHONE_HOME_SELECTION,
  getPhoneHomeFitHeightSelection,
  buildFitHeightGrid,
  evaluateViewportAtFitHeight,
  legacyHomeDistance,
  resolveHomePhonePortrait,
  selectFitHeightPhoneExhaustive,
} from "../homePhoneCamera";
import { relativeTouchAgainstLegacy } from "../homeGuard";
import { homePoseAtDistance, legacyHomePose } from "../projection";
import { maxEdgeOverflow, cornerViolations } from "../visibilityDiagnostics";
import { worldAabbForHomeHotspot } from "../overview";

const round = (n: number) => Math.round(n * 1e6) / 1e6;
const flatPose = (p: ReturnType<typeof resolvePose>) => ({
  position: p.position.toArray().map(round),
  target: p.target.toArray().map(round),
  fov: round(p.fov),
  shift: p.shift.toArray().map(round),
});

describe("Task 3 phone home dispatch", () => {
  it("uses phone path only for phone portrait home overview", () => {
    const pose = resolvePose(HOME_VIEW, 390, 844, false);
    const legacy = resolvePoseLegacy(HOME_VIEW, 390, 844, false);
    expect(isPhonePortrait(390, 844)).toBe(true);
    expect(flatPose(pose)).toEqual(flatPose(resolveHomePhonePortrait(390, 844)));
    if (getPhoneHomeFitHeightSelection().zoomedCount > 0) {
      expect(pose.position.distanceTo(legacy.position)).toBeLessThanOrEqual(legacy.position.distanceTo(legacy.target));
    }
  });

  for (const [w, h] of [...PHASE3_FROZEN_DESKTOP, ...PHASE3_FROZEN_TABLET_PORTRAIT, ...PHASE3_FROZEN_LANDSCAPE_PHONE]) {
    it(`legacy preserved ${w}x${h}`, () => {
      expect(flatPose(resolvePose(HOME_VIEW, w, h, false))).toEqual(flatPose(resolvePoseLegacy(HOME_VIEW, w, h, false)));
    });
  }

  for (const [w, h] of PHASE3_PHONE_PORTRAIT_VIEWPORTS) {
  it(`focused ${w}x${h} hotspot poses unchanged`, () => {
      for (const id of HOTSPOT_ORDER) {
        expect(flatPose(resolvePose(HOTSPOTS[id].view, w, h, true))).toEqual(
          flatPose(resolvePoseLegacy(HOTSPOTS[id].view, w, h, true)),
        );
      }
    });
  }
});

describe("Task 3.1 precomputed selection", () => {
  it("production path returns frozen selection without exhaustive search", () => {
    const t0 = performance.now();
    const sel = getPhoneHomeFitHeightSelection();
    const t1 = performance.now();
    expect(sel).toBe(PRECOMPUTED_PHONE_HOME_SELECTION);
    expect(sel.fitHeightPhone).toBe(5.4);
    expect(sel.zoomedCount).toBe(7);
    expect(t1 - t0).toBeLessThan(5);
  });

  it("cold resolvePose phone home is fast (no grid search)", () => {
    const t0 = performance.now();
    resolvePose(HOME_VIEW, 390, 844, false);
    const ms = performance.now() - t0;
    expect(ms).toBeLessThan(50);
  });

  it("precomputed matches exhaustive verification", () => {
    const exhaustive = selectFitHeightPhoneExhaustive();
    expect(PRECOMPUTED_PHONE_HOME_SELECTION.fitHeightPhone).toBe(exhaustive.fitHeightPhone);
    expect(PRECOMPUTED_PHONE_HOME_SELECTION.zoomedCount).toBe(exhaustive.zoomedCount);
    expect(PRECOMPUTED_PHONE_HOME_SELECTION.minRelativeGain).toBe(exhaustive.minRelativeGain);
  });
});

describe("Task 3 fitHeight selection (exhaustive)", () => {
  it("reports grid and global F*", () => {
    const sel = selectFitHeightPhoneExhaustive();
    expect(sel.grid.length).toBeGreaterThan(0);
    expect(sel.grid[0]).toBe(5.4);
    expect({
      fitHeightPhone: sel.fitHeightPhone,
      zoomedCount: sel.zoomedCount,
      minRelativeGain: Math.round((sel.minRelativeGain || 0) * 1e4) / 1e4,
      gridFloor: Math.round(sel.gridFloor * 100) / 100,
      gridLen: sel.grid.length,
    }).toMatchSnapshot();
  });
});

describe("Task 3 per-viewport outcomes", () => {
  const f = getPhoneHomeFitHeightSelection().fitHeightPhone;
  for (const [w, h] of PHASE3_PHONE_PORTRAIT_VIEWPORTS) {
    it(`${w}x${h}`, () => {
      const legacy = resolvePoseLegacy(HOME_VIEW, w, h, false);
      const pose = resolvePose(HOME_VIEW, w, h, false);
      const outcome = f !== null ? evaluateViewportAtFitHeight(w, h, f) : null;
      expect({
        dLegacy: outcome?.dLegacy ?? legacyHomeDistance(w, h),
        dCandidate: outcome?.dCandidate,
        zoomed: outcome?.zoomed ?? false,
        reason: outcome?.reason ?? "no_f_star",
        relativeGain: outcome?.relativeGain ?? 0,
      }).toMatchSnapshot();
      if (!outcome?.zoomed || f === null) {
        expect(flatPose(pose)).toEqual(flatPose(legacy));
      } else {
        expect(pose.position.distanceTo(legacy.target)).toBeLessThan(legacy.position.distanceTo(legacy.target) - 1e-4);
        expect(homePhoneOverviewGuardsPass(pose, legacy, w, h)).toBe(true);
        for (const id of HOTSPOT_ORDER) {
          expect(relativeTouchAgainstLegacy(id, w, h, pose)).toBe(true);
        }
      }
    });
  }
});

describe("Task 4.1.2 home overview guards at accepted pose", () => {
  for (const [w, h] of PHASE3_PHONE_PORTRAIT_VIEWPORTS) {
    it(`${w}x${h} passes phone overview policy`, () => {
      const legacy = legacyHomePose(w, h);
      const pose = resolvePose(HOME_VIEW, w, h, false);
      expect(homePhoneOverviewGuardsPass(pose, legacy, w, h)).toBe(true);
    });
  }

  for (const [w, h] of PHASE3_PHONE_PORTRAIT_VIEWPORTS) {
    it(`${w}x${h} window remains inside safe area`, () => {
      const pose = resolvePose(HOME_VIEW, w, h, false);
      const world = worldAabbForHomeHotspot("window");
      expect(
        maxEdgeOverflow(cornerViolations(pose, w, h, world, false).overflow),
      ).toBeLessThanOrEqual(0);
    });
  }
});

describe("Task 3 no-op when no candidate", () => {
  it("full search grid spans floor to grid start", () => {
    const grid = buildFitHeightGrid();
    expect(grid[0]).toBe(5.4);
    expect(grid.length).toBeGreaterThan(1);
    expect(grid[grid.length - 1]).toBeLessThanOrEqual(selectFitHeightPhoneExhaustive().gridFloor + 1e-9);
  });

  it("Task 4.1.2 height-first phone home is closer than width-limited legacy", () => {
    for (const [w, h] of PHASE3_PHONE_PORTRAIT_VIEWPORTS) {
      const legacy = legacyHomePose(w, h);
      const pose = resolvePose(HOME_VIEW, w, h, false);
      expect(pose.position.distanceTo(legacy.target)).toBeLessThan(
        legacy.position.distanceTo(legacy.target) - 1e-3,
      );
    }
  });
});