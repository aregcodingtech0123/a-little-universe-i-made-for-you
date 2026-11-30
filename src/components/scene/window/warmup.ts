import type { Object3D } from "three";

/**
 * Frames during which an exterior layer that normally starts hidden is drawn at zero
 * opacity. three.js compiles shaders only for visible objects, so without this the
 * first switch to Rainy Night or Golden Sunset stalls while their programs compile.
 * A zero-opacity draw leaves every pixel unchanged (normal and additive blending).
 */
export const WARMUP_FRAMES = 2;

/** Call first in a layer's frame loop; returns true while warming up (skip the rest). */
export function warmUp(counter: { current: number }, object: Object3D | null, material: { opacity: number } | null) {
  if (counter.current <= 0) return false;
  counter.current--;
  if (object) object.visible = true;
  if (material) material.opacity = 0;
  return true;
}
