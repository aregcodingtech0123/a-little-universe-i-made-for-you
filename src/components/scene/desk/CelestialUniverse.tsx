"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  AdditiveBlending,
  BackSide,
  Color,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
} from "three";
import {
  BACKDROP_R,
  buildGalaxy,
  buildParticles,
  buildStarCloud,
  CELESTIAL_CONSTELLATIONS,
  CELESTIAL_STARS,
  CENTRAL_STAR_POS,
  createCrescentGeometry,
  createHeartGeometry,
  createPlanetGeometry,
  createStarGeometry,
  GALAXY_POS,
  HEART_DURATION,
  heartStarPhase,
  MOON_POS,
  PARTICLE_DRIFT,
  PLANET_POS,
  PLANET_RADIUS,
  SKY_CENTER,
  starPosition,
} from "@/lib/celestialDomeInterior";
import { cloudGeometry, createGlowPointsMaterial, createSprite, singleGlowGeometry } from "./celestialUniverseGfx";

const NO_GLOW = { noGlow: true } as const;
/** Transparent interior layers draw before the glass (the glass uses a higher order). */
export const RENDER_INTERIOR = 11;

const GOLD = [1, 0.85, 0.55] as const;
const GREEN = [0.3, 1, 0.55] as const;

interface CelestialUniverseProps {
  /** The dome's awakening interaction is active (camera focus / message open). */
  awake: boolean;
  /** False under `prefers-reduced-motion`: no drift, spin or twinkle, only state changes. */
  animate: boolean;
}

function disposeAll(o: unknown): void {
  if (!o || typeof o !== "object") return;
  const d = (o as { dispose?: unknown }).dispose;
  if (typeof d === "function") {
    d.call(o);
    return;
  }
  for (const v of Object.values(o)) disposeAll(v);
}

/** The miniature universe: moon, stars + constellations, galaxy, planet, dust. */
export function CelestialUniverse({ awake: domeAwake, animate }: CelestialUniverseProps) {
  const galaxySpin = useRef<Group>(null);
  const planetRef = useRef<Mesh>(null);
  const centralStar = useRef<Mesh>(null);
  const centralHeart = useRef<Mesh>(null);
  const lines = useRef<InstancedMesh>(null);

  const awake = useRef(0);
  const time = useRef(0);
  const heartT = useRef(HEART_DURATION);
  const wasAwake = useRef(false);

  const gfx = useMemo(() => {
    const star = createSprite("star");
    const soft = createSprite("soft");
    const dot = createSprite("dot");
    const galaxy = buildGalaxy();
    return {
      textures: [star, soft, dot],
      stars: { geo: cloudGeometry(buildStarCloud()), mat: createGlowPointsMaterial({ map: star, opacity: 0.7 }) },
      galaxy: { geo: cloudGeometry(galaxy), mat: createGlowPointsMaterial({ map: dot, opacity: 0.65 }) },
      dust: {
        geo: cloudGeometry(buildParticles()),
        mat: createGlowPointsMaterial({ map: dot, opacity: 0.55, drift: PARTICLE_DRIFT }),
      },
      coreGlow: {
        geo: singleGlowGeometry([0, 0, 0], [1, 0.72, 0.4], 0.014),
        mat: createGlowPointsMaterial({ map: soft, opacity: 0.32 }),
      },
      haze: {
        geo: cloudGeometry({
          count: 3,
          positions: new Float32Array([0, 0, 0, 0.008, -0.002, 0.004, -0.009, 0.001, -0.003]),
          colors: new Float32Array([0.22, 0.14, 0.5, 0.1, 0.4, 0.4, 0.14, 0.2, 0.5]),
          sizes: new Float32Array([0.05, 0.032, 0.034]),
          phases: new Float32Array([0.1, 0.5, 0.8]),
          twinkles: new Float32Array(3),
          speeds: new Float32Array(3),
        }),
        mat: createGlowPointsMaterial({ map: soft, opacity: 0.34 }),
      },
      moonGlow: {
        geo: singleGlowGeometry([0, 0, -0.002], [1, 0.78, 0.42], 0.034),
        mat: createGlowPointsMaterial({ map: soft, opacity: 0.3 }),
      },
      starGlow: {
        geo: singleGlowGeometry([0, 0, -0.002], [1, 1, 1], 0.026),
        mat: createGlowPointsMaterial({ map: soft, opacity: 0.5 }),
      },
      moon: {
        geo: createCrescentGeometry(),
        mat: new MeshStandardMaterial({
          color: "#d8b25e",
          emissive: "#b8872e",
          emissiveIntensity: 0.34,
          roughness: 0.42,
          metalness: 0.28,
        }),
      },
      centralStar: {
        geo: createStarGeometry(),
        mat: new MeshStandardMaterial({
          color: "#ffe9b0",
          emissive: "#ffc860",
          emissiveIntensity: 0.9,
          roughness: 0.4,
          toneMapped: false,
        }),
      },
      heart: {
        geo: createHeartGeometry(),
        mat: new MeshStandardMaterial({
          color: "#2fc866",
          emissive: "#18c455",
          emissiveIntensity: 0.8,
          roughness: 0.7,
          toneMapped: false,
        }),
      },
      planet: {
        geo: createPlanetGeometry(),
        mat: new MeshStandardMaterial({
          vertexColors: true,
          flatShading: true,
          emissive: "#1a6a4a",
          emissiveIntensity: 0.16,
          roughness: 0.5,
          metalness: 0.05,
        }),
        atmoGeo: new SphereGeometry(PLANET_RADIUS * 1.26, 16, 12),
        atmo: new MeshBasicMaterial({
          color: "#5fe0a8",
          transparent: true,
          opacity: 0.14,
          side: BackSide,
          blending: AdditiveBlending,
          depthWrite: false,
        }),
      },
      backdrop: (() => {
        const geo = new SphereGeometry(BACKDROP_R, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.5);
        const pos = geo.getAttribute("position");
        const colors = new Float32Array(pos.count * 3);
        const top = new Color(0.002, 0.004, 0.02);
        const low = new Color(0.006, 0.016, 0.034);
        const c = new Color();
        for (let i = 0; i < pos.count; i++) {
          const t = MathUtils.clamp((pos.getY(i) - 0.002) / BACKDROP_R, 0, 1);
          c.copy(low).lerp(top, Math.pow(t, 0.7));
          colors.set([c.r, c.g, c.b], i * 3);
        }
        geo.setAttribute("color", new Float32BufferAttribute(colors, 3));
        return { geo, mat: new MeshBasicMaterial({ vertexColors: true, side: BackSide, toneMapped: false }) };
      })(),
      lineMat: new MeshBasicMaterial({
        color: "#d6e2ff",
        transparent: true,
        opacity: 0.2,
        blending: AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    };
  }, []);

  useEffect(() => () => disposeAll(gfx), [gfx]);

  // Constellation segments: thin boxes between stars, trimmed so they never touch the star glints.
  useEffect(() => {
    const mesh = lines.current;
    if (!mesh) return;
    const m = new Matrix4();
    const q = new Quaternion();
    const up = new Vector3(0, 1, 0);
    const a = new Vector3();
    const b = new Vector3();
    const dir = new Vector3();
    const mid = new Vector3();
    const s = new Vector3();
    CELESTIAL_CONSTELLATIONS.forEach((edge, i) => {
      starPosition(CELESTIAL_STARS[edge.from], a);
      starPosition(CELESTIAL_STARS[edge.to], b);
      dir.copy(b).sub(a);
      const full = dir.length();
      const gap = 0.0026;
      const len = Math.max(0.001, full - gap * 2);
      dir.normalize();
      mid.copy(a).add(b).multiplyScalar(0.5);
      q.setFromUnitVectors(up, dir);
      m.compose(mid, q, s.set(0.00042, len, 0.00042));
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, []);

  // Rising edge of the awakening: play the green heart moment once.
  useEffect(() => {
    if (domeAwake && !wasAwake.current) heartT.current = 0;
    if (!domeAwake) heartT.current = HEART_DURATION; // resting
    wasAwake.current = domeAwake;
  }, [domeAwake]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.1);
    const goal = domeAwake ? 1 : 0;
    awake.current = animate ? MathUtils.damp(awake.current, goal, 4.5, dt) : goal;
    const a = awake.current;
    if (animate) time.current += dt;
    const t = time.current;
    const motion = animate ? 1 : 0;
    const breath = animate ? Math.sin(t * 0.55) : 0;

    // GPU point materials share a pixel scale; it only depends on the camera and canvas.
    const cam = state.camera as { fov?: number };
    const fov = cam.fov ?? 40;
    const scale = (state.size.height * state.viewport.dpr) / (2 * Math.tan((fov * Math.PI) / 360));
    const sync = (mat: { uniforms: Record<string, { value: unknown }> }, opacity: number, boost = 1, drift = 0) => {
      const u = mat.uniforms;
      u.uTime.value = t;
      u.uScale.value = scale;
      u.uMotion.value = motion;
      u.uOpacity.value = opacity;
      u.uSizeBoost.value = boost;
      u.uDrift.value = drift * motion;
    };

    sync(gfx.stars.mat, 0.7 + a * 0.3, 1 + a * 0.3);
    sync(gfx.galaxy.mat, 0.62 + a * 0.22 + breath * 0.05, 1 + a * 0.1 + breath * 0.03);
    sync(gfx.dust.mat, 0.5 + a * 0.22, 1, PARTICLE_DRIFT);
    sync(gfx.haze.mat, 0.3 + a * 0.12 + breath * 0.03);
    sync(gfx.coreGlow.mat, 0.3 + a * 0.16 + breath * 0.05, 1 + breath * 0.08 + a * 0.12);
    sync(gfx.moonGlow.mat, 0.26 + a * 0.14);

    gfx.lineMat.opacity = 0.2 + a * 0.42;
    gfx.backdrop.mat.color.setScalar(1 + a * 0.25);

    if (galaxySpin.current) galaxySpin.current.rotation.y += dt * 0.06 * motion;
    if (planetRef.current) planetRef.current.rotation.y += dt * 0.15 * motion;
    gfx.planet.mat.emissiveIntensity = 0.16 + a * 0.3;
    gfx.planet.atmo.opacity = 0.12 + a * 0.2;
    gfx.moon.mat.emissiveIntensity = 0.34 + a * 0.22 + breath * 0.02;

    // Central star ⇄ green heart.
    if (heartT.current < HEART_DURATION) heartT.current = Math.min(HEART_DURATION, heartT.current + dt);
    const phase = heartStarPhase(heartT.current / HEART_DURATION, !animate);
    const mix = MathUtils.clamp(phase.heart, 0, 1);
    const pulse = 1 + breath * 0.1;
    if (centralStar.current) {
      centralStar.current.visible = phase.star > 0.01;
      centralStar.current.scale.setScalar(Math.max(0.0001, phase.star * (1 + a * 0.08)));
      centralStar.current.rotation.z = Math.sin(t * 0.4) * 0.1 * motion + (1 - Math.min(1, phase.star)) * 1.2;
    }
    if (centralHeart.current) {
      centralHeart.current.visible = phase.heart > 0.01;
      centralHeart.current.scale.setScalar(Math.max(0.0001, phase.heart));
    }
    gfx.centralStar.mat.emissiveIntensity = (0.85 + a * 0.5) * pulse * phase.glow;
    gfx.heart.mat.emissiveIntensity = 0.75 + a * 0.25;
    const tint = gfx.starGlow.mat.uniforms.uTint.value as Vector3;
    tint.set(
      MathUtils.lerp(GOLD[0], GREEN[0], mix),
      MathUtils.lerp(GOLD[1], GREEN[1], mix),
      MathUtils.lerp(GOLD[2], GREEN[2], mix),
    );
    sync(gfx.starGlow.mat, (0.4 + a * 0.2) * phase.glow * (0.8 + 0.2 * pulse) * (1 - mix * 0.45), 1 + a * 0.1 + Math.max(mix, phase.star) * 0.1);
  });

  const centre = SKY_CENTER;

  return (
    <group>
      {/* dark midnight backdrop, just inside the glass */}
      <mesh
        position={[centre[0], centre[1], centre[2]]}
        geometry={gfx.backdrop.geo}
        material={gfx.backdrop.mat}
        userData={NO_GLOW}
        renderOrder={RENDER_INTERIOR - 1}
      />

      {/* nebular haze far behind everything */}
      <points
        position={[0.002, 0.026, -0.046]}
        geometry={gfx.haze.geo}
        material={gfx.haze.mat}
        frustumCulled={false}
        renderOrder={RENDER_INTERIOR}
        userData={NO_GLOW}
      />

      <points
        geometry={gfx.stars.geo}
        material={gfx.stars.mat}
        frustumCulled={false}
        renderOrder={RENDER_INTERIOR + 1}
        userData={NO_GLOW}
      />
      <instancedMesh
        ref={lines}
        args={[undefined, undefined, CELESTIAL_CONSTELLATIONS.length]}
        material={gfx.lineMat}
        frustumCulled={false}
        renderOrder={RENDER_INTERIOR + 1}
        userData={NO_GLOW}
      >
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>

      {/* miniature spiral galaxy: tilted so the arms read, spinning very slowly */}
      <group position={GALAXY_POS} rotation={[0.72, 0, 0.32]}>
        <group ref={galaxySpin}>
          <points
            geometry={gfx.galaxy.geo}
            material={gfx.galaxy.mat}
            frustumCulled={false}
            renderOrder={RENDER_INTERIOR + 2}
            userData={NO_GLOW}
          />
        </group>
      </group>
      <points
        position={GALAXY_POS}
        geometry={gfx.coreGlow.geo}
        material={gfx.coreGlow.mat}
        frustumCulled={false}
        renderOrder={RENDER_INTERIOR + 3}
        userData={NO_GLOW}
      />

      {/* emerald planet */}
      <group position={PLANET_POS}>
        <mesh geometry={gfx.planet.atmoGeo} material={gfx.planet.atmo} renderOrder={RENDER_INTERIOR + 2} userData={NO_GLOW} />
        <group rotation={[0.35, 0, -0.3]}>
          <mesh ref={planetRef} geometry={gfx.planet.geo} material={gfx.planet.mat} userData={NO_GLOW} />
        </group>
      </group>

      {/* golden crescent moon */}
      <group position={MOON_POS} rotation={[0.08, -0.3, -0.5]}>
        <mesh geometry={gfx.moon.geo} material={gfx.moon.mat} userData={NO_GLOW} />
      </group>
      <points
        position={[MOON_POS[0] + 0.0015, MOON_POS[1] - 0.0005, MOON_POS[2] - 0.004]}
        geometry={gfx.moonGlow.geo}
        material={gfx.moonGlow.mat}
        frustumCulled={false}
        renderOrder={RENDER_INTERIOR + 1}
        userData={NO_GLOW}
      />

      {/* signature golden star — turns into a small green heart when the dome awakens */}
      <group position={CENTRAL_STAR_POS}>
        <points
          geometry={gfx.starGlow.geo}
          material={gfx.starGlow.mat}
          frustumCulled={false}
          renderOrder={RENDER_INTERIOR + 3}
          userData={NO_GLOW}
        />
        <mesh ref={centralStar} geometry={gfx.centralStar.geo} material={gfx.centralStar.mat} userData={NO_GLOW} />
        <mesh
          ref={centralHeart}
          geometry={gfx.heart.geo}
          material={gfx.heart.mat}
          visible={false}
          scale={0.0001}
          userData={NO_GLOW}
        />
      </group>

      {/* floating cosmic dust, GPU-animated */}
      <points
        geometry={gfx.dust.geo}
        material={gfx.dust.mat}
        frustumCulled={false}
        renderOrder={RENDER_INTERIOR + 3}
        userData={NO_GLOW}
      />

      <pointLight color="#e6efff" intensity={0.03} distance={0.16} decay={2} position={[0, 0.04, 0.045]} />
    </group>
  );
}
