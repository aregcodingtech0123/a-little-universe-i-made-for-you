import { useThree } from "@react-three/fiber";
import { useRef } from "react";
import { MathUtils } from "three";
import type { DrawerStage } from "@/lib/navigation";

/** What the drawer's scene is told about, and reports back on. */
export interface DrawerInteraction {
  /** The camera is at rest at the drawer and the scene is settled: objects may be selected. */
  enabled: boolean;
  /** The level asked for, and the level the scene has reached (see `DrawerStage`). */
  stage: DrawerStage;
  settled: DrawerStage;
  /** One level up: open the drawer, take out the envelope, break the seal. */
  onUp: () => void;
  onSettled: (stage: DrawerStage) => void;
}

/** The two things that move, each 0 → 1. Read by the envelope; written only by the controller. */
export interface DrawerProgress {
  /** 0 drawer shut, 1 drawer slid out. */
  slide: number;
  /** 0 envelope in the drawer, ENVELOPE_HOLD held sealed in front of the reader, 1 note unfolded. */
  env: number;
}

/** Where the envelope's timeline rests when it is held, sealed, in front of the reader. */
export const ENVELOPE_HOLD = 0.42;

/** Each level's resting values: [slide, env]. */
const TARGETS: Record<DrawerStage, readonly [number, number]> = {
  0: [0, 0],
  1: [1, 0],
  2: [1, ENVELOPE_HOLD],
  3: [1, 1],
};

const SLIDE_SECONDS = 1.0;
const ENVELOPE_SECONDS = 2.8;
/** Going back is a little quicker than going forward. */
const BACK_SPEED = 1.3;

interface Axis {
  p: number;
  v: number;
}

/**
 * Move `a` towards `target` with a damped speed (smooth start), landing exactly on it with
 * no overshoot. Every sub-animation of the envelope has zero slope where this stops, so the
 * landing is invisible. `animate = false` jumps.
 */
function approach(a: Axis, target: number, seconds: number, delta: number, animate: boolean) {
  const gap = target - a.p;
  if (!animate || Math.abs(gap) < 1e-4) {
    a.p = target;
    a.v = 0;
    return;
  }
  const speed = (gap > 0 ? 1 : -BACK_SPEED) / seconds;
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
 * The one owner of the drawer's motion. A single call per frame (from the nightstand) moves
 * the drawer and the envelope's timeline together towards the level asked for, and reports
 * `onSettled(stage)` once, when both have arrived. Nothing else writes these values, so the
 * drawer and the envelope can never compete.
 */
export function useDrawerController(drawer: DrawerInteraction, animate: boolean) {
  const gl = useThree((s) => s.gl);
  const progress = useRef<DrawerProgress>({ slide: 0, env: 0 });
  const slide = useRef<Axis>({ p: 0, v: 0 });
  const env = useRef<Axis>({ p: 0, v: 0 });
  const reported = useRef<DrawerStage>(0);

  const step = (rawDelta: number) => {
    const delta = Math.min(rawDelta, 0.1);
    const [slideTo, envTo] = TARGETS[drawer.stage];
    const before = slide.current.p + env.current.p;

    approach(slide.current, slideTo, SLIDE_SECONDS, delta, animate);
    approach(env.current, envTo, ENVELOPE_SECONDS, delta, animate);
    progress.current.slide = slide.current.p;
    progress.current.env = env.current.p;

    const changed = slide.current.p + env.current.p !== before;
    if (changed) gl.shadowMap.needsUpdate = true; // shadows are otherwise frozen

    // Tell the state machine once per level, when everything has landed.
    if (drawer.settled !== drawer.stage && reported.current !== drawer.stage) {
      if (slide.current.p === slideTo && env.current.p === envTo) {
        reported.current = drawer.stage;
        drawer.onSettled(drawer.stage);
      }
    } else if (drawer.settled === drawer.stage) {
      reported.current = drawer.stage;
    }
    return changed;
  };

  return { progress, step };
}
