import { BufferAttribute, BufferGeometry, Color, MathUtils } from "three";

/** Keep in sync with `BODY` in `model.ts` (body-only builder; avoids circular imports). */
const BODY_WIDTH = 0.09;
const BODY_HALF_HEIGHT = 0.049;

/** Half-width unit (metres); `BODY.width = 2·W`. */
export const W = BODY_WIDTH / 2;
export const H_TOT = BODY_HALF_HEIGHT * 2;
export const EYE_Y = 0.009;
export const EYE_X = 0.019;
export const EYE_Y_NORM = (EYE_Y + BODY_HALF_HEIGHT) / H_TOT;

const COLORS = {
  emerald: new Color("#16865A"),
  emeraldDeep: new Color("#123C2D"),
  sage: new Color("#A3B99A"),
  highlight: new Color("#65C995"),
} as const;

/** Eye-shaping amplitude at the eye lock station (tuned for embed clearance). */
export const B_PEAK = 0.085;

const EPS = 0.002;
const N_Y_RINGS = 52;
export const N_THETA = 64;
const CLOSURE_RINGS = 10;
/** Exponent that clusters closure rings toward the pole (1 = uniform in height). */
const CLOSURE_SPACING = 2.2;

type Station = {
  yNorm: number;
  halfX: number;
  front: number;
  rear: number;
  cx: number;
  cz: number;
};

/** Extents as multiples of `W`; upper stations taper gradually for a rounded crown. */
const STATIONS: Station[] = [
  { yNorm: 0, halfX: 0.8, front: 0.48, rear: 0.5, cx: 0.01, cz: -0.02 },
  { yNorm: 0.06, halfX: 0.86, front: 0.54, rear: 0.55, cx: 0.01, cz: -0.012 },
  { yNorm: 0.16, halfX: 1, front: 0.67, rear: 0.62, cx: 0.01, cz: 0 },
  { yNorm: 0.32, halfX: 0.98, front: 0.72, rear: 0.72, cx: 0, cz: 0.01 },
  { yNorm: 0.44, halfX: 0.93, front: 0.84, rear: 0.93, cx: 0, cz: -0.03 },
  { yNorm: EYE_Y_NORM, halfX: 0.91, front: 0.844, rear: 0.58, cx: 0, cz: 0 },
  { yNorm: 0.74, halfX: 0.8, front: 0.7, rear: 0.4, cx: 0.02, cz: 0 },
  { yNorm: 0.8, halfX: 0.74, front: 0.63, rear: 0.36, cx: 0.015, cz: 0 },
  { yNorm: 0.85, halfX: 0.66, front: 0.555, rear: 0.3, cx: 0.012, cz: 0 },
  { yNorm: 0.9, halfX: 0.56, front: 0.48, rear: 0.23, cx: 0.01, cz: 0 },
  { yNorm: 0.94, halfX: 0.44, front: 0.4, rear: 0.16, cx: 0.01, cz: 0 },
  { yNorm: 0.97, halfX: 0.3, front: 0.28, rear: 0.1, cx: 0.008, cz: 0 },
  { yNorm: 0.985, halfX: 0.18, front: 0.17, rear: 0.06, cx: 0.006, cz: 0 },
  { yNorm: 0.994, halfX: 0.1, front: 0.095, rear: 0.035, cx: 0.004, cz: 0 },
];

const smoothstep = (a: number, b: number, x: number) => {
  if (a === b) return x >= a ? 1 : 0;
  const t = MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** C2 smootherstep: zero slope and zero curvature at both ends. */
const smootherstep = (a: number, b: number, x: number) => {
  const t = MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
};

/** Monotone cubic Hermite (Fritsch–Carlson) on uniform knots. */
function pchipSlopes(xs: number[], ys: number[]): number[] {
  const n = xs.length;
  const h: number[] = [];
  const delta: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    h[i] = xs[i + 1] - xs[i];
    delta[i] = (ys[i + 1] - ys[i]) / h[i];
  }
  const m = new Array<number>(n).fill(0);
  m[0] = delta[0];
  m[n - 1] = delta[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (delta[i - 1] * delta[i] <= 0) m[i] = 0;
    else m[i] = (delta[i - 1] + delta[i]) * 0.5;
  }
  for (let i = 0; i < n - 1; i++) {
    if (delta[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
    } else {
      const a = m[i] / delta[i];
      const b = m[i + 1] / delta[i];
      const s = a * a + b * b;
      if (s > 9) {
        const t = 3 / Math.sqrt(s);
        m[i] = t * a * delta[i];
        m[i + 1] = t * b * delta[i];
      }
    }
  }
  return m;
}

function pchipEval(xs: number[], ys: number[], ms: number[], x: number): number {
  const n = xs.length;
  if (x <= xs[0]) return ys[0];
  if (x >= xs[n - 1]) return ys[n - 1];
  let i = 0;
  while (i < n - 2 && x > xs[i + 1]) i++;
  const h = xs[i + 1] - xs[i];
  const t = (x - xs[i]) / h;
  const t2 = t * t;
  const t3 = t2 * t;
  const h00 = 2 * t3 - 3 * t2 + 1;
  const h10 = t3 - 2 * t2 + t;
  const h01 = -2 * t3 + 3 * t2;
  const h11 = t3 - t2;
  return h00 * ys[i] + h10 * h * ms[i] + h01 * ys[i + 1] + h11 * h * ms[i + 1];
}

function stationScalars(key: keyof Omit<Station, "yNorm">) {
  const xs = STATIONS.map((s) => s.yNorm);
  const ys = STATIONS.map((s) => s[key] as number);
  const ms = pchipSlopes(xs, ys);
  return (yNorm: number) => Math.max(EPS, pchipEval(xs, ys, ms, yNorm));
}

const halfXAt = stationScalars("halfX");
const frontAt = stationScalars("front");
const rearAt = stationScalars("rear");
const cxAt = stationScalars("cx");
const czAt = stationScalars("cz");

/** Eye-shaping envelope: zero at front pole and lateral sides. */
export function eyeShape(theta: number): number {
  const c = Math.cos(theta);
  if (c <= 0) return 0;
  const s = Math.sin(theta);
  const cp = c * c;
  const sp = s * s;
  return cp * cp * sp * sp;
}

/**
 * Eye-shaping envelope along the body height. Both flanks use C2 smootherstep so the surface
 * has no slope or curvature break at the crest (eye height) or where the lobes fade out; a
 * linear tent here produced a visible crease at eye level and faint bands above and below it.
 */
const B_LO = 0.34;
const B_HI = 0.74;

function bAt(yNorm: number): number {
  if (yNorm <= B_LO || yNorm >= B_HI) return 0;
  if (yNorm <= EYE_Y_NORM) return B_PEAK * smootherstep(B_LO, EYE_Y_NORM, yNorm);
  return B_PEAK * (1 - smootherstep(EYE_Y_NORM, B_HI, yNorm));
}

/**
 * Ground-contact closure. Below `CLOSURE_TOP` the cross-section is scaled by a superellipse
 * so the base rolls smoothly into a nearly flat resting patch and closes to a single point.
 * `s` reaches 1 with zero slope and zero curvature (exponent > 2), so it joins the wall C2.
 */
const CLOSURE_TOP = 0.08;
const CLOSURE_EXP = 2.4;

export function closureScale(yNorm: number): number {
  if (yNorm >= CLOSURE_TOP) return 1;
  if (yNorm <= 0) return 0;
  const v = yNorm / CLOSURE_TOP;
  return Math.pow(1 - Math.pow(1 - v, CLOSURE_EXP), 1 / CLOSURE_EXP);
}

export type RingParams = {
  y: number;
  halfX: number;
  front: number;
  rear: number;
  cx: number;
  cz: number;
  a: number;
  d: number;
  B: number;
};

export function ringParamsAtYNorm(yNorm: number): RingParams {
  const close = closureScale(yNorm);
  const halfX = halfXAt(yNorm) * W * close;
  const front = frontAt(yNorm) * W * close;
  const rear = rearAt(yNorm) * W * close;
  const cx = cxAt(yNorm) * W;
  const cz = czAt(yNorm) * W;
  const a = (front + rear) * 0.5;
  const d = (front - rear) * 0.5;
  const B = bAt(yNorm);
  const y = yNorm * H_TOT - BODY_HALF_HEIGHT;
  return { y, halfX, front, rear, cx, cz, a, d, B };
}

export function crossSectionXZ(theta: number, p: RingParams): { x: number; z: number } {
  const x = p.cx + p.halfX * Math.sin(theta);
  const z = p.cz + p.d + p.a * Math.cos(theta) + p.B * eyeShape(theta);
  return { x, z };
}

function yNormFromY(y: number): number {
  return (y + BODY_HALF_HEIGHT) / H_TOT;
}

function pushVertex(
  positions: number[],
  ringVerts: number[][],
  iy: number,
  it: number,
  x: number,
  y: number,
  z: number,
): void {
  positions.push(x, y, z);
  if (!ringVerts[iy]) ringVerts[iy] = [];
  ringVerts[iy][it] = positions.length / 3 - 1;
}

function addCap(
  indices: number[],
  positions: number[],
  ringIdx: number[],
  poleIdx: number,
  top: boolean,
): void {
  const n = ringIdx.length;
  for (let i = 0; i < n; i++) {
    const i0 = ringIdx[i];
    const i1 = ringIdx[(i + 1) % n];
    if (top) indices.push(poleIdx, i0, i1);
    else indices.push(poleIdx, i1, i0);
  }
}

function bakeVertexColors(positions: ArrayLike<number>): Float32Array {
  const colors = new Float32Array(positions.length);
  const c = new Color();
  const w = BODY_WIDTH;
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i] / w;
    const y = positions[i + 1] / w;
    const z = positions[i + 2] / w;
    const light = smoothstep(-0.03, 0.06, y * 0.8 - x * 0.25 + z * 0.4);
    const shade = smoothstep(0.05, -0.08, y);
    const belly = smoothstep(0.12, -0.14, y);
    const core = smoothstep(0.18, -0.12, Math.hypot(x * 0.75, y * 0.95, z * 0.55));
    c.copy(COLORS.emerald)
      .lerp(COLORS.highlight, light * 0.52)
      .lerp(COLORS.emeraldDeep, shade * 0.42 + belly * 0.12)
      .lerp(COLORS.sage, core * 0.16);
    colors.set([c.r, c.g, c.b], i);
  }
  return colors;
}

function assertFinitePositions(positions: Float32Array, phase: string) {
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i];
    const y = positions[i + 1];
    const z = positions[i + 2];
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
      throw new Error(
        `Corverde meteor body: non-finite position at ${i / 3} (${phase}): (${x}, ${y}, ${z})`,
      );
    }
  }
}

/** Loft body mesh in final local dimensions (Option B: no extra Y scale). */
export function buildMeteorSlimeBodyGeometry(): BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const ringVerts: number[][] = [];

  // Dense rings through the ground-contact closure (clustered toward the pole, where the
  // superellipse bends fastest), then uniform rings up the wall. The eye-height ring is
  // pinned, and the uniform ring that would sit next to it is dropped so no sliver quad
  // (sub-millimetre spacing) is left to produce noisy normals.
  const yNormSet = new Set<number>();
  for (let k = 1; k <= CLOSURE_RINGS; k++) {
    yNormSet.add(CLOSURE_TOP * Math.pow(k / CLOSURE_RINGS, CLOSURE_SPACING));
  }
  for (let i = 0; i < N_Y_RINGS; i++) {
    const yn = i / (N_Y_RINGS - 1);
    if (yn < CLOSURE_TOP + 0.01) continue;
    if (Math.abs(yn - EYE_Y_NORM) < 0.008) continue;
    yNormSet.add(yn);
  }
  yNormSet.add(EYE_Y_NORM);
  const yNorms = [...yNormSet].sort((a, b) => a - b);
  const nRings = yNorms.length;

  for (let iy = 0; iy < nRings; iy++) {
    const p = ringParamsAtYNorm(yNorms[iy]);
    for (let it = 0; it < N_THETA; it++) {
      const theta = ((it + 0.5) / N_THETA) * Math.PI * 2;
      const { x, z } = crossSectionXZ(theta, p);
      pushVertex(positions, ringVerts, iy, it, x, p.y, z);
    }
  }

  for (let iy = 0; iy < nRings - 1; iy++) {
    for (let it = 0; it < N_THETA; it++) {
      const it1 = (it + 1) % N_THETA;
      const a = ringVerts[iy][it];
      const b = ringVerts[iy][it1];
      const c = ringVerts[iy + 1][it];
      const d = ringVerts[iy + 1][it1];
      indices.push(a, b, c, c, b, d);
    }
  }

  // The closure scale is 0 at yNorm 0, so the pole is the exact centre the first ring shrinks to
  // and the fan only joins the lowest ring: no cap/wall overlap, no open skirt, no shared
  // vertex whose normal would be pulled toward the cap.
  const bottomP = ringParamsAtYNorm(0);
  positions.push(bottomP.cx, -BODY_HALF_HEIGHT, bottomP.cz);
  const bottomPoleIdx = positions.length / 3 - 1;
  addCap(indices, positions, ringVerts[0], bottomPoleIdx, false);

  const topTaperYN = 0.97;
  let topCapRing = nRings - 1;
  for (let iy = nRings - 1; iy >= 0; iy--) {
    if (yNorms[iy] >= topTaperYN) {
      topCapRing = iy;
      break;
    }
  }
  const crown = ringParamsAtYNorm(0.994);
  positions.push(crown.cx, BODY_HALF_HEIGHT, crown.cz);
  const topPoleIdx = positions.length / 3 - 1;
  addCap(indices, positions, ringVerts[topCapRing], topPoleIdx, true);

  let posArr = new Float32Array(positions);
  assertFinitePositions(posArr, "loft");

  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(posArr, 3));
  geo.setIndex(indices);

  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  const dx = bb.max.x - bb.min.x;
  const dz = bb.max.z - bb.min.z;
  const fit = BODY_WIDTH / Math.max(dx, dz);
  if (!Number.isFinite(fit) || fit <= 0) {
    throw new Error(`Corverde meteor body: invalid fit (${fit})`);
  }
  if (Math.abs(fit - 1) > 1e-3) {
    geo.scale(fit, fit, fit);
    assertFinitePositions(geo.getAttribute("position").array as Float32Array, "after fit");
  }

  const posFinal = geo.getAttribute("position").array as ArrayLike<number>;
  geo.setAttribute("color", new BufferAttribute(bakeVertexColors(posFinal), 3));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();

  return geo;
}

/** Public entry used by `model.ts` and tests. */
export function buildCorverdeBodyGeometry(): BufferGeometry {
  return buildMeteorSlimeBodyGeometry();
}

type Vec3 = { x: number; y: number; z: number };

function sub(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

/** Front shell Z at `(x, y)` from facing triangles near the probe (eye embed tests). */
export function probeFrontSurfaceZ(
  geo: BufferGeometry,
  x: number,
  y: number,
  epsX = 0.008,
  epsY = 0.0035,
): number | null {
  const pos = geo.getAttribute("position");
  const index = geo.getIndex();
  if (!index) return null;

  const v = (i: number): Vec3 => ({
    x: pos.getX(i),
    y: pos.getY(i),
    z: pos.getZ(i),
  });

  let bestZ: number | null = null;

  for (let f = 0; f < index.count; f += 3) {
    const i0 = index.getX(f);
    const i1 = index.getX(f + 1);
    const i2 = index.getX(f + 2);
    const v0 = v(i0);
    const v1 = v(i1);
    const v2 = v(i2);
    const cx = (v0.x + v1.x + v2.x) / 3;
    const cy = (v0.y + v1.y + v2.y) / 3;
    const cz = (v0.z + v1.z + v2.z) / 3;
    if (Math.abs(cx - x) > epsX || Math.abs(cy - y) > epsY || cz < 0.02) continue;

    const e1 = sub(v1, v0);
    const e2 = sub(v2, v0);
    const n = cross(e1, e2);
    const len = Math.hypot(n.x, n.y, n.z);
    if (len < 1e-12 || n.z / len < 0.35) continue;

    const candidates = [v0.z, v1.z, v2.z];
    for (const z of candidates) {
      if (bestZ === null || z > bestZ) bestZ = z;
    }
  }
  return bestZ;
}

/** Ring self-intersection check (planar x–z at one y). */
export function ringSelfIntersects(thetaCount = 256, yNorm = 0.44): boolean {
  const p = ringParamsAtYNorm(yNorm);
  const pts: { x: number; z: number }[] = [];
  for (let i = 0; i < thetaCount; i++) {
    const t = (i / thetaCount) * Math.PI * 2;
    pts.push(crossSectionXZ(t, p));
  }
  const segs = pts.length;
  for (let i = 0; i < segs; i++) {
    const a0 = pts[i];
    const a1 = pts[(i + 1) % segs];
    for (let j = i + 2; j < segs; j++) {
      if (j === (i + segs - 1) % segs) continue;
      const b0 = pts[j];
      const b1 = pts[(j + 1) % segs];
      if (segmentsIntersect(a0, a1, b0, b1)) return true;
    }
  }
  return false;
}

function segmentsIntersect(
  a0: { x: number; z: number },
  a1: { x: number; z: number },
  b0: { x: number; z: number },
  b1: { x: number; z: number },
): boolean {
  const orient = (p: typeof a0, q: typeof a0, r: typeof a0) =>
  (q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x);
  const o1 = orient(a0, a1, b0);
  const o2 = orient(a0, a1, b1);
  const o3 = orient(b0, b1, a0);
  const o4 = orient(b0, b1, a1);
  if (o1 === 0 || o2 === 0 || o3 === 0 || o4 === 0) return false;
  return o1 > 0 !== o2 > 0 && o3 > 0 !== o4 > 0;
}

/** Extra rear reach in the meteor band vs symmetric front-only depth (metres). */
export function meteorRearProminence(geo: BufferGeometry): number {
  const pos = geo.getAttribute("position");
  let bodyMinZ = 0;
  let refMinZ = 0;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < -0.02 || y > 0.012) continue;
    const z = pos.getZ(i);
    if (z < bodyMinZ) bodyMinZ = z;
    const yn = yNormFromY(y);
    const p = ringParamsAtYNorm(yn);
    const symZ = p.cz - p.front;
    if (symZ < refMinZ) refMinZ = symZ;
  }
  return refMinZ - bodyMinZ;
}