import { useThree } from "@react-three/fiber";
import { useRef } from "react";
import { Color, MathUtils, MeshStandardMaterial, Object3D, PerspectiveCamera, Quaternion, Vector3 } from "three";
import type { CelestialDomeMessageId } from "@/lib/celestialDomeMessage";
import type { DomeFocusPhase } from "@/lib/celestialDomeFocus";
import type { DeskItemId } from "@/lib/deskItems";
import type { Rect } from "@/lib/readerLayout";

/** Everything the desk scene needs to know about, and report back on, its items. */
export interface DeskInteraction {
  /** The camera is at rest at the desk and nothing readable is open. */
  enabled: boolean;
  item: DeskItemId | null;
  closing: DeskItemId | null;
  hovered: DeskItemId | null;
  onOpen: (id: DeskItemId) => void;
  onHover: (id: DeskItemId | null) => void;
  onRevealed: (id: DeskItemId) => void;
  onSettled: (id: DeskItemId) => void;
}

export interface DeskItemProps {
  desk: DeskInteraction;
  animate: boolean;
}

/** The celestial glass dome on the writing desk. */
export interface DomeInteraction {
  enabled: boolean;
  focusPhase: DomeFocusPhase;
  message: CelestialDomeMessageId | null;
  messageClosing: CelestialDomeMessageId | null;
  hovered: boolean;
  onFocus: () => void;
  onHover: (hovered: boolean) => void;
}

/** Long enough that a double press on Back cannot also leave the desk. */
const MIN_CLOSE_TIME = 0.45;

export const smooth = (p: number, a: number, b: number) => MathUtils.smootherstep(p, a, b);

/**
 * Drives one item's timeline (0 = resting on the desk, 1 = fully open). Opening
 * can be reversed at any moment: the speed changes sign smoothly instead of jumping.
 * Call the returned function once per frame.
 */
export function useItemProgress(id: DeskItemId, desk: DeskInteraction, animate: boolean, duration: number) {
  const gl = useThree((s) => s.gl);
  const s = useRef({ p: 0, v: 0, lift: 0, closingFor: 0 });

  return (rawDelta: number) => {
    const st = s.current;
    const delta = Math.min(rawDelta, 0.1);
    const open = desk.item === id;
    const before = st.p;
    const liftBefore = st.lift;

    if (animate) {
      st.v = MathUtils.damp(st.v, open ? 1 / duration : -1.5 / duration, 8, delta);
      st.p = MathUtils.clamp(st.p + st.v * delta, 0, 1);
      if (st.p === 0 || st.p === 1) st.v = 0;
      const hover = desk.hovered === id && desk.enabled && !open ? 1 : 0;
      st.lift = MathUtils.damp(st.lift, hover, 10, delta);
      if (Math.abs(st.lift - hover) < 0.002) st.lift = hover;
    } else {
      st.p = open ? 1 : 0;
      st.v = 0;
      st.lift = 0;
    }

    if (open && st.p > 0.97) desk.onRevealed(id);

    if (desk.closing === id) {
      st.closingFor += delta;
      if (st.closingFor >= MIN_CLOSE_TIME && st.p < 0.35) desk.onSettled(id);
    } else {
      st.closingFor = 0;
    }

    const changed = st.p !== before || st.lift !== liftBefore;
    if (changed) gl.shadowMap.needsUpdate = true; // shadows are otherwise frozen
    return { p: st.p, lift: st.lift, open, changed };
  };
}

const ray = new Vector3();
const fwd = new Vector3();
const parentQuat = new Quaternion();

/**
 * Local position / rotation / scale (per axis) that makes a `w` × `h` metre,
 * +z-facing object cover `rect` on screen, `depth` metres in front of the camera.
 */
export function poseForRect(
  object: Object3D,
  camera: PerspectiveCamera,
  size: { width: number; height: number },
  rect: Rect,
  w: number,
  h: number,
  depth: number,
  out: { position: Vector3; quaternion: Quaternion; scale: Vector3 },
) {
  camera.updateMatrixWorld();
  const nx = ((rect.x + rect.width / 2) / size.width) * 2 - 1;
  const ny = 1 - ((rect.y + rect.height / 2) / size.height) * 2;
  ray.set(nx, ny, 0.5).unproject(camera).sub(camera.position);
  camera.getWorldDirection(fwd);
  out.position.copy(camera.position).addScaledVector(ray, depth / ray.dot(fwd));
  const perPx = (2 * depth * Math.tan(MathUtils.degToRad(camera.fov / 2))) / size.height;
  out.scale.set((rect.width * perPx) / w, (rect.height * perPx) / h, 1);
  out.quaternion.copy(camera.quaternion);
  if (object.parent) {
    object.parent.worldToLocal(out.position);
    object.parent.getWorldQuaternion(parentQuat).invert();
    out.quaternion.premultiply(parentQuat);
  }
}

export const READING_DEPTH = 0.75;

const WHITE = new Color("#ffffff");
/** Chosen so that, after tone mapping, paper matches the HTML page colour. */
const PAGE_LIGHT = new Color().setRGB(0.86, 0.71, 0.51);

/**
 * Fade a paper material from lit by the room (0) to evenly lit (1), so a page held
 * near the pendant lamp stays readable and matches the HTML page it turns into.
 */
export function setEvenLight(
  material: MeshStandardMaterial | null,
  k: number,
  lit: Color = WHITE,
  even: Color = PAGE_LIGHT,
) {
  if (!material) return;
  material.color.copy(lit).multiplyScalar(1 - k);
  material.emissive.copy(even).multiplyScalar(k);
}
