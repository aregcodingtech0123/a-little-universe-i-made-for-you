import { MathUtils } from "three";
import { HOME_VIEW } from "@/lib/hotspots";
import type { Pose } from "@/components/scene/cameraPose";
import {
  CAMERA_DISTANCE_FLOOR,
  clampCameraDistance,
  homeFramingScalars,
  resolvePoseLegacy,
} from "@/components/scene/cameraPose";
import { PHASE3_PHONE_PORTRAIT_VIEWPORTS } from "@/lib/viewportTier";
import { homePhoneOverviewGuardsPass } from "./baselineVisibility";
import { relativeTouchAgainstLegacy } from "./homeGuard";

/** Upper bound for offline height-first search (legacy portrait fitHeight is 3.6). */
export const FIT_HEIGHT_GRID_START = 5.4;
export const FIT_HEIGHT_GRID_STEP = 0.05;
const DISTANCE_EPS = 1e-4;
const GUARD_SEARCH_ITER = 22;

const legacyPoseByViewport = new Map<string, Pose>();

function legacyPoseCached(width: number, height: number): Pose {
  const key = `${width}x${height}`;
  let pose = legacyPoseByViewport.get(key);
  if (!pose) {
    pose = resolvePoseLegacy(HOME_VIEW, width, height, false);
    legacyPoseByViewport.set(key, pose);
  }
  return pose;
}

export type ViewportZoomOutcome = {
  readonly width: number;
  readonly height: number;
  readonly fitHeightPhone: number;
  readonly dLegacy: number;
  readonly dH: number;
  readonly dGuard: number;
  readonly dCandidate: number;
  readonly zoomed: boolean;
  readonly relativeGain: number;
  readonly reason: "zoom" | "legacy_same_distance" | "legacy_guards" | "legacy_no_guard_threshold";
};

export function poseOnHomeRay(framing: ReturnType<typeof homeFramingScalars>, distance: number): Pose {
  return {
    position: framing.target.clone().addScaledVector(framing.dir, distance),
    target: framing.target.clone(),
    fov: framing.fov,
    shift: framing.shift.clone(),
  };
}

export function dHFromFitHeightPhone(width: number, height: number, fitHeightPhone: number): number {
  const f = homeFramingScalars(width, height, false, HOME_VIEW);
  return clampCameraDistance(f.target, f.dir, fitHeightPhone / (2 * f.tanHalf * f.freeH));
}

export function legacyHomeDistance(width: number, height: number): number {
  const legacy = legacyPoseCached(width, height);
  return legacy.position.distanceTo(legacy.target);
}

function guardsPassAtDistance(width: number, height: number, distance: number): boolean {
  const legacy = legacyPoseCached(width, height);
  const framing = homeFramingScalars(width, height, false, HOME_VIEW);
  const candidate = poseOnHomeRay(framing, distance);
  return homePhoneOverviewGuardsPass(candidate, legacy, width, height);
}

function findDGuard(width: number, height: number, dLow: number, dHigh: number): number {
  if (guardsPassAtDistance(width, height, dLow)) return dLow;
  if (!guardsPassAtDistance(width, height, dHigh)) return Infinity;
  let lo = dLow;
  let hi = dHigh;
  for (let i = 0; i < GUARD_SEARCH_ITER; i++) {
    const mid = (lo + hi) / 2;
    if (guardsPassAtDistance(width, height, mid)) hi = mid;
    else lo = mid;
    if (hi - lo < DISTANCE_EPS) break;
  }
  return hi;
}

export function evaluateViewportAtFitHeight(
  width: number,
  height: number,
  fitHeightPhone: number,
): ViewportZoomOutcome {
  const dLegacy = legacyHomeDistance(width, height);
  const dH = dHFromFitHeightPhone(width, height, fitHeightPhone);
  if (dH >= dLegacy - DISTANCE_EPS) {
    return {
      width,
      height,
      fitHeightPhone,
      dLegacy,
      dH,
      dGuard: dLegacy,
      dCandidate: dLegacy,
      zoomed: false,
      relativeGain: 0,
      reason: "legacy_same_distance",
    };
  }
  const dGuard = findDGuard(width, height, Math.min(dH, dLegacy), dLegacy);
  if (!Number.isFinite(dGuard)) {
    return {
      width,
      height,
      fitHeightPhone,
      dLegacy,
      dH,
      dGuard,
      dCandidate: dLegacy,
      zoomed: false,
      relativeGain: 0,
      reason: "legacy_no_guard_threshold",
    };
  }
  const dCandidate = Math.max(dH, dGuard);
  if (dCandidate >= dLegacy - DISTANCE_EPS) {
    return {
      width,
      height,
      fitHeightPhone,
      dLegacy,
      dH,
      dGuard,
      dCandidate: dLegacy,
      zoomed: false,
      relativeGain: 0,
      reason: "legacy_same_distance",
    };
  }
  if (!guardsPassAtDistance(width, height, dCandidate)) {
    return {
      width,
      height,
      fitHeightPhone,
      dLegacy,
      dH,
      dGuard,
      dCandidate: dLegacy,
      zoomed: false,
      relativeGain: 0,
      reason: "legacy_guards",
    };
  }
  const relativeGain = (dLegacy - dCandidate) / dLegacy;
  return {
    width,
    height,
    fitHeightPhone,
    dLegacy,
    dH,
    dGuard,
    dCandidate,
    zoomed: true,
    relativeGain,
    reason: "zoom",
  };
}

export function fitHeightGridFloor(): number {
  let fMin = FIT_HEIGHT_GRID_START;
  for (const [w, h] of PHASE3_PHONE_PORTRAIT_VIEWPORTS) {
    const f = homeFramingScalars(w, h, false, HOME_VIEW);
    const raw = (d: number) => d / (2 * f.tanHalf * f.freeH);
    let lo = 0;
    let hi = FIT_HEIGHT_GRID_START;
    while (hi - lo > 1e-4) {
      const mid = (lo + hi) / 2;
      if (raw(mid) >= CAMERA_DISTANCE_FLOOR) hi = mid;
      else lo = mid;
    }
    fMin = Math.min(fMin, Math.ceil(hi / FIT_HEIGHT_GRID_STEP) * FIT_HEIGHT_GRID_STEP);
  }
  return MathUtils.clamp(fMin, 0, FIT_HEIGHT_GRID_START);
}

export function buildFitHeightGrid(): number[] {
  const fMin = fitHeightGridFloor();
  const grid: number[] = [];
  for (let f = FIT_HEIGHT_GRID_START; f >= fMin - 1e-9; f -= FIT_HEIGHT_GRID_STEP) {
    grid.push(Math.round(f * 100) / 100);
  }
  return grid;
}

/** Plateau dedupe for reporting; selection evaluates the full grid first, then dedupes for plateau metrics. */
export function dedupeFitHeightPlateau(grid: readonly number[]): number[] {
  return dedupeFitHeightGrid([...grid]);
}

function dedupeFitHeightGrid(grid: number[]): number[] {
  const out: number[] = [];
  for (const f of grid) {
    if (out.length === 0) {
      out.push(f);
      continue;
    }
    const prev = out[out.length - 1];
    let same = true;
    for (const [w, h] of PHASE3_PHONE_PORTRAIT_VIEWPORTS) {
      const a = evaluateViewportAtFitHeight(w, h, prev);
      const b = evaluateViewportAtFitHeight(w, h, f);
      if (Math.abs(a.dCandidate - b.dCandidate) > DISTANCE_EPS || a.zoomed !== b.zoomed) {
        same = false;
        break;
      }
    }
    if (!same) out.push(f);
  }
  return out;
}

export type FitHeightSelection = {
  readonly fitHeightPhone: number | null;
  readonly grid: readonly number[];
  readonly gridFloor: number;
  readonly perViewport: ReadonlyMap<string, ViewportZoomOutcome>;
  readonly zoomedCount: number;
  readonly minRelativeGain: number;
};

function dominates(
  next: { f: number; count: number; minGain: number },
  best: { f: number | null; count: number; minGain: number },
): boolean {
  if (next.count === 0) return false;
  if (next.count > best.count) return true;
  if (next.count < best.count) return false;
  /** Task 4.1.2: prefer the least aggressive height framing that still zooms the same viewports. */
  if (next.f > (best.f ?? -1) + 1e-12) return true;
  if (next.f < (best.f ?? -1) - 1e-12) return false;
  return next.minGain > best.minGain + 1e-12;
}

/**
 * Full discrete grid search — **tests and offline verification only** (~102×7 guard evaluations).
 * Production `getPhoneHomeFitHeightSelection()` returns `PRECOMPUTED_PHONE_HOME_SELECTION` instead.
 */
export function selectFitHeightPhoneExhaustive(): FitHeightSelection {
  const gridFull = buildFitHeightGrid();
  const grid = dedupeFitHeightPlateau(gridFull);
  const gridFloor = fitHeightGridFloor();
  let best: { f: number | null; count: number; minGain: number } = { f: null, count: 0, minGain: -1 };

  for (const f of gridFull) {
    let count = 0;
    const gains: number[] = [];
    for (const [w, h] of PHASE3_PHONE_PORTRAIT_VIEWPORTS) {
      const o = evaluateViewportAtFitHeight(w, h, f);
      if (o.zoomed) {
        count++;
        gains.push(o.relativeGain);
      }
    }
    const minGain = gains.length ? Math.min(...gains) : -1;
    if (dominates({ f, count, minGain }, best)) {
      best = { f, count, minGain };
    }
  }

  if (best.count === 0) {
    return {
      fitHeightPhone: null,
      grid: gridFull,
      gridFloor,
      perViewport: new Map(),
      zoomedCount: 0,
      minRelativeGain: 0,
    };
  }

  const fStar = best.f!;
  const perViewport = new Map<string, ViewportZoomOutcome>();
  for (const [w, h] of PHASE3_PHONE_PORTRAIT_VIEWPORTS) {
    perViewport.set(`${w}x${h}`, evaluateViewportAtFitHeight(w, h, fStar));
  }
  const gains = [...perViewport.values()].filter((o) => o.zoomed).map((o) => o.relativeGain);
  return {
    fitHeightPhone: fStar,
    grid: gridFull,
    gridFloor,
    perViewport,
    zoomedCount: best.count,
    minRelativeGain: Math.min(...gains),
  };
}

/** @deprecated Use `selectFitHeightPhoneExhaustive` in tests; production uses precomputed selection. */
export const selectFitHeightPhone = selectFitHeightPhoneExhaustive;

/**
 * Verified by `selectFitHeightPhoneExhaustive()` at current geometry (Task 4.1.2).
 * If exhaustive search disagrees, tests fail — update this block deliberately.
 */
export const PRECOMPUTED_PHONE_HOME_SELECTION: FitHeightSelection = {
  fitHeightPhone: 5.4,
  grid: [],
  gridFloor: 0.35,
  perViewport: new Map(),
  zoomedCount: 7,
  minRelativeGain: 0.24299065420560767,
};

export function getPhoneHomeFitHeightSelection(): FitHeightSelection {
  return PRECOMPUTED_PHONE_HOME_SELECTION;
}

export function resolveHomePhonePortrait(width: number, height: number): Pose {
  const f = PRECOMPUTED_PHONE_HOME_SELECTION.fitHeightPhone;
  if (f === null) {
    return resolvePoseLegacy(HOME_VIEW, width, height, false);
  }
  const outcome = evaluateViewportAtFitHeight(width, height, f);
  const framing = homeFramingScalars(width, height, false, HOME_VIEW);
  if (!outcome.zoomed) {
    return resolvePoseLegacy(HOME_VIEW, width, height, false);
  }
  return poseOnHomeRay(framing, outcome.dCandidate);
}