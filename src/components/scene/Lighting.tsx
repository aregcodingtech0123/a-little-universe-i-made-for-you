"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useRef } from "react";
import { Object3D, PointLight, SpotLight } from "three";
import { palette } from "@/lib/palette";
import { useLightLevel } from "./useLightLevel";

interface LightingProps {
  shadowMapSize: number;
  animate: boolean;
}

/** Designed intensities of the ceiling light's two sources (what "on" means). */
const KEY_INTENSITY = 22;
const BOUNCE_INTENSITY = 3;

/**
 * Lighting is the art direction of this scene:
 *  - one warm shadow-casting "pendant" key light (the only shadow caster)
 *  - a cool moonlight spill through the window for contrast
 *  - small warm practicals (desk lamp, floor lamp, fairy lights) live with
 *    their objects and do not cast shadows, to keep mobile GPUs happy
 *  - every practical (and the pendant) has a switch: see lib/lighting.ts. The hemisphere/ambient
 *    fill and the moonlight are atmosphere and stay on, so the room never goes black
 *  - a dim navy/warm hemisphere fill so shadows never crush to black
 */
export function Lighting({ shadowMapSize, animate }: LightingProps) {
  const key = useRef<SpotLight>(null);
  const bounce = useRef<PointLight>(null);
  const moon = useRef<SpotLight>(null);
  const keyTarget = useRef<Object3D>(null);
  const moonTarget = useRef<Object3D>(null);

  useLayoutEffect(() => {
    if (key.current && keyTarget.current) key.current.target = keyTarget.current;
    if (moon.current && moonTarget.current) moon.current.target = moonTarget.current;
  }, []);

  // The ceiling switch scales the pendant's key and its bounce. Intensity only: the lights stay in
  // the scene (their count must not change) and the key keeps casting into the frozen shadow map,
  // which simply has no light to show it while the switch is off.
  useLightLevel("ceiling", animate, (level) => {
    if (key.current) key.current.intensity = KEY_INTENSITY * level;
    if (bounce.current) bounce.current.intensity = BOUNCE_INTENSITY * level;
  });

  return (
    <>
      <hemisphereLight args={["#52669a", "#4a3422", 1.35]} />
      <ambientLight color={palette.cream} intensity={0.12} />
      {/* soft warm bounce near the ceiling so upper walls don't crush to black */}
      <pointLight ref={bounce} position={[0.4, 2.7, 0.6]} color="#ffd2a1" intensity={BOUNCE_INTENSITY} distance={7} decay={1.6} />

      {/* Warm key from the pendant */}
      <spotLight
        ref={key}
        position={[0.3, 2.62, -0.55]}
        color="#ffcf9a"
        intensity={KEY_INTENSITY}
        angle={1.05}
        penumbra={1}
        decay={2}
        castShadow
        shadow-mapSize={[shadowMapSize, shadowMapSize]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-radius={6}
        shadow-camera-near={0.3}
        shadow-camera-far={7}
      />
      <object3D ref={keyTarget} position={[-0.3, 0, -1.3]} />

      {/* Cool moonlight through the window */}
      <spotLight
        ref={moon}
        position={[-0.7, 2.3, -3.6]}
        color={palette.moon}
        intensity={14}
        angle={0.6}
        penumbra={0.9}
        decay={2}
      />
      <object3D ref={moonTarget} position={[0.2, 0.2, -0.6]} />
    </>
  );
}

/**
 * The room is static, so shadows are rendered once and then frozen.
 * Animated objects call `invalidateShadows()` while they move.
 */
export function StaticShadows() {
  const gl = useThree((s) => s.gl);
  const frames = useRef(0);
  useLayoutEffect(() => {
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    return () => {
      gl.shadowMap.autoUpdate = true;
    };
  }, [gl]);
  // Render a few frames of shadows after mount so late-mounted meshes are included.
  useFrame(() => {
    if (frames.current < 4) {
      frames.current++;
      gl.shadowMap.needsUpdate = true;
    }
  });
  return null;
}
