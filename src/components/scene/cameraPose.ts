import { MathUtils, Vector2, Vector3 } from "three";
import { celestialDomePanelInset } from "@/lib/celestialDomeLayout";
import type { CameraView } from "@/lib/hotspots";
import { HOME_VIEW } from "@/lib/hotspots";
import { isPhonePortrait } from "@/lib/viewportTier";
import { resolveHomePhonePortraitBridged } from "@/lib/hitVolumes/homePhonePortraitBridge";
import { CAMERA_BOUNDS } from "./room/dimensions";

export const CAMERA_DISTANCE_FLOOR = 0.3;

export interface Pose {
  position: Vector3;
  target: Vector3;
  fov: number;
  /**
   * Off-axis shift as a fraction of the screen (x: subject moves left, y: up).
   * Shifting the projection instead of turning the camera keeps the composed
   * orientation intact while the subject makes room for the UI.
   */
  shift: Vector2;
}

const LANDSCAPE_FOV = 40;
const PORTRAIT_FOV = 55;
/** Aspect ratio at and below which a view is fully in its portrait composition. */
const FULL_PORTRAIT_ASPECT = 0.6;

/** Phones this high or less may use a view's `portrait.short` overrides. Keep in sync with Overlay.module.css. */
const SHORT_PHONE_HEIGHT = 600;

/** Portrait home overview: reserve less chrome on shorter phones so the room gains vertical space. */
function overviewInsets(height: number): { top: number; bottom: number } {
  if (height <= SHORT_PHONE_HEIGHT) return { top: 48, bottom: 128 };
  // 601–700: tighter top only; nav chips still need the full 160px bottom reserve.
  if (height <= 700) return { top: 52, bottom: 160 };
  return { top: 56, bottom: 160 };
}

/**
 * Screen areas covered by UI, in px. Keep in sync with Overlay.module.css.
 * `sheetHeight`: a view's own sheet height on short phones, instead of 40% of the screen.
 */
export type FocusInsets = boolean | "companion" | "dome" | "screen";

type InsetBox = { top: number; right: number; bottom: number; left?: number };

export function uiInsets(width: number, height: number, focused: FocusInsets, sheetHeight?: number): InsetBox {
  // Corverde close-up: no side panel or sheet, only the title and Back control above.
  if (focused === "companion") return height >= width ? { top: 116, right: 0, bottom: 56 } : { top: 0, right: 0, bottom: 0 };
  // The computer: the DOM window lies over the monitor's glass, so there is no side panel or sheet.
  // Portrait keeps clear of the title and the Back control above.
  if (focused === "screen") return height >= width ? { top: 116, right: 0, bottom: 20 } : { top: 0, right: 0, bottom: 0 };
  if (focused === "dome") {
    if (height >= width) {
      const sheet = Math.min(height * 0.36, 260);
      return { top: 96, right: 0, bottom: sheet + 20, left: 0 };
    }
    const left = celestialDomePanelInset(width, height);
    return { top: 28, right: 16, bottom: 28, left };
  }
  if (height >= width) {
    const sheet = sheetHeight ?? Math.min(height * 0.4, 270);
    if (focused) return { top: 116, right: 0, bottom: sheet + 16 };
    const { top, bottom } = overviewInsets(height);
    return { top, right: 0, bottom };
  }
  return { top: 0, right: focused ? Math.min(360, width * 0.38) + 24 : 0, bottom: 0 };
}

/**
 * Largest distance along `dir` that keeps the camera inside the room. Views that
 * end up beyond the open front (the diorama home view) are unrestricted.
 */
export function clampCameraDistance(subject: Vector3, dir: Vector3, distance: number): number {
  const b = CAMERA_BOUNDS;
  if (subject.z + dir.z * distance > b.frontZ) return distance;
  let d = distance;
  const limit = (start: number, step: number, min: number, max: number) => {
    if (step > 1e-6) d = Math.min(d, (max - start) / step);
    if (step < -1e-6) d = Math.min(d, (min - start) / step);
  };
  limit(subject.y, dir.y, b.minY, b.maxY);
  limit(subject.x, dir.x, -b.maxAbsX, b.maxAbsX);
  limit(subject.z, dir.z, b.minZ, Infinity);
  return Math.max(CAMERA_DISTANCE_FLOOR, d);
}

export type HomeFramingScalars = {
  readonly target: Vector3;
  readonly dir: Vector3;
  readonly fov: number;
  readonly shift: Vector2;
  readonly tanHalf: number;
  readonly freeW: number;
  readonly freeH: number;
  readonly aspect: number;
  readonly fitWidth: number;
  readonly fitHeight: number;
};

/** Shared home/overview framing numbers (legacy path). */
export function homeFramingScalars(
  width: number,
  height: number,
  focused: FocusInsets,
  view: CameraView = HOME_VIEW,
): HomeFramingScalars {
  const aspect = width / Math.max(height, 1);
  const tall = MathUtils.clamp((1 - aspect) / (1 - FULL_PORTRAIT_ASPECT), 0, 1);
  const short = height >= width && height <= SHORT_PHONE_HEIGHT ? view.portrait?.short : undefined;
  const v = height >= width
    ? { ...view, ...view.portrait, fitHeight: short?.fitHeight ?? view.portrait?.fitHeight ?? view.fitHeight }
    : view;
  const fov = MathUtils.lerp(LANDSCAPE_FOV, view.portrait?.fov ?? PORTRAIT_FOV, tall);
  const tanHalf = Math.tan(MathUtils.degToRad(fov / 2));
  const inset = uiInsets(width, height, focused, short?.sheetHeight);
  const left = inset.left ?? 0;
  const freeW = Math.max(0.3, 1 - (inset.right + left) / width);
  const freeH = Math.max(0.3, 1 - (inset.top + inset.bottom) / height);
  const target = new Vector3(...v.target);
  const dir = new Vector3(...v.direction).normalize();
  return {
    target,
    dir,
    fov,
    shift: new Vector2((inset.right - left) / width / 2, (inset.bottom - inset.top) / height / 2),
    tanHalf,
    freeW,
    freeH,
    aspect,
    fitWidth: v.fitWidth,
    fitHeight: v.fitHeight,
  };
}

/** Legacy `resolvePose` body (unchanged math) for non–phone-home paths and fallbacks. */
export function resolvePoseLegacy(view: CameraView, width: number, height: number, focused: FocusInsets): Pose {
  const f = homeFramingScalars(width, height, focused, view);
  const distance = clampCameraDistance(
    f.target,
    f.dir,
    Math.max(f.fitHeight / 2 / (f.tanHalf * f.freeH), f.fitWidth / 2 / (f.tanHalf * f.aspect * f.freeW)),
  );
  return {
    position: f.target.clone().addScaledVector(f.dir, distance),
    target: f.target,
    fov: f.fov,
    shift: f.shift.clone(),
  };
}

/** Resolve a declarative view into a concrete camera pose for this viewport. */
export function resolvePose(view: CameraView, width: number, height: number, focused: FocusInsets): Pose {
  if (view === HOME_VIEW && focused === false && isPhonePortrait(width, height)) {
    return resolveHomePhonePortraitBridged(width, height);
  }
  return resolvePoseLegacy(view, width, height, focused);
}

