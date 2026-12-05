import { BufferGeometry, ExtrudeGeometry, Float32BufferAttribute, IcosahedronGeometry, Shape, Vector3 } from "three";

/**
 * Layout + geometry for the miniature universe inside the celestial glass dome.
 *
 * Everything here is in the interior group's local space (metres): origin on the
 * pedestal top, +y up, +z towards the viewer. The glass is a hemisphere of radius
 * `GLASS_R` centred on `SKY_CENTER`. The dome close-up looks along -z (slightly from
 * above), so the composition is designed as a 2D picture on the (x, y) plane and
 * then given depth.
 */

export const SKY_CENTER = [0, 0.002, 0] as const;
/** Inner radius of the glass (the visible hull is 0.068). */
export const GLASS_INNER_R = 0.066;
/** Dark backdrop hemisphere, just inside the glass. */
export const BACKDROP_R = 0.0655;
/** Constellation / field stars sit on a sphere of about this radius, behind the focal objects. */
export const STAR_SPHERE_R = 0.057;
/** Composed objects (stars, moon...) must project inside this radius around `SKY_CENTER`. */
export const SKY_LIMIT = 0.055;
/** Nothing is placed below this height (the pedestal top). */
export const SKY_FLOOR = 0.005;

export type StarKind = "gold" | "ivory" | "emerald";

export interface PlacedStar {
  x: number;
  y: number;
  z: number;
  /** Sprite diameter in metres (includes glints). */
  size: number;
  kind: StarKind;
  /** Twinkle depth 0–1 (0 = steady). */
  twinkle: number;
  /** Twinkle angular speed, rad/s. */
  speed: number;
  phase: number;
  /** Constellation index, or -1 for a field star. */
  group: number;
}

export interface ConstellationEdge {
  from: number;
  to: number;
}

export interface FocalZone {
  id: "moon" | "star" | "galaxy" | "planet";
  x: number;
  y: number;
  /** Projected radius of the object plus a little air. */
  r: number;
  /** Semi-minor axis when the object appears as an ellipse (the tilted galaxy). */
  ry?: number;
  /** Rotation of the ellipse in the picture plane (radians, CCW). */
  tilt?: number;
}

/** Approximate distance from (px, py) to the outside of a focal zone (negative = inside). */
export function zoneDistance(zone: FocalZone, px: number, py: number): number {
  const dx = px - zone.x;
  const dy = py - zone.y;
  if (zone.ry === undefined) return Math.hypot(dx, dy) - zone.r;
  const c = Math.cos(zone.tilt ?? 0);
  const s = Math.sin(zone.tilt ?? 0);
  const lx = dx * c + dy * s;
  const ly = -dx * s + dy * c;
  return (Math.hypot(lx / zone.r, ly / zone.ry) - 1) * zone.ry;
}

/* ---------------- focal objects ---------------- */

export const MOON_POS: [number, number, number] = [0.011, 0.048, -0.008];
export const MOON_RADIUS = 0.0088;
export const CENTRAL_STAR_POS: [number, number, number] = [-0.013, 0.038, 0.004];
export const CENTRAL_STAR_RADIUS = 0.0072;
export const GALAXY_POS: [number, number, number] = [0.002, 0.02, -0.012];
export const GALAXY_RADIUS = 0.02;
export const PLANET_POS: [number, number, number] = [0.034, 0.02, 0.004];
export const PLANET_RADIUS = 0.0062;

export const FOCAL_ZONES: FocalZone[] = [
  { id: "moon", x: MOON_POS[0], y: MOON_POS[1], r: MOON_RADIUS + 0.003 },
  { id: "star", x: CENTRAL_STAR_POS[0], y: CENTRAL_STAR_POS[1], r: CENTRAL_STAR_RADIUS + 0.003 },
  // seen obliquely: a wide ellipse (tilted 0.72 rad about x, 0.32 rad in-plane)
  { id: "galaxy", x: GALAXY_POS[0], y: GALAXY_POS[1], r: GALAXY_RADIUS + 0.001, ry: GALAXY_RADIUS * 0.74, tilt: 0.3 },
  { id: "planet", x: PLANET_POS[0], y: PLANET_POS[1], r: PLANET_RADIUS + 0.003 },
];

/* ---------------- stars ---------------- */

/** Depth on the star sphere for a projected (x, y); `front` puts it on the viewer's side. */
export function skyDepth(x: number, y: number, radius = STAR_SPHERE_R, front = false): number {
  const dy = y - SKY_CENTER[1];
  const z = Math.sqrt(Math.max(0.0004, radius * radius - x * x - dy * dy));
  return front ? z : -z;
}

function star(
  x: number,
  y: number,
  kind: StarKind,
  size: number,
  group: number,
  twinkle = 0,
  phase = 0,
  opts: { radius?: number; front?: boolean } = {},
): PlacedStar {
  return {
    x,
    y,
    z: skyDepth(x, y, opts.radius, opts.front),
    size,
    kind,
    twinkle,
    speed: twinkle > 0 ? 0.7 + ((phase * 7.13) % 1) * 0.9 : 0,
    phase,
    group,
  };
}

/**
 * Four small constellations (a kite, a zig-zag "W", a cross, a curved dipper)
 * plus a handful of lone field stars. Positions are projected (x, y) on the
 * viewer's plane — kept clear of the moon, galaxy, planet and the heart-star.
 */
export const CELESTIAL_STARS: PlacedStar[] = [
  // 0 — "Kite" (upper left)
  star(-0.04, 0.036, "gold", 0.0052, 0, 0.3, 0.12),
  star(-0.033, 0.045, "ivory", 0.0042, 0, 0.35, 0.47),
  star(-0.026, 0.038, "gold", 0.0058, 0, 0.25, 0.71, { radius: 0.054 }),
  star(-0.032, 0.0305, "ivory", 0.0038, 0, 0.3, 0.9),
  // 1 — "W" (upper right)
  star(0.024, 0.045, "ivory", 0.0044, 1, 0.3, 0.33),
  star(0.03, 0.036, "gold", 0.0056, 1, 0.22, 0.58),
  star(0.036, 0.043, "ivory", 0.004, 1, 0.35, 0.05),
  star(0.042, 0.033, "emerald", 0.0048, 1, 0.3, 0.82),
  // 2 — "Cross" (lower left)
  star(-0.038, 0.021, "gold", 0.0054, 2, 0.28, 0.4),
  star(-0.036, 0.008, "ivory", 0.0038, 2, 0.35, 0.65),
  star(-0.044, 0.015, "ivory", 0.0036, 2, 0.3, 0.2),
  star(-0.029, 0.0135, "emerald", 0.0046, 2, 0.3, 0.95),
  // 3 — "Dipper" (lower right, curving under the planet)
  star(0.048, 0.0235, "gold", 0.005, 3, 0.25, 0.27),
  star(0.047, 0.0145, "ivory", 0.0038, 3, 0.35, 0.76),
  star(0.041, 0.0085, "gold", 0.0046, 3, 0.3, 0.52),
  star(0.032, 0.0065, "ivory", 0.0036, 3, 0.3, 0.15),
  // field stars — a few, deliberately sparse
  star(-0.012, 0.053, "ivory", 0.0036, -1, 0.4, 0.6),
  star(-0.048, 0.027, "ivory", 0.0032, -1, 0.3, 0.44, { radius: 0.052, front: true }),
  star(0.02, 0.0065, "gold", 0.0034, -1, 0.3, 0.88),
  star(-0.02, 0.0065, "ivory", 0.003, -1, 0.35, 0.22, { radius: 0.05, front: true }),
];

/** Indices into `CELESTIAL_STARS`. */
export const CELESTIAL_CONSTELLATIONS: ConstellationEdge[] = [
  // kite
  { from: 0, to: 1 },
  { from: 1, to: 2 },
  { from: 2, to: 3 },
  { from: 3, to: 0 },
  // W
  { from: 4, to: 5 },
  { from: 5, to: 6 },
  { from: 6, to: 7 },
  // cross
  { from: 8, to: 9 },
  { from: 10, to: 11 },
  // dipper
  { from: 12, to: 13 },
  { from: 13, to: 14 },
  { from: 14, to: 15 },
];

export const STAR_COLORS: Record<StarKind, readonly [number, number, number]> = {
  gold: [1, 0.84, 0.5],
  ivory: [0.97, 0.95, 0.88],
  emerald: [0.42, 0.9, 0.66],
};

export function starPosition(s: PlacedStar, out = new Vector3()): Vector3 {
  return out.set(s.x, s.y, s.z);
}

/* ---------------- deterministic random ---------------- */

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------------- particles ---------------- */

export interface PointCloud {
  count: number;
  positions: Float32Array;
  colors: Float32Array;
  sizes: Float32Array;
  phases: Float32Array;
  twinkles: Float32Array;
  speeds: Float32Array;
}

const emptyCloud = (count: number): PointCloud => ({
  count,
  positions: new Float32Array(count * 3),
  colors: new Float32Array(count * 3),
  sizes: new Float32Array(count),
  phases: new Float32Array(count),
  twinkles: new Float32Array(count),
  speeds: new Float32Array(count),
});

/** Maximum distance a particle drifts from its base position (metres). */
export const PARTICLE_DRIFT = 0.0022;
export const PARTICLE_COUNT = 26;

/** Tiny dust at several depths; kept clear of the focal objects and inside the glass. */
export function buildParticles(count = PARTICLE_COUNT, seed = 7): PointCloud {
  const rand = mulberry32(seed);
  const cloud = emptyCloud(count);
  let n = 0;
  let guard = 0;
  while (n < count && guard++ < 4000) {
    const r = 0.014 + Math.pow(rand(), 0.7) * 0.036;
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(1 - rand() * 0.95); // upper hemisphere bias
    const x = r * Math.sin(phi) * Math.cos(theta);
    const y = SKY_CENTER[1] + r * Math.cos(phi);
    const z = r * Math.sin(phi) * Math.sin(theta);
    if (y < SKY_FLOOR + 0.002) continue;
    if (Math.hypot(x, y - SKY_CENTER[1], z) > SKY_LIMIT - PARTICLE_DRIFT) continue;
    if (FOCAL_ZONES.some((zone) => zoneDistance(zone, x, y) < 0.003)) continue;
    if (CELESTIAL_STARS.some((s) => Math.hypot(x - s.x, y - s.y) < 0.006)) continue;
    const warm = rand() < 0.55;
    const k = 0.45 + rand() * 0.55;
    cloud.positions.set([x, y, z], n * 3);
    cloud.colors.set(warm ? [1 * k, 0.9 * k, 0.68 * k] : [0.78 * k, 0.88 * k, 1 * k], n * 3);
    cloud.sizes[n] = 0.0012 + rand() * 0.0017;
    cloud.phases[n] = rand();
    cloud.twinkles[n] = 0.25 + rand() * 0.3;
    cloud.speeds[n] = 0.5 + rand() * 0.8;
    n++;
  }
  return n === count ? cloud : { ...cloud, count: n };
}

/* ---------------- galaxy ---------------- */

export interface GalaxyOptions {
  arms?: number;
  perArm?: number;
  bulge?: number;
  seed?: number;
}

/**
 * A little two-armed spiral in the XZ plane (y is the thin axis), radius `GALAXY_RADIUS`.
 * Midnight blue → muted violet along the arms, warm gold core, a few deep-emerald motes.
 */
export function buildGalaxy({ arms = 2, perArm = 150, bulge = 34, seed = 11 }: GalaxyOptions = {}): PointCloud {
  const rand = mulberry32(seed);
  const total = arms * perArm + bulge;
  const cloud = emptyCloud(total);
  const R = GALAXY_RADIUS;
  let n = 0;
  const put = (x: number, y: number, z: number, rgb: [number, number, number], size: number) => {
    cloud.positions.set([x, y, z], n * 3);
    cloud.colors.set(rgb, n * 3);
    cloud.sizes[n] = size;
    cloud.phases[n] = rand();
    n++;
  };
  const mix = (a: readonly number[], b: readonly number[], t: number): [number, number, number] => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
  const gold = [1, 0.78, 0.5] as const;
  const violet = [0.6, 0.42, 0.9] as const;
  const blue = [0.22, 0.34, 0.85] as const;
  const emerald = [0.12, 0.78, 0.56] as const;

  for (let a = 0; a < arms; a++) {
    for (let i = 0; i < perArm; i++) {
      const t = Math.pow((i + rand() * 0.8) / perArm, 0.85); // 0 centre → 1 rim
      const radius = 0.0042 + t * (R - 0.0042);
      const angle = (a / arms) * Math.PI * 2 + t * Math.PI * 2.35 + (rand() - 0.5) * (0.5 - t * 0.25);
      const scatter = (rand() - 0.5) * 0.0026 * (0.4 + t);
      const x = Math.cos(angle) * radius + scatter;
      const z = Math.sin(angle) * radius + (rand() - 0.5) * 0.0026 * (0.4 + t);
      const y = (rand() - 0.5) * 0.0012 * (1 - t);
      const isEmerald = rand() < 0.11 && t > 0.25;
      const base = isEmerald ? emerald : t < 0.3 ? mix(gold, violet, t / 0.3) : mix(violet, blue, (t - 0.3) / 0.7);
      const k = (isEmerald ? 0.75 : 0.58) * (1 - t * 0.35);
      put(x, y, z, [base[0] * k, base[1] * k, base[2] * k], 0.0015 + rand() * 0.0016 + (1 - t) * 0.0005);
    }
  }
  for (let i = 0; i < bulge; i++) {
    const r = Math.pow(rand(), 1.4) * 0.0048;
    const th = rand() * Math.PI * 2;
    put(Math.cos(th) * r, (rand() - 0.5) * 0.0024, Math.sin(th) * r, [0.74, 0.52, 0.3], 0.0013 + rand() * 0.001);
  }
  return cloud;
}

/* ---------------- heart-star timeline ---------------- */

/** Seconds the green heart moment lasts (star → heart → star). */
export const HEART_DURATION = 1.9;

export interface HeartStarPhase {
  /** Scale of the golden star (1 at rest). */
  star: number;
  /** Scale of the green heart (0 when hidden). */
  heart: number;
  /** Extra glow multiplier on the central star (1 at rest). */
  glow: number;
}

const smooth = (x: number, a: number, b: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const easeOutBack = (t: number) => {
  const c1 = 1.9;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

/**
 * `p` runs 0 → 1 once per awakening: the star flares, melts into a green heart that
 * pops in with a little overshoot, beats once or twice, then turns back into the star.
 * `p >= 1` (or `p <= 0`) is exactly the resting state.
 */
export function heartStarPhase(p: number, reduced = false): HeartStarPhase {
  if (p <= 0 || p >= 1) return { star: 1, heart: 0, glow: 1 };
  const flare = Math.sin(Math.PI * smooth(p, 0, 0.3));
  if (reduced) {
    // no scaling motion: a plain swap while the heart is "on"
    const on = p > 0.22 && p < 0.78;
    return { star: on ? 0 : 1, heart: on ? 1 : 0, glow: 1 + flare * 0.4 };
  }
  const leave = smooth(p, 0.1, 0.19); // star melts away…
  const out = smooth(p, 0.17, 0.3); // …just before the heart pops in
  const back = smooth(p, 0.74, 0.9); // heart leaves, star returns
  const star = (1 + flare * 0.22) * (1 - leave) + back;
  const arrive = out > 0 ? easeOutBack(out) : 0;
  const beat = 1 + 0.07 * Math.sin(Math.PI * 2 * 2 * smooth(p, 0.3, 0.72)) * (1 - back);
  const heart = Math.max(0, arrive * (1 - back) * beat);
  return { star: Math.max(0, Math.min(1.25, star)), heart, glow: 1 + flare * 0.9 + (out - back) * 0.35 };
}

/* ---------------- geometry ---------------- */

/** Warm golden crescent, horns open to +x, in a unit-ish box scaled by `radius`. */
export function createCrescentGeometry(radius = MOON_RADIUS, depth = radius * 0.2): ExtrudeGeometry {
  const R = radius;
  const r2 = R * 0.84;
  const d = R * 0.44;
  const xi = (d * d + R * R - r2 * r2) / (2 * d);
  const yi = Math.sqrt(R * R - xi * xi);
  const shape = new Shape();
  const steps = 40;
  const a0 = Math.atan2(yi, xi);
  // outer arc, counter-clockwise from the upper horn round the left to the lower horn
  for (let i = 0; i <= steps; i++) {
    const a = a0 + ((Math.PI * 2 - 2 * a0) * i) / steps;
    const x = Math.cos(a) * R;
    const y = Math.sin(a) * R;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  // inner arc back to the upper horn, bulging towards -x
  const b0 = Math.atan2(-yi, xi - d);
  const b1 = Math.atan2(yi, xi - d);
  const from = b0 < 0 ? b0 + Math.PI * 2 : b0; // lower horn, angle in (π, 2π)
  const to = b1 < 0 ? b1 + Math.PI * 2 : b1; // upper horn, angle in (0, π)
  for (let i = 1; i <= steps; i++) {
    // sweep from `from` down through π to `to` (clockwise on the inner circle)
    const a = from + ((to - from) * i) / steps;
    shape.lineTo(d + Math.cos(a) * r2, Math.sin(a) * r2);
  }
  const bevel = R * 0.07;
  const geo = new ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 0.8,
    bevelSegments: 2,
    curveSegments: 1,
  });
  geo.center();
  return geo;
}

/** Soft five-point star, tips on +y, with a slightly rounded inner radius. */
export function createStarGeometry(outer = CENTRAL_STAR_RADIUS, depth = outer * 0.22): ExtrudeGeometry {
  const inner = outer * 0.5;
  const shape = new Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? outer : inner;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const bevel = outer * 0.1;
  const geo = new ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

/** Little heart (width ≈ 1.45 × `size`), lobes up, point down. */
export function createHeartGeometry(size = CENTRAL_STAR_RADIUS * 1.15, depth = size * 0.3): ExtrudeGeometry {
  const shape = new Shape();
  const steps = 48;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const x = 16 * Math.pow(Math.sin(t), 3);
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    const px = (x / 17) * size;
    const py = (y / 17) * size;
    if (i === 0) shape.moveTo(px, py);
    else shape.lineTo(px, py);
  }
  const bevel = size * 0.09;
  const geo = new ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

/* ---------------- point clouds / planet ---------------- */

/** Star sprites as a point cloud (position, colour, size, twinkle). */
export function buildStarCloud(stars: PlacedStar[] = CELESTIAL_STARS): PointCloud {
  const cloud = emptyCloud(stars.length);
  stars.forEach((s, i) => {
    cloud.positions.set([s.x, s.y, s.z], i * 3);
    const [r, g, b] = STAR_COLORS[s.kind];
    cloud.colors.set([r, g, b], i * 3);
    cloud.sizes[i] = s.size;
    cloud.phases[i] = s.phase;
    cloud.twinkles[i] = s.twinkle;
    cloud.speeds[i] = s.speed;
  });
  return cloud;
}

/**
 * Low-poly planet: an icosahedron with flat-shaded faces tinted from a deep emerald
 * base with lighter "land" and darker "sea" patches (deterministic, no textures).
 */
export function createPlanetGeometry(radius = PLANET_RADIUS): BufferGeometry {
  const geo = new IcosahedronGeometry(radius, 2).toNonIndexed();
  const pos = geo.getAttribute("position");
  const colors = new Float32Array(pos.count * 3);
  const n = new Vector3();
  const base = [0.035, 0.2, 0.12];
  const light = [0.16, 0.5, 0.3];
  const dark = [0.015, 0.1, 0.07];
  for (let f = 0; f < pos.count; f += 3) {
    n.set(0, 0, 0);
    for (let k = 0; k < 3; k++) {
      n.x += pos.getX(f + k);
      n.y += pos.getY(f + k);
      n.z += pos.getZ(f + k);
    }
    n.normalize();
    const v = Math.sin(n.x * 4.1 + 1.3) * Math.sin(n.y * 3.3 + 0.4) + 0.65 * Math.sin(n.z * 5.1 + n.x * 2.2) + 0.25 * n.y;
    const c = v > 0.5 ? light : v < -0.5 ? dark : base;
    const k = v > 0.5 ? Math.min(1, 0.85 + (v - 0.5) * 0.4) : 1;
    for (let j = 0; j < 3; j++) colors.set([c[0] * k, c[1] * k, c[2] * k], (f + j) * 3);
  }
  geo.setAttribute("color", new Float32BufferAttribute(colors, 3));
  return geo;
}
