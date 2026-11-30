import { useThree } from "@react-three/fiber";
import { useRef } from "react";
import { MathUtils } from "three";
import type { PhotoStage } from "@/lib/navigation";
import type { PhotoId } from "@/lib/photoWall";

/** What the wall's scene is told about, and reports back on. */
export interface PhotoInteraction {
  /** The camera is at rest at the wall and no step is running: photographs may be chosen. */
  enabled: boolean;
  /** The photograph taken off the wall (kept while it flies back), if any. */
  id: PhotoId | null;
  /** The level asked for, and the level the scene has reached (see `PhotoStage`). */
  stage: PhotoStage;
  settled: PhotoStage;
  onOpen: (id: PhotoId) => void;
  onSettled: (stage: PhotoStage) => void;
}

/** The two things that move, each 0 → 1, for the one photograph that is out. */
export interface PhotoProgress {
  /** 0 on the wall, 1 held in front of the viewer. */
  focus: number;
  /** 0 picture showing, 1 note showing. */
  flip: number;
}

/** Each level's resting values: [focus, flip]. */
const TARGETS: Record<PhotoStage, readonly [number, number]> = {
  0: [0, 0],
  1: [1, 0],
  2: [1, 1],
};

const FOCUS_IN_SECONDS = 1.5;
const FOCUS_OUT_SECONDS = 1.2;
const FLIP_SECONDS = 0.9;

interface Axis {
  p: number;
  v: number;
}

/**
 * Move `a` towards `target` with a damped speed (a smooth start), landing exactly on it with no
 * overshoot. The pose maths has zero slope where this stops, so the landing is invisible.
 * `animate = false` jumps.
 */
function approach(a: Axis, target: number, secondsUp: number, secondsDown: number, delta: number, animate: boolean) {
  const gap = target - a.p;
  if (!animate || Math.abs(gap) < 1e-4) {
    a.p = target;
    a.v = 0;
    return;
  }
  const speed = gap > 0 ? 1 / secondsUp : -1 / secondsDown;
  a.v = MathUtils.damp(a.v, speed, 8, delta);
  const next = a.p + a.v * delta;
  if ((gap > 0 && next >= target) || (gap < 0 && next <= target)) {
    a.p = target;
    a.v = 0;
  } else {
    a.p = next;
  }
}

/**
 * The one owner of the photographs' motion. `PhotoWall` calls `step` once per frame: it moves
 * `focus` and `flip` together towards the level asked for and reports `onSettled(stage)` once,
 * when both have landed. Nothing else writes these numbers.
 */
export function usePhotoController(photos: PhotoInteraction, animate: boolean) {
  const gl = useThree((s) => s.gl);
  const progress = useRef<PhotoProgress>({ focus: 0, flip: 0 });
  const focus = useRef<Axis>({ p: 0, v: 0 });
  const flip = useRef<Axis>({ p: 0, v: 0 });
  const reported = useRef<PhotoStage>(0);

  const step = (rawDelta: number) => {
    const delta = Math.min(rawDelta, 0.1);
    const [focusTo, flipTo] = TARGETS[photos.stage];
    const before = focus.current.p + flip.current.p;

    approach(focus.current, focusTo, FOCUS_IN_SECONDS, FOCUS_OUT_SECONDS, delta, animate);
    approach(flip.current, flipTo, FLIP_SECONDS, FLIP_SECONDS, delta, animate);
    progress.current.focus = focus.current.p;
    progress.current.flip = flip.current.p;

    const changed = focus.current.p + flip.current.p !== before;
    if (changed) gl.shadowMap.needsUpdate = true; // shadows are otherwise frozen

    // Tell the state machine once per level, when everything has landed.
    if (photos.settled !== photos.stage && reported.current !== photos.stage) {
      if (focus.current.p === focusTo && flip.current.p === flipTo) {
        reported.current = photos.stage;
        photos.onSettled(photos.stage);
      }
    } else if (photos.settled === photos.stage) {
      reported.current = photos.stage;
    }
    return changed;
  };

  return { progress, step };
}
