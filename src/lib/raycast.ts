import type { Object3D } from "three";

/** Excludes meshes from pointer raycasts (companion, decorative geometry). */
export const noRaycast = () => {};

export function stripRaycast(root: Object3D | null) {
  if (!root) return;
  root.traverse((o) => {
    o.raycast = noRaycast;
  });
}