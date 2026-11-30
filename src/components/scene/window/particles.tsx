"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, type MutableRefObject } from "react";
import { CanvasTexture, Color, InstancedMesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, type Texture } from "three";
import { seededRandom } from "@/lib/textures";
import { blendOpacity, type AtmosphereBlend } from "./blend";
import { FAR_PLANE, NEAR_PLANE, OUTER_WALL_Z, RENDER_ORDER, SNOW_DEPTH, windowVolume } from "./exteriorLayout";
import { createSnowSprite } from "./exteriorTextures";
import { splitSnowCount } from "./snowBudget";
import { warmUp, WARMUP_FRAMES } from "./warmup";

interface WindowParticlesProps {
  blendRef: MutableRefObject<AtmosphereBlend>;
  rainCount: number;
  snowCount: number;
  animate: boolean;
  reducedMotion: boolean;
}

export function WindowParticles({ blendRef, rainCount, snowCount, animate, reducedMotion }: WindowParticlesProps) {
  const [bg, mid, fg] = useMemo(() => splitSnowCount(snowCount), [snowCount]);
  const shared = useMemo(
    () => ({ quad: new PlaneGeometry(1, 1), crisp: createSnowSprite(false), soft: createSnowSprite(true) }),
    [],
  );
  useEffect(
    () => () => {
      shared.quad.dispose();
      shared.crisp.dispose();
      shared.soft.dispose();
    },
    [shared],
  );
  const move = animate && !reducedMotion;
  const layer = { animate: move, blendRef, geometry: shared.quad };
  return (
    <>
      <SnowLayer tier={SNOW_TIERS.background} count={bg} sprite={shared.crisp} {...layer} />
      <SnowLayer tier={SNOW_TIERS.midground} count={mid} sprite={shared.crisp} {...layer} />
      <SnowLayer tier={SNOW_TIERS.foreground} count={fg} sprite={shared.soft} {...layer} />
      <Rain count={rainCount} animate={move} blendRef={blendRef} />
    </>
  );
}

interface SnowTier {
  depth: { readonly z0: number; readonly z1: number };
  /** Quad edge length in metres; the sprite's visible core is ~70 % of it. */
  size: readonly [number, number];
  /** Fall speed, m/s. */
  speed: readonly [number, number];
  /** Side-to-side sway amplitude, m. */
  sway: readonly [number, number];
  opacity: number;
  seed: number;
  order: number;
}

/**
 * Apparent sizes on a 390 px wide phone (desktop shows the whole window ~2× larger, and
 * the flakes with it): background 2–3 px, midground 3.5–6 px, foreground 7–11 px and very
 * soft. Slow speeds keep it a quiet snowfall rather than a storm.
 */
const SNOW_TIERS = {
  background: {
    depth: SNOW_DEPTH.background,
    size: [0.017, 0.027],
    speed: [0.2, 0.32],
    sway: [0.012, 0.028],
    opacity: 0.55,
    seed: 88,
    order: RENDER_ORDER.snowBackground,
  },
  midground: {
    depth: SNOW_DEPTH.midground,
    size: [0.028, 0.046],
    speed: [0.3, 0.5],
    sway: [0.02, 0.05],
    opacity: 0.9,
    seed: 188,
    order: RENDER_ORDER.snowMidground,
  },
  foreground: {
    depth: SNOW_DEPTH.foreground,
    size: [0.052, 0.078],
    speed: [0.45, 0.68],
    sway: [0.03, 0.06],
    opacity: 0.5,
    seed: 288,
    order: RENDER_ORDER.snowForeground,
  },
} as const satisfies Record<string, SnowTier>;

/** Per-flake state in flat arrays, so nothing is allocated per frame. */
function createFlakes(tier: SnowTier, count: number) {
  const rand = seededRandom(tier.seed);
  const arr = () => new Float32Array(count);
  const f = {
    rand,
    x: arr(),
    y: arr(),
    z: arr(),
    x0: arr(),
    x1: arr(),
    y0: arr(),
    y1: arr(),
    speed: arr(),
    amp: arr(),
    freq: arr(),
    phase: arr(),
    sx: arr(),
    sy: arr(),
    shade: arr(),
  };
  const lerp = ([a, b]: readonly [number, number]) => a + rand() * (b - a);
  for (let i = 0; i < count; i++) {
    const z = tier.depth.z0 + rand() * (tier.depth.z1 - tier.depth.z0);
    const v = windowVolume(z);
    f.z[i] = z;
    f.x0[i] = v.x0;
    f.x1[i] = v.x1;
    f.y0[i] = v.y0;
    f.y1[i] = v.y1;
    f.x[i] = v.x0 + rand() * (v.x1 - v.x0);
    f.y[i] = v.y0 + rand() * (v.y1 - v.y0);
    f.speed[i] = lerp(tier.speed);
    f.amp[i] = lerp(tier.sway);
    f.freq[i] = 0.25 + rand() * 0.35;
    f.phase[i] = rand() * Math.PI * 2;
    const size = lerp(tier.size);
    f.sx[i] = size * (0.9 + rand() * 0.2);
    f.sy[i] = size * (0.9 + rand() * 0.2);
    f.shade[i] = 0.55 + rand() * 0.45;
  }
  return f;
}

type Flakes = ReturnType<typeof createFlakes>;

/** Writes the swayed x and the y of every flake straight into the instance buffer. */
function writeFlakes(mesh: InstancedMesh, flakes: Flakes, count: number, t: number) {
  const a = mesh.instanceMatrix.array as Float32Array;
  for (let i = 0; i < count; i++) {
    const o = i * 16;
    a[o + 12] = flakes.x[i] + Math.sin(t * flakes.freq[i] + flakes.phase[i]) * flakes.amp[i];
    a[o + 13] = flakes.y[i];
  }
  mesh.instanceMatrix.needsUpdate = true;
}

interface SnowLayerProps {
  tier: SnowTier;
  count: number;
  animate: boolean;
  blendRef: MutableRefObject<AtmosphereBlend>;
  geometry: PlaneGeometry;
  sprite: Texture;
}

function SnowLayer({ tier, count, animate, blendRef, geometry, sprite }: SnowLayerProps) {
  const ref = useRef<InstancedMesh>(null);
  const mat = useRef<MeshBasicMaterial>(null);
  const flakes = useMemo(() => createFlakes(tier, count), [tier, count]);

  // Static parts (scale, depth, per-flake brightness) are written once.
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const a = mesh.instanceMatrix.array as Float32Array;
    const c = new Color();
    for (let i = 0; i < count; i++) {
      const o = i * 16;
      a.fill(0, o, o + 16);
      a[o] = flakes.sx[i];
      a[o + 5] = flakes.sy[i];
      a[o + 10] = 1;
      a[o + 14] = flakes.z[i];
      a[o + 15] = 1;
      mesh.setColorAt(i, c.setScalar(flakes.shade[i]));
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    writeFlakes(mesh, flakes, count, 0);
  }, [flakes, count]);

  useFrame((state, delta) => {
    const mesh = ref.current;
    const snow = blendOpacity("snowy", blendRef.current);
    if (mesh) mesh.visible = snow > 0.01;
    if (mat.current) mat.current.opacity = snow * tier.opacity;
    if (!mesh || !animate || snow <= 0.01 || count === 0) return;
    const dt = Math.min(delta, 0.1);
    const t = state.clock.elapsedTime;
    // one slow, shared breeze so the whole snowfall leans together now and then
    const breeze = Math.sin(t * 0.07) * 0.04 + Math.sin(t * 0.031 + 1.3) * 0.02;
    const { rand } = flakes;
    for (let i = 0; i < count; i++) {
      flakes.y[i] -= flakes.speed[i] * dt;
      flakes.x[i] += breeze * dt;
      if (flakes.y[i] < flakes.y0[i]) {
        flakes.y[i] = flakes.y1[i] + rand() * 0.1;
        flakes.x[i] = flakes.x0[i] + rand() * (flakes.x1[i] - flakes.x0[i]);
      }
      const w = flakes.x1[i] - flakes.x0[i];
      if (flakes.x[i] < flakes.x0[i]) flakes.x[i] += w;
      else if (flakes.x[i] > flakes.x1[i]) flakes.x[i] -= w;
    }
    writeFlakes(mesh, flakes, count, t);
  });

  if (count === 0) return null;

  return (
    <instancedMesh
      ref={ref}
      args={[geometry, undefined, count]}
      frustumCulled={false}
      renderOrder={tier.order}
      userData={{ noGlow: true }}
    >
      <meshBasicMaterial
        ref={mat}
        map={sprite}
        color="#e4ebf4"
        transparent
        opacity={0}
        depthWrite={false}
        toneMapped={false}
      />
    </instancedMesh>
  );
}

/** Split the total rain budget between the far tier (behind the near plane) and the near tier. */
export function splitRainCount(total: number): readonly [number, number] {
  const n = Number.isFinite(total) ? Math.max(0, Math.floor(total)) : 0;
  const far = Math.round(n * 0.45);
  return [far, n - far] as const;
}

interface RainTier {
  depth: { readonly z0: number; readonly z1: number };
  /** Streak width and length, metres. */
  width: readonly [number, number];
  length: readonly [number, number];
  /** Fall speed, m/s. */
  speed: readonly [number, number];
  opacity: number;
  seed: number;
  order: number;
}

const RAIN_SLANT = 0.12; // ≈7°, falling slightly to the left

const RAIN_TIERS = {
  far: {
    depth: { z0: FAR_PLANE.z + 0.2, z1: NEAR_PLANE.z - 0.15 },
    width: [0.004, 0.006],
    length: [0.12, 0.2],
    speed: [4, 5],
    opacity: 0.3,
    seed: 99,
    order: RENDER_ORDER.rainFar,
  },
  near: {
    depth: { z0: NEAR_PLANE.z + 0.1, z1: OUTER_WALL_Z - 0.08 },
    width: [0.006, 0.009],
    length: [0.22, 0.34],
    speed: [6.5, 8],
    opacity: 0.42,
    seed: 199,
    order: RENDER_ORDER.rain,
  },
} as const satisfies Record<string, RainTier>;

/** Thin streak, bright head at the bottom and a tail fading upwards (white). */
function createStreakTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 8;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(0.75, "rgba(255,255,255,0.55)");
    g.addColorStop(1, "rgba(255,255,255,1)");
    ctx.fillStyle = g;
    ctx.fillRect(2, 0, 4, 64);
    ctx.fillStyle = "rgba(255,255,255,0.25)";
    ctx.fillRect(1, 32, 6, 32);
  }
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

function Rain({ count, animate, blendRef }: { count: number; animate: boolean; blendRef: MutableRefObject<AtmosphereBlend> }) {
  const [far, near] = useMemo(() => splitRainCount(count), [count]);
  const shared = useMemo(() => ({ quad: new PlaneGeometry(1, 1), streak: createStreakTexture() }), []);
  useEffect(
    () => () => {
      shared.quad.dispose();
      shared.streak.dispose();
    },
    [shared],
  );
  return (
    <>
      <RainLayer tier={RAIN_TIERS.far} count={far} animate={animate} blendRef={blendRef} geometry={shared.quad} sprite={shared.streak} />
      <RainLayer tier={RAIN_TIERS.near} count={near} animate={animate} blendRef={blendRef} geometry={shared.quad} sprite={shared.streak} />
    </>
  );
}

function createDrops(tier: RainTier, count: number) {
  const rand = seededRandom(tier.seed);
  const arr = () => new Float32Array(count);
  const d = { rand, x: arr(), y: arr(), z: arr(), x0: arr(), x1: arr(), y0: arr(), y1: arr(), vx: arr(), vy: arr(), len: arr(), w: arr(), a: arr(), shade: arr() };
  const lerp = ([a, b]: readonly [number, number]) => a + rand() * (b - a);
  for (let i = 0; i < count; i++) {
    const z = tier.depth.z0 + rand() * (tier.depth.z1 - tier.depth.z0);
    const v = windowVolume(z);
    const slant = RAIN_SLANT + (rand() - 0.5) * 0.05;
    const speed = lerp(tier.speed);
    d.z[i] = z;
    d.x0[i] = v.x0;
    d.x1[i] = v.x1;
    d.y0[i] = v.y0;
    d.y1[i] = v.y1;
    d.x[i] = v.x0 + rand() * (v.x1 - v.x0);
    d.y[i] = v.y0 + rand() * (v.y1 - v.y0);
    d.vx[i] = -Math.sin(slant) * speed;
    d.vy[i] = -Math.cos(slant) * speed;
    d.a[i] = -slant;
    d.len[i] = lerp(tier.length);
    d.w[i] = lerp(tier.width);
    d.shade[i] = 0.6 + rand() * 0.4;
  }
  return d;
}

interface RainLayerProps {
  tier: RainTier;
  count: number;
  animate: boolean;
  blendRef: MutableRefObject<AtmosphereBlend>;
  geometry: PlaneGeometry;
  sprite: Texture;
}

function RainLayer({ tier, count, animate, blendRef, geometry, sprite }: RainLayerProps) {
  const ref = useRef<InstancedMesh>(null);
  const mat = useRef<MeshBasicMaterial>(null);
  const warm = useRef(WARMUP_FRAMES);
  const drops = useMemo(() => createDrops(tier, count), [tier, count]);

  // rotation and scale are fixed per drop; only the translation changes each frame
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = mesh.instanceMatrix.array as Float32Array;
    const c = new Color();
    for (let i = 0; i < count; i++) {
      const o = i * 16;
      const cos = Math.cos(drops.a[i]);
      const sin = Math.sin(drops.a[i]);
      m.fill(0, o, o + 16);
      m[o] = cos * drops.w[i];
      m[o + 1] = sin * drops.w[i];
      m[o + 4] = -sin * drops.len[i];
      m[o + 5] = cos * drops.len[i];
      m[o + 10] = 1;
      m[o + 12] = drops.x[i];
      m[o + 13] = drops.y[i];
      m[o + 14] = drops.z[i];
      m[o + 15] = 1;
      mesh.setColorAt(i, c.setScalar(drops.shade[i]));
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [drops, count]);

  useFrame((_, delta) => {
    if (warmUp(warm, ref.current, mat.current)) return;
    const mesh = ref.current;
    const rain = blendOpacity("rainy", blendRef.current);
    if (mesh) mesh.visible = rain > 0.01;
    if (mat.current) mat.current.opacity = rain * tier.opacity;
    if (!mesh || !animate || rain <= 0.01 || count === 0) return;
    const dt = Math.min(delta, 0.1);
    const m = mesh.instanceMatrix.array as Float32Array;
    const { rand } = drops;
    for (let i = 0; i < count; i++) {
      drops.x[i] += drops.vx[i] * dt;
      drops.y[i] += drops.vy[i] * dt;
      if (drops.y[i] < drops.y0[i]) {
        drops.y[i] = drops.y1[i] + rand() * drops.len[i];
        drops.x[i] = drops.x0[i] + rand() * (drops.x1[i] - drops.x0[i]);
      }
      if (drops.x[i] < drops.x0[i]) drops.x[i] += drops.x1[i] - drops.x0[i];
      m[i * 16 + 12] = drops.x[i];
      m[i * 16 + 13] = drops.y[i];
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  if (count === 0) return null;

  return (
    <instancedMesh ref={ref} args={[geometry, undefined, count]} frustumCulled={false} renderOrder={tier.order} userData={{ noGlow: true }}>
      <meshBasicMaterial ref={mat} map={sprite} color="#b4c6de" transparent opacity={0} depthWrite={false} toneMapped={false} />
    </instancedMesh>
  );
}
