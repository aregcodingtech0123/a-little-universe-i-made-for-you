"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, type MutableRefObject } from "react";
import {
  AdditiveBlending,
  Color,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  NormalBlending,
  PlaneGeometry,
  type Texture,
} from "three";
import type { WindowAtmosphereId } from "@/lib/windowAtmospheres";
import { seededRandom } from "@/lib/textures";
import { blendOpacity, type AtmosphereBlend } from "./blend";
import { FAR_PLANE, RENDER_ORDER } from "./exteriorLayout";
import { warmUp, WARMUP_FRAMES } from "./warmup";
import { createRippleLineTexture, createStarSprite, createStreakSprite, MOON, MOON_PATH_RECT, skylineAt } from "./scenes/lakeside";
import { createRippleRingSprite, RAINY_PUDDLES } from "./scenes/rainyStreet";
import {
  CLOUDS_RECT,
  createCloudStrataTexture,
  createColumnMask,
  createGlintTexture,
  createWaveLineTexture,
  createWaveMask,
  GLITTER_RECT,
  WAVES_RECT,
} from "./scenes/seaside";


interface MotionProps {
  blendRef: MutableRefObject<AtmosphereBlend>;
  animate: boolean;
  lowPower: boolean;
}

/**
 * The small animated layers painted over the far plane: drifting sunset clouds, the
 * sun's shimmering path and slow waves; twinkling stars, a rare shooting star and the
 * moonlit ripples on the lake; rain rings in the street's puddles.
 *
 * Every layer reads the shared blend each frame; while its atmosphere is not on screen
 * it is hidden and does no work. Nothing here sets React state or allocates per frame.
 */
export function ExteriorMotion({ blendRef, animate, lowPower }: MotionProps) {
  const res = useMemo(() => {
    const glintA = createGlintTexture();
    const glintB = glintA.clone();
    return {
      quad: new PlaneGeometry(1, 1),
      glintA,
      glintB,
      glintMask: createColumnMask(0.07, 0.36),
      waves: createWaveLineTexture(),
      waveMask: createWaveMask(),
      clouds: createCloudStrataTexture(),
      star: createStarSprite(),
      streak: createStreakSprite(),
      ripples: createRippleLineTexture(),
      moonMask: createColumnMask(0.1, 0.4),
      ring: createRippleRingSprite(),
    };
  }, []);
  useEffect(
    () => () => {
      for (const r of Object.values(res)) r.dispose();
    },
    [res],
  );

  return (
    <>
      {/* Golden Sunset */}
      <DriftPlane
        kind="sunset"
        blendRef={blendRef}
        animate={animate}
        rect={CLOUDS_RECT}
        z={FAR_PLANE.z + 0.05}
        map={res.clouds}
        repeat={[1.6, 1]}
        velocity={[0.0016, 0]}
        opacity={0.85}
        order={RENDER_ORDER.skyDrift}
      />
      <DriftPlane
        kind="sunset"
        blendRef={blendRef}
        animate={animate}
        rect={WAVES_RECT}
        z={FAR_PLANE.z + 0.02}
        map={res.waves}
        alphaMap={res.waveMask}
        repeat={[5, 7]}
        velocity={[0.004, -0.008]}
        opacity={0.12}
        color="#f3b9a6"
        additive
        order={RENDER_ORDER.waterShimmer}
      />
      <DriftPlane
        kind="sunset"
        blendRef={blendRef}
        animate={animate}
        rect={GLITTER_RECT}
        z={FAR_PLANE.z + 0.03}
        map={res.glintA}
        alphaMap={res.glintMask}
        repeat={[2.2, 6]}
        velocity={[0.012, -0.02]}
        opacity={0.6}
        color="#ffd9a0"
        additive
        order={RENDER_ORDER.waterGlints}
      />
      <DriftPlane
        kind="sunset"
        blendRef={blendRef}
        animate={animate}
        rect={GLITTER_RECT}
        z={FAR_PLANE.z + 0.031}
        map={res.glintB}
        alphaMap={res.glintMask}
        repeat={[3, 8]}
        velocity={[-0.018, -0.012]}
        opacity={0.45}
        color="#ffe6b8"
        additive
        order={RENDER_ORDER.waterGlints}
      />

      {/* Starry Night */}
      <DriftPlane
        kind="starry"
        blendRef={blendRef}
        animate={animate}
        rect={MOON_PATH_RECT}
        z={FAR_PLANE.z + 0.03}
        map={res.ripples}
        alphaMap={res.moonMask}
        repeat={[2, 5]}
        velocity={[0.01, -0.006]}
        opacity={0.45}
        color="#c8d4f5"
        additive
        order={RENDER_ORDER.waterGlints}
      />
      <TwinkleStars blendRef={blendRef} animate={animate} count={lowPower ? 16 : 24} geometry={res.quad} sprite={res.star} />
      {animate && <ShootingStar blendRef={blendRef} geometry={res.quad} sprite={res.streak} />}

      {/* Rainy Night */}
      <PuddleRipples blendRef={blendRef} animate={animate} count={lowPower ? 4 : 6} geometry={res.quad} sprite={res.ring} />
    </>
  );
}

interface DriftPlaneProps {
  kind: WindowAtmosphereId;
  blendRef: MutableRefObject<AtmosphereBlend>;
  animate: boolean;
  rect: { cx: number; cy: number; w: number; h: number };
  z: number;
  map: Texture;
  alphaMap?: Texture;
  repeat: [number, number];
  /** Texture drift in repeats per second. */
  velocity: [number, number];
  opacity: number;
  color?: string;
  additive?: boolean;
  order: number;
}

/** A plane whose repeating texture drifts slowly (each map has its own offset). */
function DriftPlane({ kind, blendRef, animate, rect, z, map, alphaMap, repeat, velocity, opacity, color = "#ffffff", additive = false, order }: DriftPlaneProps) {
  const warm = useRef(WARMUP_FRAMES);
  const mesh = useRef<Mesh>(null);
  const mat = useRef<MeshBasicMaterial>(null);
  useLayoutEffect(() => {
    map.repeat.set(repeat[0], repeat[1]);
  }, [map, repeat]);
  useFrame((_, delta) => {
    if (warmUp(warm, mesh.current, mat.current)) return;
    const o = blendOpacity(kind, blendRef.current);
    const visible = o > 0.005;
    if (mesh.current) mesh.current.visible = visible;
    if (!visible) return;
    if (mat.current) mat.current.opacity = opacity * o;
    if (!animate) return;
    const dt = Math.min(delta, 0.1);
    map.offset.x = (map.offset.x + velocity[0] * dt) % 1;
    map.offset.y = (map.offset.y + velocity[1] * dt) % 1;
  });
  return (
    <mesh ref={mesh} position={[rect.cx, rect.cy, z]} renderOrder={order} visible={false} userData={{ noGlow: true }}>
      <planeGeometry args={[rect.w, rect.h]} />
      <meshBasicMaterial
        ref={mat}
        map={map}
        alphaMap={alphaMap ?? null}
        color={color}
        transparent
        opacity={0}
        depthWrite={false}
        toneMapped={false}
        blending={additive ? AdditiveBlending : NormalBlending}
      />
    </mesh>
  );
}

interface InstancedLayerProps {
  blendRef: MutableRefObject<AtmosphereBlend>;
  animate: boolean;
  count: number;
  geometry: PlaneGeometry;
  sprite: Texture;
}

const STAR_Z = FAR_PLANE.z + 0.04;

/**
 * A few stars that twinkle by brightness only (never size), slowly; most barely change.
 * They sit just in front of the far plane and only in the sky above the mountains.
 */
function TwinkleStars({ blendRef, animate, count, geometry, sprite }: InstancedLayerProps) {
  const ref = useRef<InstancedMesh>(null);
  const mat = useRef<MeshBasicMaterial>(null);
  const warm = useRef(WARMUP_FRAMES);
  const stars = useMemo(() => {
    const rand = seededRandom(72);
    const list: { x: number; y: number; s: number; base: number; amp: number; f: number; p: number }[] = [];
    while (list.length < count) {
      const x = -1.85 + rand() * 2.15;
      const y = 1.9 + rand() * 1.1;
      if (y < skylineAt(x) + 0.08) continue;
      if (Math.hypot(x - MOON.x, y - MOON.y) < 0.25) continue;
      const strong = rand() < 0.3;
      list.push({
        x,
        y,
        s: 0.018 + rand() * 0.014,
        base: 0.55 + rand() * 0.45,
        amp: strong ? 0.3 : 0.08,
        f: (0.15 + rand() * 0.35) * Math.PI * 2,
        p: rand() * Math.PI * 2,
      });
    }
    return list;
  }, [count]);
  const color = useMemo(() => new Color(), []);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = mesh.instanceMatrix.array as Float32Array;
    stars.forEach((s, i) => {
      const o = i * 16;
      m.fill(0, o, o + 16);
      m[o] = s.s;
      m[o + 5] = s.s;
      m[o + 10] = 1;
      m[o + 12] = s.x;
      m[o + 13] = s.y;
      m[o + 14] = STAR_Z;
      m[o + 15] = 1;
      mesh.setColorAt(i, color.setScalar(s.base));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [stars, color]);

  useFrame(({ clock }) => {
    if (warmUp(warm, ref.current, mat.current)) return;
    const mesh = ref.current;
    const o = blendOpacity("starry", blendRef.current);
    if (mesh) mesh.visible = o > 0.01;
    if (mat.current) mat.current.opacity = o;
    if (!mesh || !animate || o <= 0.01) return;
    const t = clock.elapsedTime;
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      mesh.setColorAt(i, color.setScalar(s.base * (1 - s.amp + s.amp * (0.5 + 0.5 * Math.sin(t * s.f + s.p)))));
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });

  return (
    <instancedMesh ref={ref} args={[geometry, undefined, count]} frustumCulled={false} renderOrder={RENDER_ORDER.stars} userData={{ noGlow: true }}>
      <meshBasicMaterial ref={mat} map={sprite} color="#e8eeff" transparent opacity={0} depthWrite={false} toneMapped={false} blending={AdditiveBlending} />
    </instancedMesh>
  );
}

/** A rare shooting star: one short streak across the upper sky every 20–40 s of Starry Night. */
function ShootingStar({ blendRef, geometry, sprite }: Omit<InstancedLayerProps, "count" | "animate">) {
  const mesh = useRef<Mesh>(null);
  const mat = useRef<MeshBasicMaterial>(null);
  const warm = useRef(WARMUP_FRAMES);
  const st = useMemo(() => ({ rand: seededRandom(73), wait: 9, t: -1, x: 0, y: 0, vx: 0, vy: 0 }), []);
  const DURATION = 0.8;
  useFrame((_, delta) => {
    if (warmUp(warm, mesh.current, mat.current)) return;
    const m = mesh.current;
    if (!m || !mat.current) return;
    const o = blendOpacity("starry", blendRef.current);
    const dt = Math.min(delta, 0.1);
    if (st.t < 0) {
      m.visible = false;
      if (o < 0.99) return; // only counts down while Starry Night is fully on screen
      st.wait -= dt;
      if (st.wait > 0) return;
      const r = st.rand;
      const angle = Math.PI + 0.25 + r() * 0.25; // down and to the left
      const speed = 0.62;
      st.x = -1.0 + r() * 1.0;
      st.y = 2.6 + r() * 0.3;
      st.vx = Math.cos(angle) * speed;
      st.vy = Math.sin(angle) * speed;
      st.t = 0;
      m.rotation.z = angle;
    }
    st.t += dt;
    const p = st.t / DURATION;
    if (p >= 1 || o < 0.5) {
      st.t = -1;
      st.wait = 20 + st.rand() * 20;
      m.visible = false;
      return;
    }
    m.visible = true;
    m.position.set(st.x + st.vx * st.t, st.y + st.vy * st.t, STAR_Z + 0.005);
    mat.current.opacity = Math.sin(Math.PI * p) * 0.9 * o;
  });
  return (
    <mesh ref={mesh} geometry={geometry} scale={[0.3, 0.012, 1]} visible={false} renderOrder={RENDER_ORDER.stars} userData={{ noGlow: true }}>
      <meshBasicMaterial ref={mat} map={sprite} color="#f2f5ff" transparent opacity={0} depthWrite={false} toneMapped={false} blending={AdditiveBlending} />
    </mesh>
  );
}

const RIPPLE_DURATION = 1.3;

/** Rain rings spreading and fading in the street's puddles. */
function PuddleRipples({ blendRef, animate, count, geometry, sprite }: InstancedLayerProps) {
  const ref = useRef<InstancedMesh>(null);
  const mat = useRef<MeshBasicMaterial>(null);
  const warm = useRef(WARMUP_FRAMES);
  const st = useMemo(() => {
    const rand = seededRandom(74);
    const f = () => new Float32Array(count);
    const s = { rand, x: f(), y: f(), size: f(), flat: f(), t: f() };
    for (let i = 0; i < count; i++) {
      s.t[i] = i / count;
      place(s, i);
    }
    return s;
  }, [count]);
  const color = useMemo(() => new Color(), []);

  function place(s: { rand: () => number; x: Float32Array; y: Float32Array; size: Float32Array; flat: Float32Array }, i: number) {
    const p = RAINY_PUDDLES[Math.floor(s.rand() * RAINY_PUDDLES.length)];
    s.x[i] = p.x + (s.rand() - 0.5) * p.rx * 1.1;
    s.y[i] = p.y + (s.rand() - 0.5) * p.ry * 0.8;
    s.size[i] = Math.min(p.rx * 0.7, 0.05 + s.rand() * 0.03);
    s.flat[i] = (p.ry / p.rx) * 2;
  }

  const write = () => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = mesh.instanceMatrix.array as Float32Array;
    for (let i = 0; i < count; i++) {
      const o = i * 16;
      const k = 0.2 + 0.8 * st.t[i];
      m[o] = st.size[i] * k;
      m[o + 5] = st.size[i] * k * 0.5 * st.flat[i];
      m[o + 12] = st.x[i];
      m[o + 13] = st.y[i];
      mesh.setColorAt(i, color.setScalar((1 - st.t[i]) * 0.8));
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = mesh.instanceMatrix.array as Float32Array;
    for (let i = 0; i < count; i++) {
      const o = i * 16;
      m.fill(0, o, o + 16);
      m[o + 10] = 1;
      m[o + 14] = FAR_PLANE.z + 0.02;
      m[o + 15] = 1;
    }
    write();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [st, count]);

  useFrame((_, delta) => {
    if (warmUp(warm, ref.current, mat.current)) return;
    const mesh = ref.current;
    const o = blendOpacity("rainy", blendRef.current);
    // static rings would read as marks on the street, so they only show while moving
    if (mesh) mesh.visible = animate && o > 0.01;
    if (mat.current) mat.current.opacity = o;
    if (!mesh || !animate || o <= 0.01) return;
    const dt = Math.min(delta, 0.1);
    for (let i = 0; i < count; i++) {
      st.t[i] += dt / RIPPLE_DURATION;
      if (st.t[i] >= 1) {
        st.t[i] -= 1;
        place(st, i);
      }
    }
    write();
  });

  return (
    <instancedMesh ref={ref} args={[geometry, undefined, count]} frustumCulled={false} renderOrder={RENDER_ORDER.puddleRipples} userData={{ noGlow: true }}>
      <meshBasicMaterial ref={mat} map={sprite} color="#b8c8e0" transparent opacity={0} depthWrite={false} toneMapped={false} blending={AdditiveBlending} />
    </instancedMesh>
  );
}
