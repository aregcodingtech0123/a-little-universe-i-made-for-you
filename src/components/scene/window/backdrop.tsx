"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { MeshBasicMaterial } from "three";
import type { WindowAtmosphereId } from "@/lib/windowAtmospheres";
import { AtmosphereTextureCache } from "./atmosphereTextures";
import type { AtmosphereBlend } from "./blend";
import { FAR_PLANE, NEAR_PLANE, RENDER_ORDER } from "./exteriorLayout";

const FADE_MS = 900;
const FADE_FAST_MS = 200;

interface AtmosphereBackdropProps {
  atmosphere: WindowAtmosphereId;
  reducedMotion: boolean;
  lowPower: boolean;
  blendRef: MutableRefObject<AtmosphereBlend>;
}

/**
 * The exterior beyond the glass: a far plane (sky, houses, ground) and a near plane
 * (garden silhouettes, alpha), each crossfaded between atmospheres.
 *
 * Crossfade: the far "base" layer stays fully opaque with the shown atmosphere while
 * the "over" layer fades the incoming one in on top, so the midpoint never dips
 * towards the dark scene background. A choice made during a fade is queued and
 * starts when the running fade ends; the latest choice wins.
 *
 * This component is the single owner of `blendRef`, which the particles and glass read.
 */
export function AtmosphereBackdrop({ atmosphere, reducedMotion, lowPower, blendRef }: AtmosphereBackdropProps) {
  const gl = useThree((s) => s.gl);
  const cache = useMemo(
    () =>
      new AtmosphereTextureCache(lowPower, (set) => {
        gl.initTexture(set.far);
        gl.initTexture(set.near);
      }),
    [lowPower, gl],
  );
  const [shown, setShown] = useState(atmosphere);
  const [incoming, setIncoming] = useState<WindowAtmosphereId | null>(null);
  const mix = useRef(1);
  const over = useRef<MeshBasicMaterial>(null);
  const nearA = useRef<MeshBasicMaterial>(null);
  const nearB = useRef<MeshBasicMaterial>(null);

  useEffect(() => {
    cache.activate();
    return () => cache.deactivate();
  }, [cache]);

  useEffect(() => {
    if (incoming || atmosphere === shown) return;
    mix.current = 0;
    setIncoming(atmosphere);
  }, [atmosphere, shown, incoming]);

  // Runs after the commit that stopped drawing a texture, so eviction is safe.
  useEffect(() => {
    cache.retain(incoming ? [shown, incoming] : [shown]);
  }, [cache, shown, incoming]);

  useDiagnostics(cache);

  useFrame((_, delta) => {
    const blend = blendRef.current;
    if (!incoming) {
      if (over.current) over.current.opacity = 0;
      if (nearA.current) nearA.current.opacity = 1;
      if (nearB.current) nearB.current.opacity = 0;
      blend.mix = 1;
      blend.from = shown;
      blend.to = shown;
      return;
    }
    const dur = (reducedMotion ? FADE_FAST_MS : FADE_MS) / 1000;
    mix.current = Math.min(1, mix.current + Math.min(delta, 0.1) / dur);
    const m = mix.current;
    if (over.current) over.current.opacity = m;
    if (nearA.current) nearA.current.opacity = 1 - m;
    if (nearB.current) nearB.current.opacity = m;
    blend.mix = m;
    blend.from = shown;
    blend.to = incoming;
    if (m >= 1) {
      blend.from = incoming;
      setShown(incoming);
      setIncoming(null);
    }
  });

  const cur = cache.get(shown);
  const next = incoming ? cache.get(incoming) : cur;

  return (
    <group>
      <mesh position={[FAR_PLANE.cx, FAR_PLANE.cy, FAR_PLANE.z]} renderOrder={RENDER_ORDER.farBase} userData={{ noGlow: true }}>
        <planeGeometry args={[FAR_PLANE.w, FAR_PLANE.h]} />
        <meshBasicMaterial map={cur.far} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh
        position={[FAR_PLANE.cx, FAR_PLANE.cy, FAR_PLANE.z]}
        renderOrder={RENDER_ORDER.farOver}
        visible={incoming !== null}
        userData={{ noGlow: true }}
      >
        <planeGeometry args={[FAR_PLANE.w, FAR_PLANE.h]} />
        <meshBasicMaterial ref={over} map={next.far} transparent opacity={0} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh position={[NEAR_PLANE.cx, NEAR_PLANE.cy, NEAR_PLANE.z]} renderOrder={RENDER_ORDER.near} userData={{ noGlow: true }}>
        <planeGeometry args={[NEAR_PLANE.w, NEAR_PLANE.h]} />
        <meshBasicMaterial ref={nearA} map={cur.near} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh
        position={[NEAR_PLANE.cx, NEAR_PLANE.cy, NEAR_PLANE.z]}
        renderOrder={RENDER_ORDER.near}
        visible={incoming !== null}
        userData={{ noGlow: true }}
      >
        <planeGeometry args={[NEAR_PLANE.w, NEAR_PLANE.h]} />
        <meshBasicMaterial ref={nearB} map={next.near} transparent opacity={0} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

/** Development only: `window.__winDiag()` reports renderer texture counts and the cache state. */
function useDiagnostics(cache: AtmosphereTextureCache) {
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    const w = window as unknown as { __winDiag?: () => unknown };
    w.__winDiag = () => ({ ...gl.info.memory, ...cache.stats() });
    return () => {
      delete w.__winDiag;
    };
  }, [gl, cache]);
}
