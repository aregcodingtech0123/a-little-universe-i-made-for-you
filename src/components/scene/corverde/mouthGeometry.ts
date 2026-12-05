import {
  BufferGeometry,
  CatmullRomCurve3,
  MathUtils,
  TubeGeometry,
  Vector3,
} from "three";
import { crossSectionXZ, ringParamsAtYNorm } from "./bodyGeometry";

/** Vertical placement below the frozen eye line (`EYE_Y` ≈ 0.009 in scene space). */
export const MOUTH_Y = -0.003;

/** Half-width of the smile curve at expression scale 1 (metres). */
export const MOUTH_HALF_WIDTH = 0.0072;

const BODY_HALF_HEIGHT = 0.049;
const H_TOT = BODY_HALF_HEIGHT * 2;
/** Inset along +Z normal so the stroke sits in the jelly instead of floating. */
const SURFACE_Z_INSET = 0.00032;

function yNormFromY(y: number): number {
  return (y + BODY_HALF_HEIGHT) / H_TOT;
}

function frontSurfacePoint(x: number, y: number): Vector3 {
  const p = ringParamsAtYNorm(yNormFromY(y));
  const theta = Math.asin(MathUtils.clamp((x - p.cx) / p.halfX, -1, 1));
  const { x: px, z } = crossSectionXZ(theta, p);
  return new Vector3(px, y, z - SURFACE_Z_INSET);
}

/** Subtle upward curve at the mouth corners (metres). */
function smileY(x: number, arch: number): number {
  const t = x / MOUTH_HALF_WIDTH;
  return MOUTH_Y + arch * (t * t);
}

/**
 * Thin curved stroke hugging the front shell (unit scale ≈ gentle closed smile).
 */
export function buildSmileMouthGeometry(
  halfWidth = MOUTH_HALF_WIDTH,
  arch = 0.001,
): BufferGeometry {
  const steps = 22;
  const points: Vector3[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = (t - 0.5) * 2 * halfWidth;
    points.push(frontSurfacePoint(x, smileY(x, arch)));
  }
  const curve = new CatmullRomCurve3(points, false, "catmullrom", 0.35);
  const tube = new TubeGeometry(curve, 28, 0.0005, 6, false);
  return tube;
}

/** Small rounded opening for surprised / part-curious mouths. */
export function buildMouthOGeometry(radius = 0.002): BufferGeometry {
  const steps = 24;
  const points: Vector3[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const x = Math.cos(a) * radius;
    const y = MOUTH_Y + Math.sin(a) * radius * 0.92;
    points.push(frontSurfacePoint(x, y));
  }
  const curve = new CatmullRomCurve3(points, true, "catmullrom", 0.25);
  return new TubeGeometry(curve, 22, 0.00052, 6, true);
}