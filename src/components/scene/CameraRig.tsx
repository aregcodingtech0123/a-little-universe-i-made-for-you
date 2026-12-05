"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useRef } from "react";
import { MathUtils, PerspectiveCamera, Vector2, Vector3 } from "three";
import type { SpotKey } from "@/lib/corverde/anchors";
import { closeUpDuration, corverdeViewForSpot } from "@/lib/corverde/closeUp";
import {
  celestialDomeCameraView,
  domeFocusDuration,
  rigDomeFocus,
  type DomeFocusPhase,
} from "@/lib/celestialDomeFocus";
import { HOME_VIEW, HOTSPOTS, type HotspotId } from "@/lib/hotspots";
import { isPhonePortrait } from "@/lib/viewportTier";
import { resolvePose, type Pose } from "./cameraPose";
import {
  applyHomePhoneExploration,
  clampHomeExploreOffsets,
  HOME_EXPLORE_ZERO,
  PHONE_HOME_EXPLORE,
  type HomeExploreOffsets,
} from "./homePhoneExploration";
import { getPhoneHomeSafeLookBounds } from "./homePhoneLookBounds";
import { CAMERA_BOUNDS } from "./room/dimensions";

interface Transition {
  from: Pose;
  to: Pose;
  /** Camera / look-at velocity when the move started (non-zero when interrupting one). */
  velocity: Vector3;
  targetVelocity: Vector3;
  lift: number;
  t: number;
  duration: number;
}

interface CameraRigProps {
  /** Where to be: an object, or null for the complete room. */
  destination: HotspotId | null;
  reducedMotion: boolean;
  /** Subtle pointer parallax while idle (desktop only). */
  parallax: boolean;
  /** Reports which destination was reached, so a stale arrival can be ignored. */
  onArrive: (destination: HotspotId | null) => void;
  /** The camera flies to Corverde's contextual close-up (navigation `destination` is preserved). */
  closeUp?: boolean;
  /** Which spot Corverde occupies when `closeUp` is true; drives the close-up target. */
  closeUpSpot?: SpotKey | null;
  /** Reports every finished move: `true` at Corverde, `false` anywhere else. */
  onSettle?: (closeUp: boolean) => void;
  domeFocusPhase?: DomeFocusPhase;
  onDomeFocusSettle?: (leg: "in" | "out") => void;
}

/** Heading while the camera is at, or flying to, Corverde. */
const CLOSE = "corverde";
const DOME = "celestial-dome";

/** Quintic ease: starts and ends with zero velocity and acceleration. */
const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
/** Quintic Hermite basis that carries an initial velocity and settles to rest. */
const carry = (t: number) => t - 6 * t ** 3 + 8 * t ** 4 - 3 * t ** 5;
/** Smooth 0 → 1 → 0 bump with zero slope at both ends. */
const arc = (t: number) => 16 * t * t * (1 - t) * (1 - t);

const worldUp = new Vector3(0, 1, 0);
const tmpRight = new Vector3();
const tmpUp = new Vector3();
const tmpFwd = new Vector3();
const prevPosition = new Vector3();
const prevTarget = new Vector3();

const clonePose = (p: Pose): Pose => ({
  position: p.position.clone(),
  target: p.target.clone(),
  fov: p.fov,
  shift: p.shift.clone(),
});

/**
 * Owns the camera completely. Desktop/tablet use authored transitions only; phone portrait
 * home adds fixed-position look-around while resting on the overview (Task 4.1.2).
 */
export function CameraRig({
  destination,
  reducedMotion,
  parallax,
  onArrive,
  closeUp = false,
  closeUpSpot = null,
  onSettle,
  domeFocusPhase = "off",
  onDomeFocusSettle,
}: CameraRigProps) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const { width, height } = useThree((s) => s.size);
  const gl = useThree((s) => s.gl);

  const pose = useRef<Pose | null>(null);
  const transition = useRef<Transition | null>(null);
  const velocity = useRef(new Vector3());
  const targetVelocity = useRef(new Vector3());
  const parallaxOffset = useRef(new Vector2());
  const onArriveRef = useRef(onArrive);
  const onSettleRef = useRef(onSettle);
  /** Destination of the current (or last) move; undefined before the intro. */
  const heading = useRef<HotspotId | null | typeof CLOSE | typeof DOME | undefined>(undefined);
  /** Persisted touch exploration on phone home (Task 4.1.2). */
  const exploreOffsets = useRef<HomeExploreOffsets>({ ...HOME_EXPLORE_ZERO });
  const pointerDrag = useRef<{
    id: number;
    x0: number;
    y0: number;
    start: HomeExploreOffsets;
    active: boolean;
  } | null>(null);
  const sizeRef = useRef({ width, height });
  const closeUpRef = useRef(closeUp);
  const closeUpSpotRef = useRef(closeUpSpot);
  const domePhaseRef = useRef(domeFocusPhase);
  const onDomeFocusSettleRef = useRef(onDomeFocusSettle);

  useLayoutEffect(() => {
    onArriveRef.current = onArrive;
    onSettleRef.current = onSettle;
    onDomeFocusSettleRef.current = onDomeFocusSettle;
    sizeRef.current = { width, height };
    closeUpRef.current = closeUp;
    closeUpSpotRef.current = closeUpSpot;
    domePhaseRef.current = domeFocusPhase;
  });

  const homePoseWithExplore = (w: number, h: number) =>
    applyHomePhoneExploration(resolvePose(HOME_VIEW, w, h, false), exploreOffsets.current, w, h);

  /** A move has finished: navigation hears about destinations only, Corverde's flights have their own report. */
  const settled = (at: HotspotId | null | typeof CLOSE | typeof DOME | undefined) => {
    if (at === CLOSE) onSettleRef.current?.(true);
    else if (at === DOME) onDomeFocusSettleRef.current?.("in");
    else {
      if (domePhaseRef.current === "leaving") onDomeFocusSettleRef.current?.("out");
      else onArriveRef.current(at ?? null);
      onSettleRef.current?.(false);
    }
  };

  useEffect(() => {
    // Close-up flies from wherever the camera is (overview or a hotspot), until the session ends.
    const atCorverde = closeUp;
    const atDome = rigDomeFocus(domeFocusPhase);
    const view = atCorverde
      ? corverdeViewForSpot(closeUpSpotRef.current ?? "home", width, height)
      : atDome
        ? celestialDomeCameraView()
        : destination
          ? HOTSPOTS[destination].view
          : HOME_VIEW;
    const toRaw = resolvePose(
      view,
      width,
      height,
      atCorverde ? "companion" : atDome ? "dome" : destination === "computer" ? "screen" : destination !== null,
    );
    const key = atCorverde ? CLOSE : atDome ? DOME : destination;
    const to = key === null ? homePoseWithExplore(width, height) : toRaw;
    const previous = heading.current;
    const changed = previous !== key;
    heading.current = key;
    if (changed && key !== null && key !== DOME) {
      exploreOffsets.current = { ...HOME_EXPLORE_ZERO };
    }

    if (reducedMotion) {
      pose.current = clonePose(to);
      transition.current = null;
      velocity.current.set(0, 0, 0);
      targetVelocity.current.set(0, 0, 0);
      settled(key);
      return;
    }

    // Resize / rotation while resting: keep the framing, no animation needed.
    if (!changed && !transition.current) {
      pose.current = clonePose(to);
      return;
    }

    if (!pose.current) {
      // First mount: a slow push-in from slightly further back.
      pose.current = clonePose(to);
      pose.current.position.add(new Vector3(0.6, 0.9, 2.4));
      pose.current.target.y += 0.25;
      pose.current.fov += 4;
    }

    // Always start from the live pose *and* velocity: interrupting a move (Back,
    // rotation) bends its path instead of stopping it dead.
    const from = clonePose(pose.current);
    const distance = from.position.distanceTo(to.position);
    const highest = Math.max(from.position.y, to.position.y);
    const legIn = atCorverde || (atDome && domeFocusPhase === "entering");
    const legOut = previous === CLOSE || previous === DOME || (domeFocusPhase === "leaving" && !atDome);
    transition.current = {
      from,
      to,
      velocity: velocity.current.clone(),
      targetVelocity: targetVelocity.current.clone(),
      // A gentle crane-like arc that never reaches the ceiling.
      lift: MathUtils.clamp(CAMERA_BOUNDS.maxY - highest, 0, Math.min(0.3, distance * 0.06)),
      t: 0,
      duration: atCorverde
        ? closeUpDuration(distance, legIn ? "in" : "out")
        : atDome
          ? domeFocusDuration(distance, legIn ? "in" : "out")
          : previous === CLOSE || previous === DOME
            ? closeUpDuration(distance, "out")
            : MathUtils.clamp(1.3 + distance * 0.16, 1.4, 2.4),
    };
  }, [destination, closeUp, domeFocusPhase, reducedMotion, width, height]);

  /** Phone portrait home: fixed-position yaw/pitch look on the canvas. */
  useEffect(() => {
    const el = gl.domElement;
    const { tapDragThresholdPx, yawPerPx, pitchPerPx } = PHONE_HOME_EXPLORE;
    const thresholdSq = tapDragThresholdPx * tapDragThresholdPx;

    const touchExploreAllowed = () => {
      const { width, height } = sizeRef.current;
      return (
        heading.current === null &&
        !closeUpRef.current &&
        !rigDomeFocus(domePhaseRef.current) &&
        !transition.current &&
        isPhonePortrait(width, height)
      );
    };

    const syncExplorePose = () => {
      if (!touchExploreAllowed() || !pose.current) return;
      const { width, height } = sizeRef.current;
      const next = homePoseWithExplore(width, height);
      pose.current.position.copy(next.position);
      pose.current.target.copy(next.target);
      pose.current.fov = next.fov;
      pose.current.shift.copy(next.shift);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      if (!el.contains(e.target as Node)) return;
      if (!touchExploreAllowed()) return;
      pointerDrag.current = {
        id: e.pointerId,
        x0: e.clientX,
        y0: e.clientY,
        start: { ...exploreOffsets.current },
        active: false,
      };
    };

    const onPointerMove = (e: PointerEvent) => {
      const drag = pointerDrag.current;
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x0;
      const dy = e.clientY - drag.y0;
      if (!drag.active) {
        if (dx * dx + dy * dy < thresholdSq) return;
        drag.active = true;
        el.setPointerCapture(e.pointerId);
        el.style.touchAction = "none";
      }
      e.preventDefault();
      const s = drag.start;
      const { width, height } = sizeRef.current;
      exploreOffsets.current = clampHomeExploreOffsets(
        {
          yaw: s.yaw - dx * yawPerPx,
          pitch: s.pitch - dy * pitchPerPx,
        },
        width,
        height,
      );
      syncExplorePose();
    };

    const endDrag = (e: PointerEvent) => {
      const drag = pointerDrag.current;
      if (!drag || e.pointerId !== drag.id) return;
      if (drag.active) {
        try {
          el.releasePointerCapture(e.pointerId);
        } catch {
          /* released by browser */
        }
        el.style.touchAction = "";
      }
      pointerDrag.current = null;
    };

    el.addEventListener("pointerdown", onPointerDown);
    el.addEventListener("pointermove", onPointerMove, { passive: false });
    el.addEventListener("pointerup", endDrag);
    el.addEventListener("pointercancel", endDrag);
    return () => {
      el.removeEventListener("pointerdown", onPointerDown);
      el.removeEventListener("pointermove", onPointerMove);
      el.removeEventListener("pointerup", endDrag);
      el.removeEventListener("pointercancel", endDrag);
      el.style.touchAction = "";
    };
  }, [gl]);

  /** Dev-only: `window.__phoneHomeLook.setLook(yaw,pitch)` for QA screenshots. */
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    const win = window as Window & {
      __phoneHomeLook?: {
        setLook: (yaw: number, pitch: number) => void;
        getLook: () => HomeExploreOffsets;
        getBounds: () => {
          yawMax: number;
          yawMin: number;
          pitchMax: number;
          pitchMin: number;
        };
        getFixedPosition: () => number[] | null;
      };
    };
    win.__phoneHomeLook = {
      setLook: (yaw, pitch) => {
        if (heading.current !== null || closeUpRef.current || rigDomeFocus(domePhaseRef.current) || transition.current)
          return;
        const { width, height } = sizeRef.current;
        if (!isPhonePortrait(width, height)) return;
        exploreOffsets.current = clampHomeExploreOffsets({ yaw, pitch }, width, height);
        if (!pose.current) return;
        const next = homePoseWithExplore(width, height);
        pose.current.position.copy(next.position);
        pose.current.target.copy(next.target);
        pose.current.fov = next.fov;
        pose.current.shift.copy(next.shift);
      },
      getLook: () => ({ ...exploreOffsets.current }),
      getBounds: () => {
        const { width: w, height: h } = sizeRef.current;
        return getPhoneHomeSafeLookBounds(w, h);
      },
      getFixedPosition: () => pose.current?.position.toArray() ?? null,
    };
    return () => {
      delete win.__phoneHomeLook;
    };
  }, []);

  useFrame((state, rawDelta) => {
    const current = pose.current;
    if (!current) return;
    // Cap long frames (tab switches) without slowing the move on low-FPS devices.
    const delta = Math.min(rawDelta, 0.1);

    const tr = transition.current;
    if (tr && delta > 0) {
      prevPosition.copy(current.position);
      prevTarget.copy(current.target);

      tr.t = Math.min(1, tr.t + delta / tr.duration);
      const e = ease(tr.t);
      const c = carry(tr.t) * tr.duration;
      current.position.lerpVectors(tr.from.position, tr.to.position, e).addScaledVector(tr.velocity, c);
      current.position.y += tr.lift * arc(tr.t);
      current.target.lerpVectors(tr.from.target, tr.to.target, e).addScaledVector(tr.targetVelocity, c);
      current.fov = MathUtils.lerp(tr.from.fov, tr.to.fov, e);
      current.shift.lerpVectors(tr.from.shift, tr.to.shift, e);

      velocity.current.subVectors(current.position, prevPosition).divideScalar(delta);
      targetVelocity.current.subVectors(current.target, prevTarget).divideScalar(delta);

      if (tr.t >= 1) {
        transition.current = null;
        velocity.current.set(0, 0, 0);
        targetVelocity.current.set(0, 0, 0);
        settled(heading.current);
      }
    }

    // Pointer parallax: tiny, damped, only while resting, and scaled down in
    // close-ups so nearby objects do not swim.
    const rest = parallax && !reducedMotion && !transition.current;
    const p = parallaxOffset.current;
    p.x = MathUtils.damp(p.x, rest ? state.pointer.x : 0, 2.5, delta);
    p.y = MathUtils.damp(p.y, rest ? state.pointer.y : 0, 2.5, delta);

    tmpFwd.subVectors(current.target, current.position);
    const amount = Math.min(1, tmpFwd.length() / 5);
    tmpFwd.normalize();
    tmpRight.crossVectors(tmpFwd, worldUp).normalize();
    tmpUp.crossVectors(tmpRight, tmpFwd).normalize();

    camera.position
      .copy(current.position)
      .addScaledVector(tmpRight, p.x * 0.09 * amount)
      .addScaledVector(tmpUp, p.y * 0.05 * amount);
    camera.lookAt(current.target);
    camera.fov = current.fov;
    // Also updates the projection matrix.
    camera.setViewOffset(width, height, current.shift.x * width, current.shift.y * height, width, height);
  });

  return null;
}
