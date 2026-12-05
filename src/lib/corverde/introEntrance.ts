import { MathUtils, PerspectiveCamera, Vector3 } from "three";
import { BODY } from "@/components/scene/corverde/model";
import { resolvePose } from "@/components/scene/cameraPose";
import { perspectiveCameraFromPose } from "@/lib/hitVolumes/projection";
import { SPOTS, type SpotKey } from "./anchors";
import { corverdeViewForSpot } from "./closeUp";
import { GESTURE_TIME } from "./types";
import { HOME_WALL_POSITION } from "./wallSpots";

export { HOME_WALL_POSITION, introNudgePosition, introRecessPosition, INTRO_NUDGE_X, INTRO_WALL_RECESS_Z } from "./wallSpots";

/**
 * Session-scoped first-visit entrance: Corverde waits recessed at the wall (`intro.hide`),
 * peeks out, approaches the stationary overview camera, greets with heart eyes and the first
 * greeting line, nudges aside, and settles on the exact home transform.
 */

export const INTRO_ENTRANCE_KEY = "corverde.entrance";

export type IntroPhase = "hidden" | "emerging" | "approaching" | "greeting" | "returning" | "idle";

/** Intro-only spot keys (in addition to `intro.hide`). */
export const INTRO_SPOTS = ["intro.hide", "intro.recess", "intro.greet", "intro.nudge"] as const;
export type IntroSpotKey = (typeof INTRO_SPOTS)[number];

export function isIntroSpot(spot: SpotKey): spot is IntroSpotKey {
  return (INTRO_SPOTS as readonly string[]).includes(spot);
}

/** Corverde stays unseen at `intro.hide` until the entrance runs (or is skipped). */
export function initialIntroSpot(entranceSeen: boolean): "intro.hide" | null {
  return entranceSeen ? null : "intro.hide";
}

export function readEntranceSeen(get: (key: string) => string | null): boolean {
  return get(INTRO_ENTRANCE_KEY) === "1";
}

export interface EntranceGate {
  entranceSeen: boolean;
  loaded: boolean;
  moving: boolean;
  selected: string | null;
  introStarted: boolean;
}

/**
 * True when the entrance should be scheduled: the room has opened (the camera has stopped
 * moving), nothing is selected, and it has not already started or been seen this session.
 */
export function shouldRunEntrance(c: EntranceGate): boolean {
  if (c.introStarted || !c.loaded || c.moving || c.selected !== null) return false;
  return !c.entranceSeen;
}

/** Keep the greeting root this far from the overview camera along the home→camera ray (metres). */
export const INTRO_GREET_MIN_CAMERA_GAP = 0.42;
/** Reduced motion: match this fraction of the normal close-up apparent size. */
export const INTRO_GREET_SIZE_REDUCED = 0.78;

const tmpHome = new Vector3();
const tmpRay = new Vector3();
const probe = new Vector3();

/** Apparent on-screen radius (px) using the same formula as `CorverdeAnimator.writeDom`. */
export function corverdeApparentRadiusPx(
  bodyCenter: Vector3,
  scale: number,
  camera: PerspectiveCamera,
  viewportHeight: number,
): number {
  const camFwd = new Vector3();
  camera.getWorldDirection(camFwd);
  const depth = bodyCenter.clone().sub(camera.position).dot(camFwd);
  if (depth <= 1e-4) return 0;
  const halfH = depth * Math.tan(MathUtils.degToRad(camera.fov / 2));
  return ((BODY.width / 2) * scale * viewportHeight) / (2 * halfH);
}

/** Reference A: apparent radius after the click-to-focus camera settles on home. */
export function closeUpReferenceRadiusPx(width: number, height: number, homeScale?: number): number {
  const hs = SPOTS.home;
  const scale = homeScale ?? (hs.kind === "world" ? hs.scale : 1.15);
  const homeSpot = SPOTS.home;
  if (homeSpot.kind !== "world") throw new Error("expected world home");
  const view = corverdeViewForSpot("home", width, height);
  const pose = resolvePose(view, width, height, "companion");
  const cam = perspectiveCameraFromPose(pose, width, height);
  tmpHome.set(...HOME_WALL_POSITION);
  return corverdeApparentRadiusPx(tmpHome, scale, cam, height);
}

/**
 * World position for `intro.greet`: march from home toward the overview camera until the
 * figure's apparent size matches the click-to-focus close-up (overview camera stays put).
 */
export function introGreetWorldPosition(
  width: number,
  height: number,
  reducedMotion: boolean,
  overviewCamera: PerspectiveCamera,
  out: Vector3 = probe,
): Vector3 {
  const homeSpot = SPOTS.home;
  const greetSpot = SPOTS["intro.greet"];
  if (homeSpot.kind !== "world" || greetSpot.kind !== "world") throw new Error("expected world spots");

  overviewCamera.updateMatrixWorld();
  tmpHome.set(...HOME_WALL_POSITION);
  const targetR = closeUpReferenceRadiusPx(width, height, homeSpot.scale) * (reducedMotion ? INTRO_GREET_SIZE_REDUCED : 1);
  const greetScale = greetSpot.scale;

  tmpRay.copy(overviewCamera.position).sub(tmpHome);
  const span = tmpRay.length();
  if (span <= INTRO_GREET_MIN_CAMERA_GAP) return out.copy(tmpHome);
  tmpRay.multiplyScalar(1 / span);
  const maxStep = span - INTRO_GREET_MIN_CAMERA_GAP;

  const radiusAt = (step: number) => {
    out.copy(tmpHome).addScaledVector(tmpRay, step);
    return corverdeApparentRadiusPx(out, greetScale, overviewCamera, height);
  };

  if (radiusAt(0) >= targetR) return out.copy(tmpHome);
  if (radiusAt(maxStep) < targetR) return out.copy(tmpHome).addScaledVector(tmpRay, maxStep);

  let lo = 0;
  let hi = maxStep;
  for (let i = 0; i < 32; i++) {
    const mid = (lo + hi) * 0.5;
    if (radiusAt(mid) < targetR) lo = mid;
    else hi = mid;
  }
  return out.copy(tmpHome).addScaledVector(tmpRay, hi);
}

/** Pause after the camera settles, then the peek. */
export const ENTRANCE_ANTICIPATION_MS = 1300;
export const ENTRANCE_ANTICIPATION_REDUCED_MS = 700;
export const ENTRANCE_LANDING_GAP_MS = 150;
export const ENTRANCE_LANDING_WAIT_MS = 4000;
export const ENTRANCE_REDUCED_REVEAL_MS = 800;

/** Hold after the greeting line appears, before Corverde steps aside. */
export const ENTRANCE_DIALOGUE_HOLD_MS = 2800;
export const ENTRANCE_DIALOGUE_HOLD_REDUCED_MS = 2200;

/** Time on the rightward nudge before flying home. */
export const ENTRANCE_NUDGE_HOLD_MS = 420;
export const ENTRANCE_NUDGE_HOLD_REDUCED_MS = 320;

/** Conservative flight duration caps (animator flights are variable). */
export const ENTRANCE_APPROACH_WAIT_MS = 3200;
export const ENTRANCE_APPROACH_WAIT_REDUCED_MS = 1600;
export const ENTRANCE_RETURN_WAIT_MS = 1800;
export const ENTRANCE_RETURN_WAIT_REDUCED_MS = 900;

export interface EntranceSchedule {
  anticipationMs: number;
  dialogueHoldMs: number;
  nudgeHoldMs: number;
  approachWaitMs: number;
  returnWaitMs: number;
  /** @deprecated use `anticipationMs` — kept for a single test assertion */
  popAt: number;
  /** @deprecated legacy single-pop flow */
  speakAt: number;
  /** @deprecated legacy single-pop flow */
  doneAt: number;
}

export function entranceSchedule(reducedMotion: boolean): EntranceSchedule {
  const anticipationMs = reducedMotion ? ENTRANCE_ANTICIPATION_REDUCED_MS : ENTRANCE_ANTICIPATION_MS;
  const emerge = reducedMotion ? ENTRANCE_REDUCED_REVEAL_MS : GESTURE_TIME.popIn * 1000;
  const speakAt =
    anticipationMs + emerge + ENTRANCE_APPROACH_WAIT_MS + ENTRANCE_LANDING_GAP_MS;
  return {
    anticipationMs,
    dialogueHoldMs: reducedMotion ? ENTRANCE_DIALOGUE_HOLD_REDUCED_MS : ENTRANCE_DIALOGUE_HOLD_MS,
    nudgeHoldMs: reducedMotion ? ENTRANCE_NUDGE_HOLD_REDUCED_MS : ENTRANCE_NUDGE_HOLD_MS,
    approachWaitMs: reducedMotion ? ENTRANCE_APPROACH_WAIT_REDUCED_MS : ENTRANCE_APPROACH_WAIT_MS,
    returnWaitMs: reducedMotion ? ENTRANCE_RETURN_WAIT_REDUCED_MS : ENTRANCE_RETURN_WAIT_MS,
    popAt: anticipationMs,
    speakAt,
    doneAt: speakAt,
  };
}

export function introPhaseActive(phase: IntroPhase | null): phase is IntroPhase {
  return phase !== null && phase !== "idle";
}